const mongoose = require('mongoose');
const { Schema } = mongoose;

const colourOptionSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 40 },
  hex: { type: String, required: true, uppercase: true, match: /^#[0-9A-F]{6}$/i }
}, { _id: false });

const frameSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  type: { type: String, required: true, trim: true, maxlength: 60 },
  description: { type: String, default: '', trim: true, maxlength: 2000 },
  price: { type: Number, required: true, min: 0 },
  colours: { type: [colourOptionSchema], default: [], validate: v => v.length > 0 },
  lensTints: { type: [colourOptionSchema], default: [], validate: v => v.length > 0 },
  materials: {
    type: [{ type: String, enum: ['matte', 'glossy', 'metallic', 'glass'] }],
    default: [], validate: v => v.length > 0
  },
  imageUrls: { type: [String], default: [] },
  modelUrl: { type: String, default: '', trim: true },
  // GLB-specific scale/orientation/anchor values are agreed with Amna; keep flexible.
  modelConfig: { type: Schema.Types.Mixed, default: {} },
  code: { type: String, trim: true, maxlength: 20 },
  series: String, category: String,
  style: { type: String, enum: ['rimless', 'bold', 'wire', 'geometric', 'shield'], default: 'rimless' },
  sizes: { type: [String], default: ['S', 'M', 'L'] },
  materialInfo: String, lensInfo: String, measurements: String, fitGuide: String,
  stock: { type: Number, default: 10, min: 0 },
  isActive: { type: Boolean, default: true, required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { versionKey: false });

frameSchema.index({ isActive:  1, type: 1 });
frameSchema.index({ name: 1 });

module.exports = mongoose.models.Frame || mongoose.model('Frame', frameSchema);
