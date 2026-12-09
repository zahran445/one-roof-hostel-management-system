const path = require('path');
const fs = require('fs');
const prisma = require('../prisma/client');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { getPagination, getPaginationMeta } = require('../utils/pagination');
const {
  generateResidentCode,
  generateRefundCode,
  generatePaymentCode,
  generateInvoiceNumber,
} = require('../utils/idGenerator');
const { logActivity } = require('../utils/auditLog');
const { syncRoomStatus } = require('../services/roomService');

const listResidents = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { search, status, roomId } = req.query;

    const where = { isDeleted: false };
    if (status) {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { residentCode: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (roomId) {
      where.currentBed = { roomId: parseInt(roomId, 10) };
    }

    const [total, residents] = await Promise.all([
      prisma.resident.count({ where }),
      prisma.resident.findMany({
        where,
        skip,
        take: limit,
        orderBy: { fullName: 'asc' },
        include: {
          currentBed: {
            include: {
              room: { select: { id: true, roomNumber: true, floor: true, roomType: true } },
            },
          },
          rentInvoices: {
            where: { status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] } },
            select: { totalAmount: true, paidAmount: true },
          },
        },
      }),
    ]);

    const formatted = residents.map((r) => {
      const outstandingRent = r.rentInvoices.reduce(
        (sum, inv) => sum + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
        0
      );
      return {
        ...r,
        outstandingRent,
      };
    });

    return sendSuccess(res, formatted, 'Residents fetched', 200, getPaginationMeta(total, page, limit));
  } catch (err) {
    next(err);
  }
};

const getResidentById = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const resident = await prisma.resident.findFirst({
      where: { id, isDeleted: false },
      include: {
        documents: true,
        currentBed: {
          include: { room: true },
        },
        allocations: {
          orderBy: { allocatedAt: 'desc' },
          include: {
            room: { select: { roomNumber: true, floor: true } },
            bed: { select: { bedNumber: true } },
          },
        },
        rentInvoices: {
          orderBy: [{ billingYear: 'desc' }, { billingMonth: 'desc' }],
        },
        payments: {
          orderBy: { paymentDate: 'desc' },
          include: {
            recordedBy: { select: { fullName: true } },
          },
        },
        deposits: {
          orderBy: { receivedDate: 'desc' },
        },
        refunds: {
          orderBy: { refundDate: 'desc' },
        },
        complaints: {
          orderBy: { complaintDate: 'desc' },
          include: { room: { select: { roomNumber: true } } },
        },
        rentRevisions: {
          orderBy: { effectiveDate: 'desc' },
          include: { changedBy: { select: { fullName: true } } },
        },
      },
    });

    if (!resident) return sendError(res, 'Resident not found.', 404);

    const outstandingRent = resident.rentInvoices
      .filter((inv) => ['PENDING', 'PARTIAL', 'OVERDUE'].includes(inv.status))
      .reduce((sum, inv) => sum + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)), 0);

    return sendSuccess(res, { ...resident, outstandingRent }, 'Resident profile fetched');
  } catch (err) {
    next(err);
  }
};

