const { body } = require('express-validator');

const createExpenseValidator = [
  body('categoryId').isInt({ min: 1 }).withMessage('Expense category is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('expenseDate').isISO8601().withMessage('Valid expense date is required'),
  body('paymentMethod').isIn(['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER']).withMessage('Invalid payment method'),
];

module.exports = { createExpenseValidator };
