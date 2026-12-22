const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: {
    type: String, required: true, unique: true, lowercase: true, trim: true,
    maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  },
  // Hidden by default. Authentication code must explicitly query with .select('+passwordHash').
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user', required: true },
  isDisabled: { type: Boolean, default: false, required: true },
  createdAt: { type: Date, default: Date.now, immutable: true }
}, {
  versionKey: false,
  toJSON: { transform: (_doc, ret) => { delete ret.passwordHash; return ret; } },
  toObject: { transform: (_doc, ret) => { delete ret.passwordHash; return ret; } }
});

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
