const mongoose = require('mongoose');
const { Schema } = mongoose;

const customizationPartSchema = new Schema({
  color: { type: String, match: /^#[0-9A-F]{6}$/i },
  material: { type: String, enum: ['matte', 'glossy', 'metallic', 'glass'] },
  texture: { type: String, enum: ['none', 'leather', 'fabric', 'wood'] },
  emissiveOn: { type: Boolean, default: false }
}, { _id: false });

const savedLookSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  frameId: { type: Schema.Types.ObjectId, ref: 'Frame', required: true, index: true },
  frameColour: { type: String, required: true, uppercase: true, match: /^#[0-9A-F]{6}$/i },
  lensTint: { type: String, required: true, uppercase: true, match: /^#[0-9A-F]{6}$/i },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  shareToken: { type: String, required: true, unique: true, trim: true },
  optionalSnapshotUrl: {
    type: String, default: undefined,
    validate: { validator: v => v == null || /^https:\/\//i.test(v), message: 'optionalSnapshotUrl must use HTTPS' }
  },
  // Optional extension required by the final handoff for round-trip customizer saves.
  customization: {
    parts: {
      frame: { type: customizationPartSchema, default: undefined },
      lens: { type: customizationPartSchema, default: undefined }
    }
  }
}, { timestamps: true, versionKey: false });

module.exports = mongoose.models.SavedLook || mongoose.model('SavedLook', savedLookSchema);
