// src/modules/home/home.routes.ts
import { Router } from 'express';
import { authenticate } from '../../shared/auth/middleware.js';
import { loadPermissions } from '../../shared/middleware/loadPermissions.js';
import { authorize } from '../../shared/middleware/rbac.js';
import { validateBody } from '../../shared/middleware/validate.js';
import { updateHomeSettingsSchema } from '../../shared/validation/schemas.js';
import * as controller from './home.controller.js';

const router = Router();

// Gestão da vitrine reusa a permissão de produtos (admin da loja).
const manage = [authenticate, loadPermissions, authorize('product:manage')];

/**
 * @openapi
 * /api/home:
 *   get:
 *     summary: Configuração pública da vitrine (hero + destaques)
 *     tags: [Vitrine]
 *     responses:
 *       200: { description: Hero resolvido (textos, CTAs, obra) + grid de destaques }
 */
router.get('/', controller.getHome);

/**
 * @openapi
 * /api/home/manage:
 *   get:
 *     summary: Configuração bruta da vitrine (admin)
 *     tags: [Vitrine]
 *     security: [{ cookieAuth: [] }]
 *     responses:
 *       200: { description: Registro de home_settings }
 */
router.get('/manage', ...manage, controller.getHomeAdmin);

/**
 * @openapi
 * /api/home/manage:
 *   put:
 *     summary: Atualizar a configuração da vitrine (admin)
 *     tags: [Vitrine]
 *     security: [{ cookieAuth: [] }]
 *     responses:
 *       200: { description: Configuração atualizada }
 */
router.put('/manage', ...manage, validateBody(updateHomeSettingsSchema), controller.updateHome);

export default router;
