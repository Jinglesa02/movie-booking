/**
 * Express middleware factory that validates req.params, req.query, and req.body using Zod schemas.
 */
export const validate = (schemas = {}) => (req, _res, next) => {
  try {
    if (schemas.params) {
      req.params = schemas.params.parse(req.params);
    }
    if (schemas.query) {
      req.query = schemas.query.parse(req.query);
    }
    if (schemas.body) {
      req.body = schemas.body.parse(req.body);
    }
    next();
  } catch (error) {
    next(error);
  }
};
