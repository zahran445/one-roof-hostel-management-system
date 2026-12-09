const prisma = require('../prisma/client');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { logActivity } = require('../utils/auditLog');
const {
  syncRoomStatus,
  allocateResidentToBed,
  transferResidentBed,
} = require('../services/roomService');

const listRooms = async (req, res, next) => {
  try {
    const { floor, status, roomType, search } = req.query;
    const where = { isDeleted: false };

    if (floor !== undefined && floor !== '') {
      where.floor = parseInt(floor, 10);
    }
    if (status) {
      where.status = status;
    }
    if (roomType) {
      where.roomType = roomType;
    }
    if (search) {
      where.OR = [
        { roomNumber: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const rooms = await prisma.room.findMany({
      where,
      include: {
        beds: {
          orderBy: { bedNumber: 'asc' },
          include: {
            currentResident: {
              select: { id: true, residentCode: true, fullName: true, phone: true },
            },
          },
        },
      },
      orderBy: [{ floor: 'asc' }, { roomNumber: 'asc' }],
    });

    return sendSuccess(res, rooms, 'Rooms fetched');
  } catch (err) {
    next(err);
  }
};

const getRoomById = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const room = await prisma.room.findFirst({
      where: { id, isDeleted: false },
      include: {
        beds: {
          orderBy: { bedNumber: 'asc' },
          include: {
            currentResident: {
              select: { id: true, residentCode: true, fullName: true, phone: true, joiningDate: true },
            },
          },
        },
        inventory: true,
      },
    });
    if (!room) return sendError(res, 'Room not found.', 404);
    return sendSuccess(res, room, 'Room fetched');
  } catch (err) {
    next(err);
  }
};

const createRoom = async (req, res, next) => {
  try {
    const {
      roomNumber,
      floor,
      section,
      roomType,
      capacity,
      doubleCots,
      singleCots,
      attachedBathroom,
      amenities,
      monthlyRent,
      description,
      status,
    } = req.body;
    const roomStatus = status || 'AVAILABLE';

    const dCots = doubleCots ? parseInt(doubleCots, 10) : 0;
    const sCots = singleCots ? parseInt(singleCots, 10) : 0;
    const computedCapacity = (dCots > 0 || sCots > 0) ? (dCots * 2 + sCots) : parseInt(capacity, 10);

    const room = await prisma.$transaction(async (tx) => {
      const created = await tx.room.create({
        data: {
          roomNumber,
          floor: parseInt(floor, 10),
          section: section || null,
          roomType,
          capacity: computedCapacity,
          doubleCots: dCots,
          singleCots: sCots,
          attachedBathroom: Boolean(attachedBathroom),
          amenities: amenities || null,
          monthlyRent: parseFloat(monthlyRent),
          description: description || null,
          status: roomStatus,
        },
      });

      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const bedsToCreate = [];
      for (let i = 0; i < created.capacity; i++) {
        bedsToCreate.push({
          roomId: created.id,
          bedNumber: `${roomNumber}-${letters[i] || i + 1}`,
          status: roomStatus === 'MAINTENANCE' ? 'MAINTENANCE' : 'AVAILABLE',
        });
      }
      await tx.bed.createMany({ data: bedsToCreate });

      await logActivity(
        {
          userId: req.user.id,
          action: 'ROOM_CREATED',
          entityType: 'Room',
          entityId: created.id,
          description: `Created Room ${roomNumber} (Floor ${floor}, ${created.capacity} beds)`,
          ipAddress: req.ip,
        },
        tx
      );

      return tx.room.findUnique({
        where: { id: created.id },
        include: { beds: true },
      });
    });

    return sendSuccess(res, room, 'Room created successfully', 201);
  } catch (err) {
    next(err);
  }
};

const updateRoom = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await prisma.room.findFirst({
      where: { id, isDeleted: false },
      include: { beds: { orderBy: { id: 'asc' } } },
    });
    if (!existing) return sendError(res, 'Room not found.', 404);

    const {
      roomNumber,
      floor,
      section,
      roomType,
      capacity,
      doubleCots,
      singleCots,
      attachedBathroom,
      amenities,
      monthlyRent,
      description,
      status,
    } = req.body;

    const nextDoubleCots = doubleCots !== undefined ? parseInt(doubleCots, 10) : existing.doubleCots;
    const nextSingleCots = singleCots !== undefined ? parseInt(singleCots, 10) : existing.singleCots;
    const nextCapacity =
      doubleCots !== undefined || singleCots !== undefined
        ? nextDoubleCots * 2 + nextSingleCots
        : capacity !== undefined
        ? parseInt(capacity, 10)
        : existing.capacity;

    const targetRoomNum = roomNumber !== undefined ? roomNumber : existing.roomNumber;
    const currentBedCount = existing.beds.length;
    const occupiedCount = existing.beds.filter((b) => b.status === 'OCCUPIED' || b.currentResidentId !== null).length;

    if (nextCapacity < occupiedCount) {
      return sendError(
        res,
        `Cannot reduce capacity to ${nextCapacity} because ${occupiedCount} bed(s) are currently occupied.`,
        400
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (nextCapacity > currentBedCount) {
        const diff = nextCapacity - currentBedCount;
        const existingNumbers = new Set(existing.beds.map((b) => b.bedNumber));
        const newBeds = [];
        let idx = currentBedCount + 1;
        while (newBeds.length < diff) {
          const candidate = `${targetRoomNum}-B${idx}`;
          if (!existingNumbers.has(candidate)) {
            existingNumbers.add(candidate);
            newBeds.push({
              roomId: id,
              bedNumber: candidate,
              status: (status || existing.status) === 'MAINTENANCE' ? 'MAINTENANCE' : 'AVAILABLE',
            });
          }
          idx++;
        }
        await tx.bed.createMany({ data: newBeds });
      } else if (nextCapacity < currentBedCount) {
        const toRemove = currentBedCount - nextCapacity;
        const removableBeds = [...existing.beds]
          .reverse()
          .filter((b) => b.status !== 'OCCUPIED' && b.currentResidentId === null);

        let removed = 0;
        for (const bed of removableBeds) {
          if (removed >= toRemove) break;
          const allocCount = await tx.roomAllocation.count({ where: { bedId: bed.id } });
          if (allocCount === 0) {
            await tx.bed.delete({ where: { id: bed.id } });
            removed++;
          }
        }
        if (removed < toRemove) {
          const err = new Error(
            `Could only remove ${removed} of ${toRemove} excess beds because remaining beds have historical allocation records.`
          );
          err.statusCode = 400;
          throw err;
        }
      }

      const saved = await tx.room.update({
        where: { id },
        data: {
          ...(roomNumber !== undefined && { roomNumber }),
          ...(floor !== undefined && { floor: parseInt(floor, 10) }),
          ...(section !== undefined && { section }),
          ...(roomType !== undefined && { roomType }),
          capacity: nextCapacity,
          ...(doubleCots !== undefined && { doubleCots: nextDoubleCots }),
          ...(singleCots !== undefined && { singleCots: nextSingleCots }),
          ...(attachedBathroom !== undefined && { attachedBathroom: Boolean(attachedBathroom) }),
          ...(amenities !== undefined && { amenities }),
          ...(monthlyRent !== undefined && { monthlyRent: parseFloat(monthlyRent) }),
          ...(description !== undefined && { description }),
          ...(status !== undefined && { status }),
        },
        include: { beds: { orderBy: { bedNumber: 'asc' } } },
      });

      await syncRoomStatus(id, tx);
      return saved;
    });

    await logActivity({
      userId: req.user.id,
      action: 'ROOM_UPDATED',
      entityType: 'Room',
      entityId: id,
      description: `Updated Room ${updated.roomNumber} (Capacity: ${updated.capacity} beds)`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, updated, 'Room updated successfully');
  } catch (err) {
    next(err);
  }
};

