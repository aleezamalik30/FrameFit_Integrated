const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB, disconnectDB, User, Frame, SavedLook, Favourite, Subscriber, Message } = require('../index');

let mongo, admin, user, frame;
test.before(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDB(mongo.getUri('framefit_test'));
  await Promise.all([User.init(), Frame.init(), SavedLook.init(), Favourite.init(), Subscriber.init(), Message.init()]);
  admin = await User.create({ name: 'Test Admin', email: 'ADMIN@EXAMPLE.COM', passwordHash: 'hash', role: 'admin' });
  user = await User.create({ name: 'Test User', email: 'user@example.com', passwordHash: 'hash' });
  frame = await Frame.create({
    name: 'Test Round', type: 'Round', price: 100,
    colours: [{ name: 'Black', hex: '#111827' }],
    lensTints: [{ name: 'Clear', hex: '#F8FAFC' }], materials: ['matte', 'glass'],
    imageUrls: [], modelUrl: '/uploads/models/glasses.glb',
    modelConfig: { scale: 2.9, materialNames: { frame: 'frame', lens: 'lens' } }, createdBy: admin._id
  });
});
test('connection lifecycle', async () => {
  assert.equal(mongoose.connection.readyState, 1);
  await disconnectDB(); assert.equal(mongoose.connection.readyState, 0);
  await connectDB(mongo.getUri('framefit_test'));
});
test('email normalization and hidden password hash', async () => {
  const found = await User.findById(admin._id);
  assert.equal(found.email, 'admin@example.com'); assert.equal(found.passwordHash, undefined);
  const authRecord = await User.findById(admin._id).select('+passwordHash');
  assert.equal(authRecord.passwordHash, 'hash');
  assert.equal(authRecord.toJSON().passwordHash, undefined);
});
test('user role validation and unique email', async () => {
  await assert.rejects(User.create({ name: 'Bad', email: 'bad@example.com', passwordHash: 'x', role: 'owner' }));
  await assert.rejects(User.create({ name: 'Duplicate', email: 'ADMIN@example.com', passwordHash: 'x' }), e => e.code === 11000);
});
test('frame required fields and hex validation', async () => {
  assert.equal(frame.createdBy.toString(), admin._id.toString());
  await assert.rejects(Frame.create({ name: 'Missing', createdBy: admin._id }));
  await assert.rejects(Frame.create({ name: 'Bad Hex', type: 'Round', price: 10,
    colours: [{ name: 'Bad', hex: 'red' }], lensTints: [{ name: 'Clear', hex: '#FFFFFF' }],
    materials: ['matte'], modelUrl: '/bad.glb', createdBy: admin._id }));
});
test('saved look customization and HTTPS snapshot validation', async () => {
  const look = await SavedLook.create({ userId: user._id, frameId: frame._id, frameColour: '#111827',
    lensTint: '#F8FAFC', name: 'My look', shareToken: 'share-token-1',
    customization: { parts: {
      frame: { color: '#111827', material: 'matte', texture: 'none', emissiveOn: false },
      lens: { color: '#F8FAFC', material: 'glass', texture: 'none', emissiveOn: false }
    }}});
  assert.equal(look.customization.parts.frame.material, 'matte');
  await assert.rejects(SavedLook.create({ userId: user._id, frameId: frame._id, frameColour: '#111827',
    lensTint: '#F8FAFC', name: 'Bad snapshot', shareToken: 'share-token-2',
    optionalSnapshotUrl: 'http://example.com/snapshot.png' }));
});
test('favourite compound unique index', async () => {
  await Favourite.create({ userId: user._id, frameId: frame._id });
  await assert.rejects(Favourite.create({ userId: user._id, frameId: frame._id }), e => e.code === 11000);
});
test('newsletter subscribers are unique and contact messages keep sender details', async () => {
  const subscriber = await Subscriber.create({ email: 'READER@example.com' });
  assert.equal(subscriber.email, 'reader@example.com');
  await assert.rejects(Subscriber.create({ email: 'reader@example.com' }), e => e.code === 11000);
  const message = await Message.create({ name: 'Reader', email: 'reader@example.com', message: 'A question' });
  assert.equal(message.name, 'Reader');
  assert.equal(message.email, 'reader@example.com');
  assert.equal(message.message, 'A question');
});
test('saved look and favourite CRUD', async () => {
  const fav = await Favourite.findOne({ userId: user._id, frameId: frame._id });
  await Favourite.deleteOne({ _id: fav._id });
  assert.equal(await Favourite.countDocuments({ userId: user._id, frameId: frame._id }), 0);
  const look = await SavedLook.findOne({ userId: user._id });
  look.name = 'Renamed look'; await look.save();
  assert.equal((await SavedLook.findById(look._id)).name, 'Renamed look');
});
test.after(async () => { await disconnectDB(); if (mongo) await mongo.stop(); });
