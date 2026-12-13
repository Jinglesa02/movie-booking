import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

const extractBearerToken = (req) => {
  const authHeader = req.headers?.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7).trim() || null;
};

const decodeUser = (token) => {
  const payload = jwt.verify(token, env.jwtSecret);
  return {
    id: payload.sub,
    role: payload.role,
    email: payload.email,
    name: payload.name,
    phone: payload.phone,
  };
};

/**
 * Attach req.user if a valid Bearer JWT is provided; allow anonymous access if omitted.
 */
export const optionalAuth = (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return next();
  }
  try {
    req.user = decodeUser(token);
    return next();
  } catch {
    return next(new AppError(401, 'Invalid or expired authentication token', 'INVALID_TOKEN'));
  }
};

/**
 * Require a valid JWT Bearer token.
 */
export const requireAuth = (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
  }
  try {
    req.user = decodeUser(token);
    return next();
  } catch {
    return next(new AppError(401, 'Invalid or expired authentication token', 'INVALID_TOKEN'));
  }
};

/**
 * Require an authenticated user with role === 'admin'.
 */
export const requireAdmin = (req, _res, next) => {
  if (!req.user) {
    return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
  }
  if (req.user.role !== 'admin') {
    return next(new AppError(403, 'Admin privileges required', 'FORBIDDEN'));
  }
  return next();
};