const deleteRoom = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const room = await prisma.room.findFirst({
      where: { id, isDeleted: false },
      include: { beds: true },
    });
    if (!room) return sendError(res, 'Room not found.', 404);

    const hasOccupied = room.beds.some((b) => b.status === 'OCCUPIED' || b.currentResidentId !== null);
    if (hasOccupied) {
      return sendError(res, 'Cannot delete room with active residents assigned.', 400);
    }

    await prisma.room.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date() },
    });

    await logActivity({
      userId: req.user.id,
      action: 'ROOM_DELETED',
      entityType: 'Room',
      entityId: id,
      description: `Deleted Room ${room.roomNumber}`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, null, 'Room deleted successfully');
  } catch (err) {
    next(err);
  }
};

const addBed = async (req, res, next) => {
  try {
    const roomId = parseInt(req.params.id, 10);
    const { bedNumber, status, maintenanceNotes } = req.body;
    const room = await prisma.room.findFirst({ where: { id: roomId, isDeleted: false } });
    if (!room) return sendError(res, 'Room not found.', 404);

    const bed = await prisma.bed.create({
      data: {
        roomId,
        bedNumber,
        status: status || 'AVAILABLE',
        maintenanceNotes: maintenanceNotes || null,
      },
    });

    await syncRoomStatus(roomId);
    return sendSuccess(res, bed, 'Bed added to room', 201);
  } catch (err) {
    next(err);
  }
};

