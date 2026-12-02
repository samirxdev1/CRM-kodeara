import rateLimit from 'express-rate-limit';
import { AppError } from '../errors';

// Strict limiter for authentication endpoints (login, refresh)
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 attempts per window
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(AppError.rateLimited('Too many login/refresh attempts, please try again in 15 minutes'));
  },
});

// Strict limiter for public lead capture
export const publicLeadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // 30 submissions per window
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(AppError.rateLimited('Too many lead submissions, please try again in 15 minutes'));
  },
});

// Standard API rate limiter
export const standardRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(AppError.rateLimited('Rate limit exceeded, please slow down'));
  },
});
