import { Router } from 'express';
import { validate } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimiter';
import { setupSchema, loginSchema, refreshTokenSchema, changePasswordSchema } from '../schemas';
import * as authService from '../services/authService';

export const authRouter = Router();

authRouter.get('/setup-status', async (_req, res) => {
  const result = await authService.getSetupStatus();
  res.json({ ok: true, data: result });
});

authRouter.post('/setup', validate({ body: setupSchema }), async (req, res) => {
  const result = await authService.setupFounder(req.body);
  res.status(201).json({ ok: true, data: result });
});

authRouter.post('/login', authRateLimiter, validate({ body: loginSchema }), async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.loginUser(email, password);
  res.json({ ok: true, data: result });
});

authRouter.post(
  '/refresh',
  authRateLimiter,
  validate({ body: refreshTokenSchema }),
  async (req, res) => {
    const { refreshToken } = req.body;
    const result = await authService.refreshTokens(refreshToken);
    res.json({ ok: true, data: result });
  },
);

authRouter.post('/logout', async (req, res) => {
  const refreshToken = req.body?.refreshToken;
  await authService.logoutUser(refreshToken);
  res.json({ ok: true, data: { message: 'Logged out successfully' } });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  res.json({ ok: true, data: req.user });
});

authRouter.post(
  '/change-password',
  requireAuth,
  validate({ body: changePasswordSchema }),
  async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    await authService.changePassword(req.user!.id, currentPassword, newPassword);
    res.json({ ok: true, data: { message: 'Password changed successfully' } });
  },
);
