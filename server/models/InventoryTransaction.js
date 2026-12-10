const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  transactionId: { type: String, required: true, unique: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  type: { type: String, enum: ['STOCK_IN', 'STOCK_OUT'], required: true },
  quantity: { type: Number, required: true, min: 1 },
  previousStock: { type: Number, required: true, min: 0 },
  updatedStock: { type: Number, required: true, min: 0 },
  supplier: { type: String, default: '' },
  issuedTo: { type: String, default: '' },
  referenceNumber: { type: String, default: '' },
  notes: { type: String, default: '' },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  transactionDate: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('InventoryTransaction', transactionSchema);
