const dayjs = require('dayjs');

const formatCode = (prefix, seq, pad = 4) => {
  const year = dayjs().format('YYYY');
  return `${prefix}-${year}-${String(seq).padStart(pad, '0')}`;
};

const generateResidentCode = (seq) => formatCode('OR', seq, 4);
const generatePaymentCode = (seq) => formatCode('PAY', seq, 5);
const generateInvoiceNumber = (year, month, seq) =>
  `INV-${year}${String(month).padStart(2, '0')}-${String(seq).padStart(4, '0')}`;
const generateRefundCode = (seq) => formatCode('REF', seq, 4);
const generateExpenseCode = (seq) => formatCode('EXP', seq, 4);
const generateComplaintCode = (seq) => formatCode('CMP', seq, 4);
const generateInventoryCode = (seq) => `INV-ITEM-${String(seq).padStart(4, '0')}`;

module.exports = {
  generateResidentCode,
  generatePaymentCode,
  generateInvoiceNumber,
  generateRefundCode,
  generateExpenseCode,
  generateComplaintCode,
  generateInventoryCode,
};
