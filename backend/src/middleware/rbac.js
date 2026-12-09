const { sendError } = require('../utils/apiResponse');

const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return sendError(res, 'Authentication required.', 401);
  }
  if (!allowedRoles.includes(req.user.role)) {
    return sendError(res, 'You do not have permission to perform this action.', 403);
  }
  next();
};

module.exports = { authorize };
