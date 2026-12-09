const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const notificationController = require('../controllers/notificationController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

router.use(authenticate);

router.get('/', notificationController.getNotificationsOverview);
router.post(
  '/announcements',
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('message').trim().notEmpty().withMessage('Message is required'),
  ],
  validate,
  notificationController.createAnnouncement
);
router.put('/announcements/:id', notificationController.updateAnnouncement);
router.delete('/announcements/:id', notificationController.deleteAnnouncement);

router.post(
  '/reminders',
  [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('dueDate').isISO8601().withMessage('Valid due date is required'),
  ],
  validate,
  notificationController.createReminder
);
router.patch('/reminders/:id/toggle', notificationController.toggleReminder);
router.delete('/reminders/:id', notificationController.deleteReminder);

module.exports = router;
