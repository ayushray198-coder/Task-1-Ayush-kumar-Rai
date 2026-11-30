const ApiError = require('../utils/ApiError');

function validate(schema, target = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[target]);

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new ApiError(400, 'Validation failed', errors));
    }

    req.validated = { ...req.validated, [target]: result.data };
    return next();
  };
}

module.exports = validate;
