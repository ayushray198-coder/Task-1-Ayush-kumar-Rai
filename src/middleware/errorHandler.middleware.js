function errorHandler(error, _req, res, _next) {
  const parserStatus = error.type === 'entity.parse.failed' ? 400
    : error.type === 'entity.too.large' ? 413
      : undefined;
  const statusCode = Number.isInteger(error.statusCode)
    ? error.statusCode
    : Number.isInteger(parserStatus) ? parserStatus : 500;
  const message = statusCode === 500 ? 'Internal server error'
    : statusCode === 400 && parserStatus ? 'Invalid JSON body'
      : statusCode === 413 ? 'Request body is too large' : error.message;
  const body = { success: false, message };

  if (statusCode !== 500 && error.errors) body.errors = error.errors;
  if (statusCode === 500) {
    console.error('Unhandled API error:', { name: error.name, code: error.code });
  }

  res.status(statusCode).json(body);
}

module.exports = errorHandler;
