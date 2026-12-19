const { Schema, model } = require('mongoose');
const text = { type: String, required: true };
const name = { ...text, minlength: 2, maxlength: 50 };
const money = { type: Number, required: true, min: 0 };

const customer = new Schema({
  firstName: name, lastName: name, email: text,
  phone: text, street: text, city: text, zip: text
}, { _id: false });

const item = new Schema({
  productId: { ...text, ref: 'Product' },
  size: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
  name: text,
  unitPrice: money
}, { _id: false });

const schema = new Schema({
  _id: text, fingerprint: text,
  customer: { type: customer, required: true },
  items: { type: [item], required: true },
  total: money,
  createdAt: { type: Date, default: Date.now }
}, { versionKey: false }).index({ createdAt: 1 });

module.exports = model('Order', schema);