const createResident = async (req, res, next) => {
  try {
    const {
      fullName,
      phone,
      email,
      dateOfBirth,
      permanentAddress,
      emergencyContact,
      parentName,
      parentPhone,
      idProofType,
      idProofNumber,
      joiningDate,
      expectedCheckoutAt,
      monthlyRent,
      securityDeposit,
      advancePayment,
      paidFirstMonthRent = 'true',
      paymentMethod = 'CASH',
      bedId,
      notes,
      enquiryId,
    } = req.body;

    const photoFile = req.files?.profilePhoto?.[0];
    const idDocFile = req.files?.idDocument?.[0];
    const idFrontFile = req.files?.idFrontPhoto?.[0];
    const idBackFile = req.files?.idBackPhoto?.[0];

    const createdResident = await prisma.$transaction(async (tx) => {
      const count = await tx.resident.count();
      const residentCode = generateResidentCode(count + 1);

      const resident = await tx.resident.create({
        data: {
          residentCode,
          fullName,
          profilePhotoUrl: photoFile ? `/uploads/profiles/${photoFile.filename}` : null,
          phone,
          email: email || null,
          dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
          permanentAddress,
          emergencyContact,
          parentName,
          parentPhone,
          idProofType: idProofType || 'AADHAAR',
          idProofNumber: idProofNumber || null,
          joiningDate: new Date(joiningDate),
          expectedCheckoutAt: expectedCheckoutAt ? new Date(expectedCheckoutAt) : null,
          monthlyRent: parseFloat(monthlyRent),
          securityDeposit: securityDeposit ? parseFloat(securityDeposit) : 0,
          advancePayment: advancePayment ? parseFloat(advancePayment) : 0,
          notes: notes || null,
          status: 'ACTIVE',
        },
      });

      const docsToSave = [
        { file: idDocFile, type: 'ID_PROOF' },
        { file: idFrontFile, type: 'ID_PROOF_FRONT' },
        { file: idBackFile, type: 'ID_PROOF_BACK' },
      ];
      for (const item of docsToSave) {
        if (item.file) {
          await tx.residentDocument.create({
            data: {
              residentId: resident.id,
              documentType: item.type,
              fileName: item.file.filename,
              originalName: item.file.originalname,
              mimeType: item.file.mimetype,
              fileSize: item.file.size,
              filePath: item.file.path,
            },
          });
        }
      }

      // Optional immediate bed allocation
      if (bedId) {
        const parsedBedId = parseInt(bedId, 10);
        const bed = await tx.bed.findUnique({ where: { id: parsedBedId } });
        if (!bed || bed.status !== 'AVAILABLE' || bed.currentResidentId) {
          const err = new Error('Selected bed is not available.');
          err.statusCode = 409;
          throw err;
        }
        await tx.bed.update({
          where: { id: parsedBedId },
          data: { status: 'OCCUPIED', currentResidentId: resident.id },
        });
        await tx.roomAllocation.create({
          data: {
            residentId: resident.id,
            roomId: bed.roomId,
            bedId: parsedBedId,
            allocatedAt: new Date(joiningDate),
            isActive: true,
          },
        });
        await syncRoomStatus(bed.roomId, tx);
      }

      // Record security deposit if > 0
      const depAmt = securityDeposit ? parseFloat(securityDeposit) : 0;
      if (depAmt > 0) {
        await tx.deposit.create({
          data: {
            residentId: resident.id,
            amount: depAmt,
            status: 'HELD',
            receivedDate: new Date(joiningDate),
            notes: 'Security deposit collected at admission',
          },
        });
        const payCount = await tx.payment.count();
        await tx.payment.create({
          data: {
            paymentCode: generatePaymentCode(payCount + 1),
            residentId: resident.id,
            amount: depAmt,
            paymentDate: new Date(joiningDate),
            paymentMethod: 'CASH',
            category: 'SECURITY_DEPOSIT',
            notes: 'Security deposit on admission',
            recordedById: req.user.id,
          },
        });
      }

      // Joining month rent invoice & payment (default: full 1 month rent paid on admission)
      const joinDateObj = new Date(joiningDate);
      const billMonth = joinDateObj.getMonth() + 1;
      const billYear = joinDateObj.getFullYear();
      const rentAmt = parseFloat(monthlyRent);
      const isFullPaid = paidFirstMonthRent === true || paidFirstMonthRent === 'true';
      const advAmt = advancePayment ? Math.max(0, parseFloat(advancePayment)) : 0;
      const paidNow = isFullPaid ? rentAmt : Math.min(rentAmt, advAmt);

      if (rentAmt > 0) {
        const invCount = await tx.rentInvoice.count({
          where: { billingYear: billYear, billingMonth: billMonth },
        });
        const firstInvoice = await tx.rentInvoice.create({
          data: {
            invoiceNumber: generateInvoiceNumber(billYear, billMonth, invCount + 1),
            residentId: resident.id,
            billingMonth: billMonth,
            billingYear: billYear,
            baseAmount: rentAmt,
            totalAmount: rentAmt,
            paidAmount: paidNow,
            dueDate: new Date(billYear, billMonth - 1, 5),
            status: paidNow >= rentAmt ? 'PAID' : paidNow > 0 ? 'PARTIAL' : 'PENDING',
            notes: 'Admission month rent invoice',
          },
        });

        if (paidNow > 0) {
          const payCount = await tx.payment.count();
          await tx.payment.create({
            data: {
              paymentCode: generatePaymentCode(payCount + 1),
              residentId: resident.id,
              invoiceId: firstInvoice.id,
              amount: paidNow,
              paymentDate: joinDateObj,
              paymentMethod: paymentMethod || 'CASH',
              category: 'MONTHLY_RENT',
              notes: isFullPaid
                ? 'First month rent collected on admission'
                : 'Partial/advance rent collected on admission',
              recordedById: req.user.id,
            },
          });
        }
      }

      // If converted from enquiry, link enquiry
      if (enquiryId) {
        await tx.enquiry.update({
          where: { id: parseInt(enquiryId, 10) },
          data: { status: 'CONVERTED', convertedResidentId: resident.id },
        });
      }

      await logActivity(
        {
          userId: req.user.id,
          action: 'RESIDENT_CREATED',
          entityType: 'Resident',
          entityId: resident.id,
          description: `Admitted resident ${resident.fullName} (${resident.residentCode})`,
          ipAddress: req.ip,
        },
        tx
      );

      return resident;
    });

    return sendSuccess(res, createdResident, 'Resident admitted successfully', 201);
  } catch (err) {
    next(err);
  }
};

