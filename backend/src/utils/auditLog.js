const prisma = require('../prisma/client');

const logActivity = async ({
  userId = null,
  action,
  entityType,
  entityId = null,
  description,
  metadata = null,
  ipAddress = null,
}, tx = prisma) => {
  try {
    await tx.activityLog.create({
      data: {
        userId,
        action,
        entityType,
        entityId: entityId ? String(entityId) : null,
        description,
        metadata: metadata || undefined,
        ipAddress,
      },
    });
  } catch (err) {
    console.error('ActivityLog error:', err.message);
  }
};

module.exports = { logActivity };
