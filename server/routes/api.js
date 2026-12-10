const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const InventoryTransaction = require('../models/InventoryTransaction');
const { protect, allow } = require('../middleware/auth');

const router = express.Router();
const signToken = (user) => jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' });
const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role });
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/auth/register', protect, allow('ADMIN'), async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'Name, email and password are required' });
    if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ message: 'Email already exists' });
    const user = await User.create({ name, email, password, role: role === 'ADMIN' ? 'ADMIN' : 'STAFF' });
    res.status(201).json(publicUser(user));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.get('/auth/me', protect, (req, res) => res.json(publicUser(req.user)));

router.get('/categories', protect, async (req, res) => {
  const categories = await Category.find().sort({ name: 1 });
  const counts = await Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]);
  const countMap = Object.fromEntries(counts.map((item) => [String(item._id), item.count]));
  res.json(categories.map((category) => ({ ...category.toObject(), productCount: countMap[String(category._id)] || 0 })));
});

router.post('/categories', protect, allow('ADMIN'), async (req, res) => {
  try {
    const category = await Category.create(req.body);
    res.status(201).json(category);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.put('/categories/:id', protect, allow('ADMIN'), async (req, res) => {
  try {
    const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!category) return res.status(404).json({ message: 'Category not found' });
    res.json(category);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.delete('/categories/:id', protect, allow('ADMIN'), async (req, res) => {
  if (await Product.exists({ category: req.params.id })) {
    return res.status(400).json({ message: 'Category cannot be deleted because products use it' });
  }
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) return res.status(404).json({ message: 'Category not found' });
  res.json({ message: 'Category deleted' });
});

router.get('/products', protect, async (req, res) => {
  const { search = '', category = '', status = '', sort = 'createdAt', order = 'desc', page = 1, limit = 10 } = req.query;
  const filter = {};
  if (search) {
    const safe = escapeRegex(search);
    filter.$or = [{ name: { $regex: safe, $options: 'i' } }, { sku: { $regex: safe, $options: 'i' } }, { barcode: { $regex: safe, $options: 'i' } }];
  }
  if (category) filter.category = category;
  if (status === 'OUT_OF_STOCK') filter.quantity = 0;
  if (status === 'LOW_STOCK') filter.$expr = { $and: [{ $gt: ['$quantity', 0] }, { $lte: ['$quantity', '$minimumStockLevel'] }] };
  if (status === 'IN_STOCK') filter.$expr = { $gt: ['$quantity', '$minimumStockLevel'] };

  const sortMap = { name: 'name', sku: 'sku', quantity: 'quantity', price: 'unitPrice', createdAt: 'createdAt' };
  const sortField = sortMap[sort] || 'createdAt';
  const [products, total] = await Promise.all([
    Product.find(filter).populate('category', 'name').sort({ [sortField]: order === 'asc' ? 1 : -1 }).skip((Number(page) - 1) * Number(limit)).limit(Number(limit)),
    Product.countDocuments(filter)
  ]);
  res.json({ products, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
});

router.get('/products/barcode/:barcode', protect, async (req, res) => {
  const product = await Product.findOne({ barcode: req.params.barcode }).populate('category', 'name');
  if (!product) return res.status(404).json({ message: 'Barcode not found' });
  res.json(product);
});

router.get('/products/:id', protect, async (req, res) => {
  const product = await Product.findById(req.params.id).populate('category', 'name');
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json(product);
});

router.post('/products', protect, allow('ADMIN', 'STAFF'), async (req, res) => {
  try {
    const data = { ...req.body };
    data.sku = String(data.sku || '').trim().toUpperCase();
    if (!data.barcode) data.barcode = `${Date.now()}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
    const product = await Product.create(data);
    res.status(201).json(await product.populate('category', 'name'));
  } catch (error) {
    res.status(400).json({ message: error.code === 11000 ? 'Duplicate SKU or barcode number' : error.message });
  }
});

router.put('/products/:id', protect, allow('ADMIN', 'STAFF'), async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }).populate('category', 'name');
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (error) {
    res.status(400).json({ message: error.code === 11000 ? 'Duplicate SKU or barcode number' : error.message });
  }
});

router.delete('/products/:id', protect, allow('ADMIN'), async (req, res) => {
  const used = await InventoryTransaction.exists({ product: req.params.id });
  if (used) return res.status(400).json({ message: 'Product cannot be deleted because stock transactions exist' });
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json({ message: 'Product deleted' });
});

async function createStockTransaction(req, res, type) {
  const { productId, quantity, supplier, issuedTo, referenceNumber, date, notes } = req.body;
  const qty = Number(quantity);
  if (!productId || !Number.isInteger(qty) || qty < 1) {
    return res.status(400).json({ message: 'Select a product and enter a valid quantity' });
  }
  const product = await Product.findById(productId);
  if (!product) return res.status(404).json({ message: 'Product not found' });
  const previousStock = product.quantity;
  if (type === 'STOCK_OUT' && qty > previousStock) {
    return res.status(400).json({ message: `Insufficient stock. Available quantity is ${previousStock}` });
  }
  const updatedStock = type === 'STOCK_IN' ? previousStock + qty : previousStock - qty;
  product.quantity = updatedStock;
  await product.save();
  try {
    const transaction = await InventoryTransaction.create({
      transactionId: `TRX-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      product: product._id, type, quantity: qty, previousStock, updatedStock,
      supplier: supplier || '', issuedTo: issuedTo || '', referenceNumber: referenceNumber || '',
      notes: notes || '', performedBy: req.user._id,
      transactionDate: date ? new Date(date) : new Date()
    });
    res.status(201).json(await transaction.populate([{ path: 'product', select: 'name sku barcode' }, { path: 'performedBy', select: 'name role' }]));
  } catch (error) {
    product.quantity = previousStock;
    await product.save();
    res.status(500).json({ message: 'Transaction could not be recorded; stock was rolled back' });
  }
}

router.post('/inventory/stock-in', protect, (req, res) => createStockTransaction(req, res, 'STOCK_IN'));
router.post('/inventory/stock-out', protect, (req, res) => createStockTransaction(req, res, 'STOCK_OUT'));

router.get('/inventory/transactions', protect, async (req, res) => {
  const { search = '', type = '', product = '', sort = 'desc', page = 1, limit = 15, startDate = '', endDate = '' } = req.query;
  const filter = {};
  if (type) filter.type = type;
  if (product) filter.product = product;
  if (startDate || endDate) {
    filter.transactionDate = {};
    if (startDate) filter.transactionDate.$gte = new Date(startDate);
    if (endDate) filter.transactionDate.$lte = new Date(`${endDate}T23:59:59`);
  }
  let query = InventoryTransaction.find(filter).populate('product', 'name sku barcode').populate('performedBy', 'name role');
  let transactions = await query.sort({ transactionDate: sort === 'asc' ? 1 : -1 });
  if (search) {
    const safe = escapeRegex(search).toLowerCase();
    transactions = transactions.filter((item) =>
      `${item.transactionId} ${item.referenceNumber} ${item.product?.name || ''} ${item.product?.sku || ''}`.toLowerCase().includes(safe)
    );
  }
  const total = transactions.length;
  const start = (Number(page) - 1) * Number(limit);
  res.json({ transactions: transactions.slice(start, start + Number(limit)), total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
});

router.get('/dashboard/stats', protect, async (req, res) => {
  const [productCount, categoryCount, products, transactions] = await Promise.all([
    Product.countDocuments(), Category.countDocuments(), Product.find().populate('category', 'name'), InventoryTransaction.find().populate('product', 'name sku').populate('performedBy', 'name').sort({ transactionDate: -1 }).limit(8)
  ]);
  const totalStock = products.reduce((sum, item) => sum + item.quantity, 0);
  const lowStock = products.filter((item) => item.quantity > 0 && item.quantity <= item.minimumStockLevel);
  const outOfStock = products.filter((item) => item.quantity === 0);
  res.json({
    totalProducts: productCount, totalStock, lowStockProducts: lowStock.length,
    outOfStockProducts: outOfStock.length, totalCategories: categoryCount,
    recentTransactions: transactions, lowStockItems: lowStock
  });
});

router.get('/dashboard/charts', protect, async (req, res) => {
  const products = await Product.find().populate('category', 'name');
  const categoryMap = {};
  products.forEach((product) => {
    const name = product.category?.name || 'Uncategorized';
    categoryMap[name] = (categoryMap[name] || 0) + product.quantity;
  });
  const transactions = await InventoryTransaction.find({ transactionDate: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }).sort({ transactionDate: 1 });
  const movementMap = {};
  transactions.forEach((item) => {
    const day = item.transactionDate.toISOString().slice(0, 10);
    movementMap[day] ||= { date: day, inward: 0, outward: 0 };
    movementMap[day][item.type === 'STOCK_IN' ? 'inward' : 'outward'] += item.quantity;
  });
  res.json({ inventoryByCategory: Object.entries(categoryMap).map(([name, stock]) => ({ name, stock })), stockMovement: Object.values(movementMap) });
});

router.get('/reports/summary', protect, async (req, res) => {
  const { startDate = '', endDate = '' } = req.query;
  const dateFilter = {};
  if (startDate || endDate) {
    dateFilter.transactionDate = {};
    if (startDate) dateFilter.transactionDate.$gte = new Date(startDate);
    if (endDate) dateFilter.transactionDate.$lte = new Date(`${endDate}T23:59:59`);
  }
  const [products, transactions] = await Promise.all([
    Product.find().populate('category', 'name'),
    InventoryTransaction.find(dateFilter).populate('product', 'name sku').populate('performedBy', 'name').sort({ transactionDate: -1 })
  ]);
  const inventoryValue = products.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const inward = transactions.filter((item) => item.type === 'STOCK_IN').reduce((sum, item) => sum + item.quantity, 0);
  const outward = transactions.filter((item) => item.type === 'STOCK_OUT').reduce((sum, item) => sum + item.quantity, 0);
  const categoryMap = {};
  products.forEach((item) => {
    const name = item.category?.name || 'Uncategorized';
    categoryMap[name] ||= { category: name, quantity: 0, value: 0 };
    categoryMap[name].quantity += item.quantity;
    categoryMap[name].value += item.quantity * item.unitPrice;
  });
  res.json({
    totalInventoryValue: inventoryValue,
    totalProducts: products.length,
    lowStockProducts: products.filter((item) => item.quantity > 0 && item.quantity <= item.minimumStockLevel).length,
    outOfStockProducts: products.filter((item) => item.quantity === 0).length,
    stockInward: inward, stockOutward: outward,
    categorySummary: Object.values(categoryMap),
    recentMovements: transactions.slice(0, 20)
  });
});

router.get('/reports/export', protect, async (req, res) => {
  const products = await Product.find().populate('category', 'name');
  const rows = [['Name', 'SKU', 'Barcode', 'Category', 'Quantity', 'Minimum Stock', 'Unit Price', 'Supplier', 'Location']];
  products.forEach((item) => rows.push([item.name, item.sku, item.barcode, item.category?.name || '', item.quantity, item.minimumStockLevel, item.unitPrice, item.supplierName, item.warehouseLocation]));
  const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="waretrack-inventory.csv"');
  res.send(csv);
});

module.exports = router;