const updateResident = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await prisma.resident.findFirst({ where: { id, isDeleted: false } });
    if (!existing) return sendError(res, 'Resident not found.', 404);

    const {
      fullName,
      phone,
      email,
      dateOfBirth,
      permanentAddress,
      emergencyContact,
      parentName,
      parentPhone,
      idProofType,
      idProofNumber,
      expectedCheckoutAt,
      monthlyRent,
      notes,
    } = req.body;

    const photoFile = req.files?.profilePhoto?.[0];
    const idDocFile = req.files?.idDocument?.[0];
    const idFrontFile = req.files?.idFrontPhoto?.[0];
    const idBackFile = req.files?.idBackPhoto?.[0];

    const updated = await prisma.$transaction(async (tx) => {
      const resRecord = await tx.resident.update({
        where: { id },
        data: {
          ...(fullName !== undefined && { fullName }),
          ...(phone !== undefined && { phone }),
          ...(email !== undefined && { email: email || null }),
          ...(dateOfBirth !== undefined && { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null }),
          ...(permanentAddress !== undefined && { permanentAddress }),
          ...(emergencyContact !== undefined && { emergencyContact }),
          ...(parentName !== undefined && { parentName }),
          ...(parentPhone !== undefined && { parentPhone }),
          ...(idProofType !== undefined && { idProofType }),
          ...(idProofNumber !== undefined && { idProofNumber: idProofNumber || null }),
          ...(expectedCheckoutAt !== undefined && {
            expectedCheckoutAt: expectedCheckoutAt ? new Date(expectedCheckoutAt) : null,
          }),
          ...(monthlyRent !== undefined && { monthlyRent: parseFloat(monthlyRent) }),
          ...(notes !== undefined && { notes }),
          ...(photoFile && { profilePhotoUrl: `/uploads/profiles/${photoFile.filename}` }),
        },
      });

      const docsToSave = [
        { file: idDocFile, type: 'ID_PROOF' },
        { file: idFrontFile, type: 'ID_PROOF_FRONT' },
        { file: idBackFile, type: 'ID_PROOF_BACK' },
      ];
      for (const item of docsToSave) {
        if (item.file) {
          await tx.residentDocument.create({
            data: {
              residentId: id,
              documentType: item.type,
              fileName: item.file.filename,
              originalName: item.file.originalname,
              mimeType: item.file.mimetype,
              fileSize: item.file.size,
              filePath: item.file.path,
            },
          });
        }
      }

      await logActivity(
        {
          userId: req.user.id,
          action: 'RESIDENT_UPDATED',
          entityType: 'Resident',
          entityId: id,
          description: `Updated resident profile for ${resRecord.fullName}`,
          ipAddress: req.ip,
        },
        tx
      );

      return resRecord;
    });

    return sendSuccess(res, updated, 'Resident updated successfully');
  } catch (err) {
    next(err);
  }
};

