const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
  barcode: { type: String, required: true, unique: true, trim: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  description: { type: String, default: '' },
  quantity: { type: Number, required: true, min: 0, default: 0 },
  minimumStockLevel: { type: Number, required: true, min: 0, default: 0 },
  unitPrice: { type: Number, required: true, min: 0 },
  supplierName: { type: String, required: true, trim: true },
  warehouseLocation: { type: String, required: true, trim: true }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
