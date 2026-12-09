const prisma = require('../prisma/client');
const { logActivity } = require('../utils/auditLog');

const syncRoomStatus = async (roomId, tx = prisma) => {
  const room = await tx.room.findUnique({
    where: { id: roomId },
    include: { beds: true },
  });
  if (!room || room.status === 'MAINTENANCE') return;

  const hasAvailable = room.beds.some((b) => b.status === 'AVAILABLE');
  const nextStatus = hasAvailable ? 'AVAILABLE' : 'FULL';
  if (room.status !== nextStatus) {
    await tx.room.update({
      where: { id: roomId },
      data: { status: nextStatus },
    });
  }
};

const allocateResidentToBed = async ({ residentId, bedId, userId, ipAddress }) => {
  return prisma.$transaction(async (tx) => {
    const resident = await tx.resident.findUnique({
      where: { id: residentId },
      include: { currentBed: true },
    });
    if (!resident || resident.isDeleted || resident.status !== 'ACTIVE') {
      const err = new Error('Active resident not found.');
      err.statusCode = 404;
      throw err;
    }
    if (resident.currentBed) {
      const err = new Error('Resident already has an assigned bed. Use transfer instead.');
      err.statusCode = 400;
      throw err;
    }

    const bed = await tx.bed.findUnique({
      where: { id: bedId },
      include: { room: true },
    });
    if (!bed || bed.room.isDeleted) {
      const err = new Error('Bed not found.');
      err.statusCode = 404;
      throw err;
    }
    if (bed.status !== 'AVAILABLE' || bed.currentResidentId) {
      const err = new Error('Selected bed is not available for allocation.');
      err.statusCode = 409;
      throw err;
    }

    await tx.bed.update({
      where: { id: bed.id },
      data: { status: 'OCCUPIED', currentResidentId: resident.id },
    });

    const allocation = await tx.roomAllocation.create({
      data: {
        residentId: resident.id,
        roomId: bed.roomId,
        bedId: bed.id,
        isActive: true,
      },
    });

    await syncRoomStatus(bed.roomId, tx);

    await logActivity(
      {
        userId,
        action: 'BED_ALLOCATED',
        entityType: 'RoomAllocation',
        entityId: allocation.id,
        description: `Allocated ${resident.fullName} to Bed ${bed.bedNumber} (Room ${bed.room.roomNumber})`,
        ipAddress,
      },
      tx
    );

    return allocation;
  });
};

const transferResidentBed = async ({ residentId, targetBedId, transferNote, userId, ipAddress }) => {
  return prisma.$transaction(async (tx) => {
    const resident = await tx.resident.findUnique({
      where: { id: residentId },
      include: { currentBed: { include: { room: true } } },
    });
    if (!resident || resident.isDeleted || resident.status !== 'ACTIVE') {
      const err = new Error('Active resident not found.');
      err.statusCode = 404;
      throw err;
    }

    const targetBed = await tx.bed.findUnique({
      where: { id: targetBedId },
      include: { room: true },
    });
    if (!targetBed || targetBed.room.isDeleted) {
      const err = new Error('Target bed not found.');
      err.statusCode = 404;
      throw err;
    }
    if (targetBed.status !== 'AVAILABLE' || targetBed.currentResidentId) {
      const err = new Error('Target bed is not available.');
      err.statusCode = 409;
      throw err;
    }

    const oldBed = resident.currentBed;
    if (oldBed) {
      await tx.bed.update({
        where: { id: oldBed.id },
        data: { status: 'AVAILABLE', currentResidentId: null },
      });
      await tx.roomAllocation.updateMany({
        where: { residentId: resident.id, bedId: oldBed.id, isActive: true },
        data: { isActive: false, releasedAt: new Date() },
      });
      await syncRoomStatus(oldBed.roomId, tx);
    }

    await tx.bed.update({
      where: { id: targetBed.id },
      data: { status: 'OCCUPIED', currentResidentId: resident.id },
    });

    const newAllocation = await tx.roomAllocation.create({
      data: {
        residentId: resident.id,
        roomId: targetBed.roomId,
        bedId: targetBed.id,
        isActive: true,
        transferNote: transferNote || null,
      },
    });

    await syncRoomStatus(targetBed.roomId, tx);

    await logActivity(
      {
        userId,
        action: 'BED_TRANSFERRED',
        entityType: 'RoomAllocation',
        entityId: newAllocation.id,
        description: `Transferred ${resident.fullName} from ${oldBed ? oldBed.bedNumber : 'Unassigned'} to Bed ${targetBed.bedNumber}`,
        ipAddress,
      },
      tx
    );

    return newAllocation;
  });
};

module.exports = {
  syncRoomStatus,
  allocateResidentToBed,
  transferResidentBed,
};