const checkoutResident = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const {
      checkoutDate,
      depositDeduction = 0,
      deductionReason,
      refundMethod = 'BANK_TRANSFER',
      transactionReference,
      notes,
    } = req.body;

    const result = await prisma.$transaction(async (tx) => {
      const resident = await tx.resident.findFirst({
        where: { id, isDeleted: false },
        include: {
          currentBed: true,
          rentInvoices: {
            where: { status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] } },
          },
          deposits: {
            where: { status: 'HELD' },
          },
        },
      });

      if (!resident) {
        const err = new Error('Resident not found.');
        err.statusCode = 404;
        throw err;
      }
      if (resident.status === 'CHECKED_OUT') {
        const err = new Error('Resident is already checked out.');
        err.statusCode = 400;
        throw err;
      }

      const outstandingRent = resident.rentInvoices.reduce(
        (sum, inv) => sum + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
        0
      );

      const heldDeposit = resident.deposits.reduce((sum, d) => sum + Number(d.amount), 0);
      const deduction = Math.min(heldDeposit, Math.max(0, parseFloat(depositDeduction) || 0));
      const refundAmount = Math.max(0, heldDeposit - deduction);

      // Update resident status
      const updatedResident = await tx.resident.update({
        where: { id },
        data: {
          status: 'CHECKED_OUT',
          checkoutDate: new Date(checkoutDate),
        },
      });

      // Release current bed
      if (resident.currentBed) {
        const oldBed = resident.currentBed;
        await tx.bed.update({
          where: { id: oldBed.id },
          data: { status: 'AVAILABLE', currentResidentId: null },
        });
        await tx.roomAllocation.updateMany({
          where: { residentId: id, bedId: oldBed.id, isActive: true },
          data: { isActive: false, releasedAt: new Date(checkoutDate) },
        });
        await syncRoomStatus(oldBed.roomId, tx);
      }

      // Settle deposits & create refund record if applicable
      for (const dep of resident.deposits) {
        const depAmt = Number(dep.amount);
        const depDed = Math.min(depAmt, deduction);
        const depRef = Math.max(0, depAmt - depDed);
        const depStatus =
          depRef === 0 ? 'FORFEITED' : depDed > 0 ? 'PARTIALLY_REFUNDED' : 'REFUNDED';

        await tx.deposit.update({
          where: { id: dep.id },
          data: {
            deductedAmount: depDed,
            refundedAmount: depRef,
            deductionReason: deductionReason || null,
            status: depStatus,
            settledDate: new Date(checkoutDate),
            notes: notes || dep.notes,
          },
        });

        if (depRef > 0) {
          const refCount = await tx.refund.count();
          await tx.refund.create({
            data: {
              refundCode: generateRefundCode(refCount + 1),
              residentId: id,
              depositId: dep.id,
              amount: depRef,
              refundDate: new Date(checkoutDate),
              paymentMethod: refundMethod,
              transactionReference: transactionReference || null,
              reason: 'Security deposit refund on checkout',
            },
          });

          const payCount = await tx.payment.count();
          await tx.payment.create({
            data: {
              paymentCode: generatePaymentCode(payCount + 1),
              residentId: id,
              amount: depRef,
              paymentDate: new Date(checkoutDate),
              paymentMethod: refundMethod,
              category: 'REFUND',
              transactionReference: transactionReference || null,
              notes: `Deposit refund on checkout${deductionReason ? ` (Deduction: ${deductionReason})` : ''}`,
              recordedById: req.user.id,
            },
          });
        }
      }

      await logActivity(
        {
          userId: req.user.id,
          action: 'RESIDENT_CHECKOUT',
          entityType: 'Resident',
          entityId: id,
          description: `Checked out ${resident.fullName}. Outstanding rent: ₹${outstandingRent}, Deposit refunded: ₹${refundAmount}`,
          ipAddress: req.ip,
        },
        tx
      );

      return {
        resident: updatedResident,
        settlement: {
          outstandingRent,
          heldDeposit,
          deduction,
          refundAmount,
        },
      };
    });

    return sendSuccess(res, result, 'Resident checked out successfully');
  } catch (err) {
    next(err);
  }
};

const archiveResident = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const resident = await prisma.resident.findFirst({
      where: { id, isDeleted: false },
      include: { currentBed: true },
    });
    if (!resident) return sendError(res, 'Resident not found.', 404);

    if (resident.currentBed) {
      return sendError(
        res,
        'Cannot archive a resident who is currently occupying a bed. Please complete checkout first.',
        400
      );
    }

    await prisma.resident.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), status: 'ARCHIVED' },
    });

    await logActivity({
      userId: req.user.id,
      action: 'RESIDENT_ARCHIVED',
      entityType: 'Resident',
      entityId: id,
      description: `Archived resident ${resident.fullName} (${resident.residentCode})`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, null, 'Resident archived successfully (historical records preserved)');
  } catch (err) {
    next(err);
  }
};

const downloadResidentDocument = async (req, res, next) => {
  try {
    const residentId = parseInt(req.params.id, 10);
    const docId = parseInt(req.params.docId, 10);

    const doc = await prisma.residentDocument.findFirst({
      where: { id: docId, residentId },
    });
    if (!doc) return sendError(res, 'Document not found.', 404);

    const resolved = path.resolve(doc.filePath);
    if (!fs.existsSync(resolved)) {
      return sendError(res, 'File not found on server.', 404);
    }

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${doc.originalName}"`);
    return res.sendFile(resolved);
  } catch (err) {
    next(err);
  }
};

