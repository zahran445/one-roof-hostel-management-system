const { body } = require('express-validator');

const createEnquiryValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('phone').trim().notEmpty().withMessage('Phone number is required'),
  body('interestedRoomType').trim().notEmpty().withMessage('Interested room type is required'),
];

const updateEnquiryValidator = [
  body('status')
    .optional()
    .isIn(['NEW', 'CONTACTED', 'INTERESTED', 'CONFIRMED', 'CONVERTED', 'REJECTED']),
];

module.exports = { createEnquiryValidator, updateEnquiryValidator };
