const prisma = require('../prisma/client');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { getPagination, getPaginationMeta } = require('../utils/pagination');
const { logActivity } = require('../utils/auditLog');

const listEnquiries = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { search, status, followUpOnly } = req.query;

    const where = {};
    if (status) where.status = status;
    if (followUpOnly === 'true') {
      where.followUpDate = { not: null };
      where.status = { notIn: ['CONVERTED', 'REJECTED'] };
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [total, enquiries] = await Promise.all([
      prisma.enquiry.count({ where }),
      prisma.enquiry.findMany({
        where,
        skip,
        take: limit,
        orderBy: { enquiryDate: 'desc' },
        include: {
          convertedResident: { select: { id: true, residentCode: true, fullName: true } },
        },
      }),
    ]);

    return sendSuccess(res, enquiries, 'Enquiries fetched', 200, getPaginationMeta(total, page, limit));
  } catch (err) {
    next(err);
  }
};

const createEnquiry = async (req, res, next) => {
  try {
    const {
      name,
      phone,
      email,
      interestedRoomType,
      expectedJoiningDate,
      enquiryDate,
      source,
      notes,
      followUpDate,
      status,
    } = req.body;

    const enquiry = await prisma.enquiry.create({
      data: {
        name,
        phone,
        email: email || null,
        interestedRoomType,
        expectedJoiningDate: expectedJoiningDate ? new Date(expectedJoiningDate) : null,
        enquiryDate: enquiryDate ? new Date(enquiryDate) : new Date(),
        source: source || 'Walk-in',
        notes: notes || null,
        followUpDate: followUpDate ? new Date(followUpDate) : null,
        status: status || 'NEW',
      },
    });

    await logActivity({
      userId: req.user.id,
      action: 'ENQUIRY_CREATED',
      entityType: 'Enquiry',
      entityId: enquiry.id,
      description: `Added enquiry from ${name} (${phone})`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, enquiry, 'Enquiry added successfully', 201);
  } catch (err) {
    next(err);
  }
};

const updateEnquiry = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await prisma.enquiry.findUnique({ where: { id } });
    if (!existing) return sendError(res, 'Enquiry not found.', 404);

    const {
      name,
      phone,
      email,
      interestedRoomType,
      expectedJoiningDate,
      source,
      notes,
      followUpDate,
      status,
    } = req.body;

    const updated = await prisma.enquiry.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(phone !== undefined && { phone }),
        ...(email !== undefined && { email: email || null }),
        ...(interestedRoomType !== undefined && { interestedRoomType }),
        ...(expectedJoiningDate !== undefined && {
          expectedJoiningDate: expectedJoiningDate ? new Date(expectedJoiningDate) : null,
        }),
        ...(source !== undefined && { source }),
        ...(notes !== undefined && { notes }),
        ...(followUpDate !== undefined && {
          followUpDate: followUpDate ? new Date(followUpDate) : null,
        }),
        ...(status !== undefined && { status }),
      },
    });

    return sendSuccess(res, updated, 'Enquiry updated successfully');
  } catch (err) {
    next(err);
  }
};

const deleteEnquiry = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    await prisma.enquiry.delete({ where: { id } });
    return sendSuccess(res, null, 'Enquiry deleted');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listEnquiries,
  createEnquiry,
  updateEnquiry,
  deleteEnquiry,
};
