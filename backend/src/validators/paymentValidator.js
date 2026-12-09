const { body } = require('express-validator');

const generateInvoicesValidator = [
  body('month').isInt({ min: 1, max: 12 }).withMessage('Month must be between 1 and 12'),
  body('year').isInt({ min: 2020, max: 2100 }).withMessage('Valid year is required'),
];

const recordPaymentValidator = [
  body('residentId').isInt({ min: 1 }).withMessage('Resident is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('paymentMethod').isIn(['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER']).withMessage('Invalid payment method'),
  body('category')
    .isIn(['MONTHLY_RENT', 'SECURITY_DEPOSIT', 'ADVANCE_RENT', 'OTHER_CHARGES', 'REFUND'])
    .withMessage('Invalid payment category'),
];

const recordRefundValidator = [
  body('residentId').isInt({ min: 1 }).withMessage('Resident is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('Refund amount must be greater than 0'),
  body('paymentMethod').isIn(['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER']),
];

module.exports = {
  generateInvoicesValidator,
  recordPaymentValidator,
  recordRefundValidator,
};
