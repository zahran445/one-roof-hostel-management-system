const { sendError } = require('../utils/apiResponse');

const errorHandler = (err, req, res, next) => {
  console.error('API Error:', err);

  if (err.code === 'LIMIT_FILE_SIZE') {
    return sendError(res, 'Uploaded file exceeds the maximum allowed size (5MB).', 400);
  }

  if (err.message && err.message.startsWith('Invalid file type')) {
    return sendError(res, err.message, 400);
  }

  // Prisma known request errors
  if (err.code === 'P2002') {
    const fields = err.meta?.target?.join(', ') || 'field';
    return sendError(res, `Duplicate value for unique ${fields}.`, 409);
  }
  if (err.code === 'P2025') {
    return sendError(res, 'Requested record not found.', 404);
  }
  if (err.code === 'P2003') {
    return sendError(res, 'Operation violates a related record constraint.', 400);
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode === 500 && process.env.NODE_ENV === 'production'
    ? 'An unexpected error occurred.'
    : err.message || 'Internal Server Error';

  return sendError(res, message, statusCode);
};

module.exports = { errorHandler };
