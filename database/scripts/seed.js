require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB, User, Frame } = require('../index');

const catalogue = require('./catalogue');
const modelFor = { rimless: 'rectangle', bold: 'wayfarer', wire: 'round', geometric: 'browline', shield: 'aviator' };
const tints = [{ name: 'Clear', hex: '#D1E8FA' }];
const frameSeeds = catalogue.map(({ id, colors, material, ...p }) => ({
  ...p, type: p.style, materialInfo: material,
  colours: colors.map(c => ({ name: c.name, hex: c.hex })), lensTints: tints,
  materials: ['matte', 'glossy', 'metallic', 'glass'],
  modelUrl: `/uploads/models/glasses-${modelFor[p.style] || 'square'}.glb`
}));

function requiredEnv(name) {
  const value = process.env[name];
  if (!value || !value.trim()) throw new Error(`${name} must be set in database/.env before seeding.`);
  return value.trim();
}

async function upsertUser({ name, email, password, role }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  const passwordHash = await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS || 12));
  if (existing) {
    existing.name = name;
    existing.passwordHash = passwordHash;
    existing.role = role;
    existing.isDisabled = false;
    await existing.save();
    return existing;
  }
  return User.create({ name, email: normalizedEmail, passwordHash, role, isDisabled: false });
}

async function main() {
  await connectDB();
  const admin = await upsertUser({
    name: process.env.SEED_ADMIN_NAME || 'FrameFit Admin',
    email: requiredEnv('SEED_ADMIN_EMAIL'),
    password: requiredEnv('SEED_ADMIN_PASSWORD'),
    role: 'admin'
  });
  await upsertUser({
    name: process.env.SEED_TEST_NAME || 'FrameFit Test User',
    email: requiredEnv('SEED_TEST_EMAIL'),
    password: requiredEnv('SEED_TEST_PASSWORD'),
    role: 'user'
  });
  // Hide the demo frames of the old frontend.
  await Frame.updateMany({ name: { $in: ['Orbit Round', 'Aviator Classic', 'Meridian Rectangle', 'Atlas Square', 'Drift Wayfarer'] } }, { isActive: false });
  for (const item of frameSeeds) {
    await Frame.updateOne({ code: item.code }, { $set: { ...item, createdBy: admin._id, isActive: true } }, { upsert: true, runValidators: true });
  }
  console.log('FrameFit seed completed: 1 admin, 1 test user, catalogue loaded.');
}

main().catch(error => {
  console.error('Seed failed:', error.message);
  process.exitCode = 1;
}).finally(async () => {
  await mongoose.disconnect().catch(() => {});
});
