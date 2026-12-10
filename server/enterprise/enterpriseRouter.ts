import express from 'express';
import { createAuthMiddlewares } from './authGuard.ts';
import { getAllowedAdminEmails } from './commercialRepository.ts';
import { createSocialEloRouter } from './socialEloRouter.ts';
import { createAuthRoutes } from './routes/authRoutes.ts';
import { createCommercialRoutes } from './routes/commercialRoutes.ts';
import { createPaymentRoutes } from './routes/paymentRoutes.ts';
import { createAdminRoutes } from './routes/adminRoutes.ts';
import { createRoomRoutes } from './routes/roomRoutes.ts';

export function createEnterpriseRouter(): express.Router {
  const router = express.Router();
  const { optionalAuth, requireAuth, requireSuperAdmin } = createAuthMiddlewares(
    getAllowedAdminEmails
  );

  router.use(createAuthRoutes({ optionalAuth }));
  router.use(createSocialEloRouter({ optionalAuth, requireAuth, requireSuperAdmin }));
  router.use(createCommercialRoutes({ optionalAuth }));
  router.use(createPaymentRoutes({ optionalAuth }));
  router.use('/admin', requireSuperAdmin, createAdminRoutes());
  router.use(createRoomRoutes({ optionalAuth }));

  return router;
}
