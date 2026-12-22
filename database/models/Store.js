const mongoose = require('mongoose');
const { Schema } = mongoose;
const opts = { timestamps: true, versionKey: false };
const text = (max) => ({ type: String, required: true, trim: true, maxlength: max });
const model = (name, fields) => mongoose.models[name] || mongoose.model(name, new Schema(fields, opts));
module.exports = {
  Order: model('Order', {
    number: { type: String, required: true, unique: true },
    customer: text(100), email: text(254), city: text(100), address: text(250),
    items: [{ frameId: { type: Schema.Types.ObjectId, ref: 'Frame' }, name: String, size: String, color: String, qty: Number, price: Number }],
    total: { type: Number, required: true, min: 0 },
    status: { type: String, default: 'Confirmed' }
  }),
  Subscriber: model('Subscriber', { email: { ...text(254), unique: true, lowercase: true } }),
  Review: (() => {
    if (mongoose.models.Review) return mongoose.models.Review;
    const schema = new Schema({
      frameId: { type: Schema.Types.ObjectId, ref: 'Frame', required: true },
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      name: text(100),
      rating: { type: Number, required: true, min: 1, max: 5 },
      comment: text(1000)
    }, opts);
    schema.index({ frameId: 1, userId: 1 }, { unique: true });
    return mongoose.model('Review', schema);
  })(),
  Message: model('Message', { name: text(100), email: text(254), message: text(2000) })
};
