// src/modules/promotions/promotions.routes.ts
import { Router } from 'express';
import { authenticate } from '../../shared/auth/middleware.js';
import { loadPermissions } from '../../shared/middleware/loadPermissions.js';
import { authorize } from '../../shared/middleware/rbac.js';
import { validateBody } from '../../shared/middleware/validate.js';
import { createPromotionSchema, updatePromotionSchema } from '../../shared/validation/schemas.js';
import * as controller from './promotions.controller.js';

const router = Router();

// Gestão de promoções: autenticado + permissão promotion:manage.
const manage = [authenticate, loadPermissions, authorize('promotion:manage')];

/**
 * @openapi
 * /api/promotions:
 *   get:
 *     summary: Listar promoções (admin)
 *     tags: [Promoções]
 *     security: [{ cookieAuth: [] }]
 *   post:
 *     summary: Criar promoção (admin)
 *     tags: [Promoções]
 *     security: [{ cookieAuth: [] }]
 */
router.get('/', ...manage, controller.listPromotions);
router.post('/', ...manage, validateBody(createPromotionSchema), controller.createPromotion);

/**
 * @openapi
 * /api/promotions/{id}:
 *   get:
 *     summary: Obter promoção (admin)
 *     tags: [Promoções]
 *     security: [{ cookieAuth: [] }]
 *   put:
 *     summary: Atualizar promoção (admin)
 *     tags: [Promoções]
 *     security: [{ cookieAuth: [] }]
 *   delete:
 *     summary: Remover promoção (admin)
 *     tags: [Promoções]
 *     security: [{ cookieAuth: [] }]
 */
router.get('/:id', ...manage, controller.getPromotion);
router.put('/:id', ...manage, validateBody(updatePromotionSchema), controller.updatePromotion);
router.delete('/:id', ...manage, controller.deletePromotion);

export default router;
