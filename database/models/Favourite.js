const mongoose = require('mongoose');
const { Schema } = mongoose;

const favouriteSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  frameId: { type: Schema.Types.ObjectId, ref: 'Frame', required: true },
  createdAt: { type: Date, default: Date.now, immutable: true }
}, { versionKey: false });

favouriteSchema.index({ userId: 1, frameId: 1 }, { unique: true });

module.exports = mongoose.models.Favourite || mongoose.model('Favourite', favouriteSchema);
