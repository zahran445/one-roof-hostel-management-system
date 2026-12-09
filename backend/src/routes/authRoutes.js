const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { validate } = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimiter');
const {
  loginValidator,
  changePasswordValidator,
  createUserValidator,
} = require('../validators/authValidator');

router.post('/login', authLimiter, loginValidator, validate, authController.login);
router.get('/me', authenticate, authController.getMe);
router.put('/change-password', authenticate, changePasswordValidator, validate, authController.changePassword);

// Owner-only user management
router.get('/users', authenticate, authorize('OWNER'), authController.listUsers);
router.post('/users', authenticate, authorize('OWNER'), createUserValidator, validate, authController.createUser);
router.patch('/users/:id/toggle-status', authenticate, authorize('OWNER'), authController.toggleUserStatus);

module.exports = router;
