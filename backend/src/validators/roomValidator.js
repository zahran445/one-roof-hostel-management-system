const { body } = require('express-validator');

const createRoomValidator = [
  body('roomNumber').trim().notEmpty().withMessage('Room number is required'),
  body('floor').isInt({ min: 0 }).withMessage('Floor must be a valid number'),
  body('roomType').trim().notEmpty().withMessage('Room type is required'),
  body('capacity').isInt({ min: 0, max: 30 }).withMessage('Capacity must be between 0 and 30'),
  body('monthlyRent').isFloat({ min: 0 }).withMessage('Monthly rent must be >= 0'),
];

const updateRoomValidator = [
  body('roomNumber').optional().trim().notEmpty().withMessage('Room number cannot be empty'),
  body('floor').optional().isInt({ min: 0 }).withMessage('Floor must be a valid number'),
  body('capacity').optional().isInt({ min: 1, max: 20 }).withMessage('Capacity must be between 1 and 20'),
  body('monthlyRent').optional().isFloat({ min: 0 }).withMessage('Monthly rent must be >= 0'),
  body('status').optional().isIn(['AVAILABLE', 'FULL', 'MAINTENANCE']),
];

const addBedValidator = [
  body('bedNumber').trim().notEmpty().withMessage('Bed number is required'),
];

const allocateBedValidator = [
  body('residentId').isInt({ min: 1 }).withMessage('Valid residentId is required'),
  body('bedId').isInt({ min: 1 }).withMessage('Valid bedId is required'),
];

const transferBedValidator = [
  body('residentId').isInt({ min: 1 }).withMessage('Valid residentId is required'),
  body('targetBedId').isInt({ min: 1 }).withMessage('Valid targetBedId is required'),
];

module.exports = {
  createRoomValidator,
  updateRoomValidator,
  addBedValidator,
  allocateBedValidator,
  transferBedValidator,
};
