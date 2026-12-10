require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Category = require('./models/Category');
const Product = require('./models/Product');
const InventoryTransaction = require('./models/InventoryTransaction');

async function seed() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/waretrack_db');
  await Promise.all([User.deleteMany({}), Category.deleteMany({}), InventoryTransaction.deleteMany({}), Product.deleteMany({})]);

  const [admin, staff] = await Promise.all([
    User.create({ name: 'Warehouse Admin', email: 'admin@waretrack.com', password: 'admin123', role: 'ADMIN' }),
    User.create({ name: 'Warehouse Staff', email: 'staff@waretrack.com', password: 'staff123', role: 'STAFF' })
  ]);
  const categoryNames = ['Electronics', 'Computer Accessories', 'Office Equipment', 'Networking Devices', 'Stationery'];
  const categories = await Category.insertMany(categoryNames.map((name) => ({ name })));

  const samples = [
    ['Dell 24 Monitor', 'MON-DELL24', '8901234567890', 12, 3, 14500, 'Dell India', 'A-01-02', 'Electronics'],
    ['HP Laser Printer', 'PRN-HP1020', '8901234567891', 5, 2, 18500, 'HP Supplies', 'A-02-01', 'Office Equipment'],
    ['Wireless Keyboard', 'KEY-LOGI01', '8901234567892', 28, 8, 950, 'Logitech', 'B-01-03', 'Computer Accessories'],
    ['USB-C Dock', 'DOC-USBC01', '8901234567893', 9, 4, 3200, 'Anker', 'B-02-02', 'Computer Accessories'],
    ['Network Switch 24P', 'NET-SW24', '8901234567894', 3, 2, 12500, 'TP-Link', 'C-01-01', 'Networking Devices'],
    ['CAT6 Ethernet Cable', 'NET-CAT6', '8901234567895', 60, 15, 420, 'D-Link', 'C-03-04', 'Networking Devices'],
    ['Thermal Printer', 'PRN-THERM', '8901234567896', 0, 2, 7800, 'Zebra', 'A-03-02', 'Office Equipment'],
    ['A4 Copy Paper', 'STAT-A4', '8901234567897', 2, 10, 280, 'JK Paper', 'D-01-05', 'Stationery'],
    ['Ballpoint Pen Pack', 'STAT-PEN50', '8901234567898', 75, 20, 350, 'Camlin', 'D-02-02', 'Stationery'],
    ['Portable Barcode Scanner', 'SCN-BAR01', '8901234567899', 7, 3, 5600, 'Honeywell', 'C-04-01', 'Electronics']
  ];
  const products = [];
  for (const [name, sku, barcode, quantity, minimumStockLevel, unitPrice, supplierName, warehouseLocation, categoryName] of samples) {
    const category = categories.find((item) => item.name === categoryName);
    products.push(await Product.create({ name, sku, barcode, quantity, minimumStockLevel, unitPrice, supplierName, warehouseLocation, category: category._id, description: `Demo stock item for ${name}` }));
  }
  for (let index = 0; index < 8; index++) {
    const product = products[index];
    const quantity = index % 3 === 0 ? 5 : 3;
    await InventoryTransaction.create({
      transactionId: `TRX-DEMO-${index + 1}`,
      product: product._id,
      type: 'STOCK_IN',
      quantity,
      previousStock: Math.max(0, product.quantity - quantity),
      updatedStock: product.quantity,
      supplier: product.supplierName,
      referenceNumber: `REF-DEMO-${100 + index}`,
      notes: 'Initial demo stock receipt',
      performedBy: admin._id,
      transactionDate: new Date(Date.now() - (8 - index) * 86400000)
    });
  }
  console.log('Seed complete');
  console.log('Admin: admin@waretrack.com / admin123');
  console.log('Staff: staff@waretrack.com / staff123');
  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
