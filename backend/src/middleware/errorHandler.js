export class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || (err.name === 'ValidationError' ? 400 : 500);
  let message = err.message || 'Internal server error';

  if (err.code === 11000) {
    statusCode = 409;
    message = 'A record with that unique value already exists.';
  }

  // File upload errors are the client's problem, not a server fault.
  if (err.name === 'MulterError') {
    statusCode = 400;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Image is too large. Maximum size is 5 MB.'
        : `Upload failed: ${err.message}`;
  }

  // Mongoose rejects an id that is not a valid ObjectId with a CastError.
  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid id format.';
  }

  if (statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({ error: message });
}