const updateBedStatus = async (req, res, next) => {
  try {
    const bedId = parseInt(req.params.bedId, 10);
    const { status, maintenanceNotes } = req.body;
    const bed = await prisma.bed.findUnique({ where: { id: bedId } });
    if (!bed) return sendError(res, 'Bed not found.', 404);

    if (bed.currentResidentId && status !== 'OCCUPIED') {
      return sendError(res, 'Cannot change status of an occupied bed. Transfer or checkout resident first.', 400);
    }

    const updated = await prisma.bed.update({
      where: { id: bedId },
      data: {
        status,
        maintenanceNotes: maintenanceNotes !== undefined ? maintenanceNotes : bed.maintenanceNotes,
      },
    });

    await syncRoomStatus(bed.roomId);
    return sendSuccess(res, updated, 'Bed status updated');
  } catch (err) {
    next(err);
  }
};

const deleteBed = async (req, res, next) => {
  try {
    const bedId = parseInt(req.params.bedId, 10);
    const bed = await prisma.bed.findUnique({ where: { id: bedId } });
    if (!bed) return sendError(res, 'Bed not found.', 404);

    if (bed.status === 'OCCUPIED' || bed.currentResidentId !== null) {
      return sendError(res, 'Cannot delete an occupied bed. Transfer or checkout the resident first.', 400);
    }

    const allocCount = await prisma.roomAllocation.count({ where: { bedId } });
    if (allocCount > 0) {
      return sendError(
        res,
        'Cannot delete a bed with historical allocation records. Mark it under Maintenance instead.',
        400
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.bed.delete({ where: { id: bedId } });
      const remaining = await tx.bed.count({ where: { roomId: bed.roomId } });
      await tx.room.update({
        where: { id: bed.roomId },
        data: { capacity: remaining },
      });
      await syncRoomStatus(bed.roomId, tx);
    });

    await logActivity({
      userId: req.user.id,
      action: 'BED_DELETED',
      entityType: 'Bed',
      entityId: bedId,
      description: `Deleted bed ${bed.bedNumber}`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, null, `Bed ${bed.bedNumber} deleted successfully`);
  } catch (err) {
    next(err);
  }
};

const listAvailableBeds = async (req, res, next) => {
  try {
    const beds = await prisma.bed.findMany({
      where: {
        status: 'AVAILABLE',
        currentResidentId: null,
        room: { isDeleted: false, status: { not: 'MAINTENANCE' } },
      },
      include: {
        room: { select: { id: true, roomNumber: true, floor: true, roomType: true, monthlyRent: true } },
      },
      orderBy: [{ room: { roomNumber: 'asc' } }, { bedNumber: 'asc' }],
    });
    return sendSuccess(res, beds, 'Available beds fetched');
  } catch (err) {
    next(err);
  }
};

const allocateBed = async (req, res, next) => {
  try {
    const { residentId, bedId } = req.body;
    const allocation = await allocateResidentToBed({
      residentId: parseInt(residentId, 10),
      bedId: parseInt(bedId, 10),
      userId: req.user.id,
      ipAddress: req.ip,
    });
    return sendSuccess(res, allocation, 'Bed allocated successfully', 201);
  } catch (err) {
    next(err);
  }
};

const transferBed = async (req, res, next) => {
  try {
    const { residentId, targetBedId, transferNote } = req.body;
    const allocation = await transferResidentBed({
      residentId: parseInt(residentId, 10),
      targetBedId: parseInt(targetBedId, 10),
      transferNote,
      userId: req.user.id,
      ipAddress: req.ip,
    });
    return sendSuccess(res, allocation, 'Resident transferred successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listRooms,
  getRoomById,
  createRoom,
  updateRoom,
  deleteRoom,
  addBed,
  updateBedStatus,
  deleteBed,
  listAvailableBeds,
  allocateBed,
  transferBed,
};
