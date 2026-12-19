const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });
const express = require('express');
const mongoose = require('mongoose');
const { createHash } = require('node:crypto');
const Product = require('./Product');
const Order = require('./Order');
const seedProducts = require('./seed');
const { MAX_LINES, validateCustomer, validCartItem } = require('./public/validation.mjs');

const app = express();
app.disable('x-powered-by');
app.use('/api', express.json({ limit: '24kb' }));

const fail = (res, status, message) => res.status(status).json({ message });

app.get('/api/products', async (req, res) => {
  const query = Product.find().lean();
  if (req.query.sort === 'popular') query.sort({ orderCount: -1, name: 1, _id: 1 }).limit(3);
  else query.sort({ _id: 1 });
  res.json(await query);
});

app.get('/api/products/:id', async (req, res) => {
  const product = await Product.findById(req.params.id).lean();
  if (!product) return fail(res, 404, 'Tento model jsme nenašli.');
  res.json(product);
});

app.post('/api/orders', async (req, res) => {
  const { customer, errors } = validateCustomer(req.body?.customer);
  if (Object.keys(errors).length) return res.status(400).json({ message: 'Zkontroluj dodací údaje.', errors });

  const { items, requestId } = req.body;
  if (typeof requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(requestId))
    return fail(res, 400, 'Identifikátor objednávky je neplatný.');
  if (!Array.isArray(items) || !items.length || items.length > MAX_LINES || !items.every(validCartItem)) {
    return fail(res, 400, 'Zkontroluj položky a množství v košíku.');
  }
  const lines = items.map(({ productId, size, quantity }) => ({ productId, size, quantity }));
  if (new Set(lines.map(item => `${item.productId}/${item.size}`)).size !== lines.length) {
    return fail(res, 400, 'Košík obsahuje stejnou variantu vícekrát.');
  }

  const filter = { _id: { $in: lines.map(item => item.productId) } };
  const fingerprint = createHash('sha256').update(JSON.stringify({ customer, lines })).digest('hex');
  let result;
  try {
    result = await mongoose.connection.transaction(async session => {
      const existing = await Order.findById(requestId).session(session).lean();
      if (existing) return { order: existing, status: 200 };

      const products = await Product.find(filter).session(session).lean();
      const orderItems = [];
      for (const item of lines) {
        const product = products.find(product => product._id === item.productId);
        if (!product?.sizes.includes(item.size)) return { status: 400 };
        orderItems.push({ ...item, name: product.name, unitPrice: product.price });
      }
      const total = orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      const order = new Order({ _id: requestId, fingerprint, customer, items: orderItems, total });
      await order.save({ session });
      await Product.updateMany(filter, { $inc: { orderCount: 1 } }, { session });
      return { order, status: 201 };
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const order = await Order.findById(requestId).lean();
    if (!order) throw error;
    result = { order, status: 200 };
  }

  const { order, status } = result;
  if (!order) return fail(res, 400, 'Některý model nebo velikost už nejsou v nabídce.');
  if (order.fingerprint !== fingerprint) return fail(res, 409, 'Objednávka s tímto číslem už existuje.');
  res.status(status).json({ orderId: order._id, total: order.total });
});

app.use('/api', (req, res) => fail(res, 404, 'Tato adresa API neexistuje.'));
app.use(express.static(path.join(__dirname, 'public')));
app.use((req, res) => res.status(404).send('Stránka nebyla nalezena.'));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if ([400, 413].includes(error.status)) {
    return fail(res, error.status, 'Požadavek nemá správný formát nebo je příliš velký.');
  }
  console.error(error.name, error.code);
  fail(res, 500, 'Server požadavek nezpracoval. Zkus to znovu.');
});

async function start() {
  const { MONGODB_URI, PORT = 3000 } = process.env;
  if (!MONGODB_URI) throw new Error('Doplň MONGODB_URI v souboru .env.');
  await mongoose.connect(MONGODB_URI, { dbName: 'krok', serverSelectionTimeoutMS: 8000 });
  await Promise.all([Product.init(), Order.init()]);
  await seedProducts();
  app.listen(Number(PORT || 3000), () => console.log(`KROK běží na http://localhost:${PORT || 3000}`));
}

start().catch(async error => {
  console.error('Start se nezdařil.', process.env.MONGODB_URI ? error.name : error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});