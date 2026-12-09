const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../prisma/client');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { logActivity } = require('../utils/auditLog');

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });

    if (!user || !user.isActive) {
      return sendError(res, 'Invalid email or password.', 401);
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return sendError(res, 'Invalid email or password.', 401);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = jwt.sign(
      { userId: user.id, role: user.role.name },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    await logActivity({
      userId: user.id,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      description: `${user.fullName} (${user.role.name}) logged in`,
      ipAddress: req.ip,
    });

    return sendSuccess(
      res,
      {
        token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          role: user.role.name,
        },
      },
      'Login successful'
    );
  } catch (err) {
    next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        role: { select: { name: true, description: true } },
      },
    });
    return sendSuccess(res, { ...user, role: user.role.name }, 'Profile fetched');
  } catch (err) {
    next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return sendError(res, 'Current password is incorrect.', 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    await logActivity({
      userId: user.id,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user.id,
      description: `${user.fullName} changed their password`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, null, 'Password updated successfully');
  } catch (err) {
    next(err);
  }
};

const listUsers = async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        role: { select: { name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    const formatted = users.map((u) => ({ ...u, role: u.role.name }));
    return sendSuccess(res, formatted, 'Users fetched');
  } catch (err) {
    next(err);
  }
};

const createUser = async (req, res, next) => {
  try {
    const { fullName, email, phone, password, role } = req.body;
    const roleRecord = await prisma.role.findUnique({ where: { name: role } });
    if (!roleRecord) {
      return sendError(res, 'Invalid role specified.', 400);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await prisma.user.create({
      data: {
        fullName,
        email,
        phone: phone || null,
        passwordHash,
        roleId: roleRecord.id,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        isActive: true,
        role: { select: { name: true } },
      },
    });

    await logActivity({
      userId: req.user.id,
      action: 'ADMIN_USER_CREATED',
      entityType: 'User',
      entityId: created.id,
      description: `Created ${role} account for ${fullName} (${email})`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, { ...created, role: created.role.name }, 'Admin user created', 201);
  } catch (err) {
    next(err);
  }
};

const toggleUserStatus = async (req, res, next) => {
  try {
    const targetId = parseInt(req.params.id, 10);
    if (targetId === req.user.id) {
      return sendError(res, 'You cannot deactivate your own account.', 400);
    }
    const existing = await prisma.user.findUnique({ where: { id: targetId } });
    if (!existing) {
      return sendError(res, 'User not found.', 404);
    }
    const updated = await prisma.user.update({
      where: { id: targetId },
      data: { isActive: !existing.isActive },
      select: { id: true, fullName: true, email: true, isActive: true },
    });
    return sendSuccess(res, updated, 'User status updated');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  login,
  getMe,
  changePassword,
  listUsers,
  createUser,
  toggleUserStatus,
};
