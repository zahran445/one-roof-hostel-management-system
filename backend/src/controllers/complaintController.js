const prisma = require('../prisma/client');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { getPagination, getPaginationMeta } = require('../utils/pagination');
const { generateComplaintCode } = require('../utils/idGenerator');
const { logActivity } = require('../utils/auditLog');

const listComplaints = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { status, priority, category, search } = req.query;

    const where = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (category) where.category = category;
    if (search) {
      where.OR = [
        { complaintCode: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { resident: { fullName: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [total, complaints] = await Promise.all([
      prisma.complaint.count({ where }),
      prisma.complaint.findMany({
        where,
        skip,
        take: limit,
        orderBy: { complaintDate: 'desc' },
        include: {
          resident: { select: { id: true, residentCode: true, fullName: true, phone: true } },
          room: { select: { id: true, roomNumber: true } },
          attachments: true,
        },
      }),
    ]);

    return sendSuccess(res, complaints, 'Complaints fetched', 200, getPaginationMeta(total, page, limit));
  } catch (err) {
    next(err);
  }
};

const createComplaint = async (req, res, next) => {
  try {
    const { residentId, roomId, category, description, priority } = req.body;
    const photoFile = req.file;

    const complaint = await prisma.$transaction(async (tx) => {
      const count = await tx.complaint.count();
      const created = await tx.complaint.create({
        data: {
          complaintCode: generateComplaintCode(count + 1),
          residentId: residentId ? parseInt(residentId, 10) : null,
          roomId: roomId ? parseInt(roomId, 10) : null,
          category,
          description,
          priority: priority || 'MEDIUM',
          status: 'NEW',
        },
      });

      if (photoFile) {
        await tx.complaintAttachment.create({
          data: {
            complaintId: created.id,
            fileName: photoFile.filename,
            originalName: photoFile.originalname,
            mimeType: photoFile.mimetype,
            filePath: `/uploads/complaints/${photoFile.filename}`,
          },
        });
      }

      await logActivity(
        {
          userId: req.user.id,
          action: 'COMPLAINT_CREATED',
          entityType: 'Complaint',
          entityId: created.id,
          description: `Registered complaint ${created.complaintCode} (${category})`,
          ipAddress: req.ip,
        },
        tx
      );

      return tx.complaint.findUnique({
        where: { id: created.id },
        include: {
          resident: { select: { id: true, fullName: true } },
          room: { select: { id: true, roomNumber: true } },
          attachments: true,
        },
      });
    });

    return sendSuccess(res, complaint, 'Complaint registered successfully', 201);
  } catch (err) {
    next(err);
  }
};

const updateComplaint = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await prisma.complaint.findUnique({ where: { id } });
    if (!existing) return sendError(res, 'Complaint not found.', 404);

    const { status, priority, resolutionDetails } = req.body;
    const isResolving = status === 'RESOLVED' || status === 'CLOSED';

    const updated = await prisma.complaint.update({
      where: { id },
      data: {
        ...(status !== undefined && { status }),
        ...(priority !== undefined && { priority }),
        ...(resolutionDetails !== undefined && { resolutionDetails }),
        ...(isResolving && !existing.resolvedDate && { resolvedDate: new Date() }),
      },
      include: {
        resident: { select: { id: true, fullName: true } },
        room: { select: { id: true, roomNumber: true } },
        attachments: true,
      },
    });

    await logActivity({
      userId: req.user.id,
      action: 'COMPLAINT_UPDATED',
      entityType: 'Complaint',
      entityId: id,
      description: `Updated complaint ${updated.complaintCode} status to ${updated.status}`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, updated, 'Complaint updated successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listComplaints,
  createComplaint,
  updateComplaint,
};
