import { Router } from 'express';
import { requireApiKey } from '../middleware/apiKeyAuth';
import { publicLeadRateLimiter } from '../middleware/rateLimiter';
import { validate } from '../middleware/validate';
import { publicLeadSchema } from '../schemas';
import * as leadService from '../services/leadService';

export const publicLeadsRouter = Router();

publicLeadsRouter.post(
  '/leads',
  publicLeadRateLimiter,
  requireApiKey,
  validate({ body: publicLeadSchema }),
  async (req, res) => {
    const lead = await leadService.createPublicLead(req.body);
    res.status(201).json({
      ok: true,
      data: {
        id: lead.id,
        message: 'Lead received successfully. We will be in touch shortly.',
      },
    });
  },
);
