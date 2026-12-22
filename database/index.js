const mongoose = require('mongoose');
const User = require('./models/User');
const Frame = require('./models/Frame');
const SavedLook = require('./models/SavedLook');
const Favourite = require('./models/Favourite');

const { Order, Subscriber, Message, Review } = require('./models/Store');

async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI is required to connect to MongoDB Atlas.');
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  await mongoose.connect(uri, {
    autoIndex: process.env.NODE_ENV !== 'production'
  });
  return mongoose.connection;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}

module.exports = { connectDB, disconnectDB, User, Frame, SavedLook, Favourite, Order, Subscriber, Message, Review };
