const { Schema, model } = require('mongoose');
const text = { type: String, required: true };
const schema = new Schema({
  _id: text, name: text, category: text, color: text,
  price: { type: Number, required: true, min: 0 },
  image: text, description: text,
  sizes: { type: [Number], required: true },
  orderCount: { type: Number, default: 0, min: 0 }
}, { versionKey: false }).index({ orderCount: -1, name: 1, _id: 1 });

module.exports = model('Product', schema);