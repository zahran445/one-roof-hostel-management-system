const { body } = require('express-validator');

const createComplaintValidator = [
  body('residentId').optional({ nullable: true, checkFalsy: true }).isInt({ min: 1 }).withMessage('Valid resident is required'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('priority').optional().isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
];

const updateComplaintValidator = [
  body('status').optional().isIn(['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
  body('priority').optional().isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
];

module.exports = { createComplaintValidator, updateComplaintValidator };
