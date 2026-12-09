const { body } = require('express-validator');

const createResidentValidator = [
  body('fullName').trim().notEmpty().withMessage('Full name is required'),
  body('phone').trim().notEmpty().withMessage('Phone number is required'),
  body('permanentAddress').trim().notEmpty().withMessage('Permanent address is required'),
  body('emergencyContact').trim().notEmpty().withMessage('Emergency contact is required'),
  body('parentName').trim().notEmpty().withMessage('Parent/guardian name is required'),
  body('parentPhone').trim().notEmpty().withMessage('Parent/guardian phone is required'),
  body('idProofNumber').optional({ nullable: true }).trim(),
  body('joiningDate').isISO8601().withMessage('Valid joining date is required'),
  body('monthlyRent').isFloat({ min: 0 }).withMessage('Monthly rent must be >= 0'),
];

const checkoutValidator = [
  body('checkoutDate').isISO8601().withMessage('Valid checkout date is required'),
  body('depositDeduction').optional().isFloat({ min: 0 }).withMessage('Deduction must be >= 0'),
];

module.exports = { createResidentValidator, checkoutValidator };
