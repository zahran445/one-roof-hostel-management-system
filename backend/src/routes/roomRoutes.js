const express = require('express');
const router = express.Router();
const roomController = require('../controllers/roomController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  createRoomValidator,
  updateRoomValidator,
  addBedValidator,
  allocateBedValidator,
  transferBedValidator,
} = require('../validators/roomValidator');

router.use(authenticate);

router.get('/', roomController.listRooms);
router.get('/beds/available', roomController.listAvailableBeds);
router.get('/:id', roomController.getRoomById);
router.post('/', createRoomValidator, validate, roomController.createRoom);
router.put('/:id', updateRoomValidator, validate, roomController.updateRoom);
router.delete('/:id', roomController.deleteRoom);

router.post('/:id/beds', addBedValidator, validate, roomController.addBed);
router.patch('/beds/:bedId/status', roomController.updateBedStatus);
router.delete('/beds/:bedId', roomController.deleteBed);
router.post('/allocate', allocateBedValidator, validate, roomController.allocateBed);
router.post('/transfer', transferBedValidator, validate, roomController.transferBed);

module.exports = router;