const applyRentChangeForResident = async (tx, { resident, newRent, effectiveDate, reason, updateUnpaidInvoices, userId }) => {
  const previousRent = Number(resident.monthlyRent);
  const parsedNewRent = parseFloat(newRent);
  const effDate = new Date(effectiveDate);
  const effYear = effDate.getFullYear();
  const effMonth = effDate.getMonth() + 1;

  await tx.resident.update({
    where: { id: resident.id },
    data: { monthlyRent: parsedNewRent },
  });

  await tx.rentRevision.create({
    data: {
      residentId: resident.id,
      previousRent,
      newRent: parsedNewRent,
      effectiveDate: effDate,
      reason: reason || null,
      changedById: userId,
    },
  });

  let updatedInvoicesCount = 0;
  if (updateUnpaidInvoices) {
    const unpaidInvoices = await tx.rentInvoice.findMany({
      where: {
        residentId: resident.id,
        status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] },
        OR: [
          { billingYear: { gt: effYear } },
          { billingYear: effYear, billingMonth: { gte: effMonth } },
        ],
      },
    });

    for (const inv of unpaidInvoices) {
      const nextTotal = Math.max(0, parsedNewRent + Number(inv.lateFee) - Number(inv.discount));
      const paid = Number(inv.paidAmount);
      const nextStatus = paid >= nextTotal ? 'PAID' : paid > 0 ? 'PARTIAL' : inv.status;
      await tx.rentInvoice.update({
        where: { id: inv.id },
        data: {
          baseAmount: parsedNewRent,
          totalAmount: nextTotal,
          status: nextStatus,
        },
      });
      updatedInvoicesCount++;
    }
  }

  return { previousRent, newRent: parsedNewRent, updatedInvoicesCount };
};

const changeResidentRent = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { newRent, effectiveDate, reason, updateUnpaidInvoices = true } = req.body;

    if (newRent === undefined || parseFloat(newRent) < 0) {
      return sendError(res, 'Valid new rent amount (>= 0) is required.', 400);
    }
    if (!effectiveDate) {
      return sendError(res, 'Effective date is required.', 400);
    }

    const result = await prisma.$transaction(async (tx) => {
      const resident = await tx.resident.findFirst({
        where: { id, isDeleted: false },
      });
      if (!resident) {
        const err = new Error('Resident not found.');
        err.statusCode = 404;
        throw err;
      }

      const outcome = await applyRentChangeForResident(tx, {
        resident,
        newRent,
        effectiveDate,
        reason,
        updateUnpaidInvoices,
        userId: req.user.id,
      });

      await logActivity(
        {
          userId: req.user.id,
          action: 'RENT_CHANGED',
          entityType: 'Resident',
          entityId: id,
          description: `Changed rent for ${resident.fullName} from ₹${outcome.previousRent} to ₹${outcome.newRent} effective ${effectiveDate}`,
          ipAddress: req.ip,
        },
        tx
      );

      return outcome;
    });

    return sendSuccess(res, result, 'Resident rent updated successfully');
  } catch (err) {
    next(err);
  }
};

const bulkChangeRent = async (req, res, next) => {
  try {
    const { newRent, effectiveDate, reason, updateUnpaidInvoices = true, residentIds } = req.body;

    if (newRent === undefined || parseFloat(newRent) < 0) {
      return sendError(res, 'Valid new rent amount (>= 0) is required.', 400);
    }
    if (!effectiveDate) {
      return sendError(res, 'Effective date is required.', 400);
    }

    const result = await prisma.$transaction(async (tx) => {
      const where = { status: 'ACTIVE', isDeleted: false };
      if (Array.isArray(residentIds) && residentIds.length > 0) {
        where.id = { in: residentIds.map((r) => parseInt(r, 10)) };
      }

      const targets = await tx.resident.findMany({ where });
      let updatedResidents = 0;
      let updatedInvoices = 0;

      for (const resident of targets) {
        const outcome = await applyRentChangeForResident(tx, {
          resident,
          newRent,
          effectiveDate,
          reason,
          updateUnpaidInvoices,
          userId: req.user.id,
        });
        updatedResidents++;
        updatedInvoices += outcome.updatedInvoicesCount;
      }

      await logActivity(
        {
          userId: req.user.id,
          action: 'BULK_RENT_CHANGED',
          entityType: 'Resident',
          description: `Bulk updated monthly rent to ₹${parseFloat(newRent)} for ${updatedResidents} active resident(s) effective ${effectiveDate}`,
          ipAddress: req.ip,
        },
        tx
      );

      return { updatedResidents, updatedInvoices };
    });

    return sendSuccess(
      res,
      result,
      `Updated rent for ${result.updatedResidents} resident(s) and ${result.updatedInvoices} invoice(s)`
    );
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listResidents,
  getResidentById,
  createResident,
  updateResident,
  checkoutResident,
  archiveResident,
  downloadResidentDocument,
  changeResidentRent,
  bulkChangeRent,
};
