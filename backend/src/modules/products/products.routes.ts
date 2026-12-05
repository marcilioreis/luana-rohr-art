// src/modules/products/products.routes.ts
import { Router } from 'express';
import { authenticate } from '../../shared/auth/middleware.js';
import { loadPermissions } from '../../shared/middleware/loadPermissions.js';
import { authorize } from '../../shared/middleware/rbac.js';
import { validateBody } from '../../shared/middleware/validate.js';
import {
  createProductSchema,
  updateProductSchema,
  createVariantSchema,
  updateVariantSchema,
  setRelatedProductsSchema,
  createCollectionSchema,
  updateCollectionSchema,
  updateGalleryItemSchema,
  reorderGalleryItemsSchema,
  instagramItemSchema,
} from '../../shared/validation/schemas.js';
import * as controller from './products.controller.js';

const router = Router();

// Middleware de gestão: autenticado + permissão product:manage
const manage = [authenticate, loadPermissions, authorize('product:manage')];

// ---------- Gestão (admin) — declarado antes de /:slug para evitar colisão ----------
/**
 * @openapi
 * /api/products/manage:
 *   get:
 *     summary: Listar todos os produtos (admin, inclui inativos)
 *     tags: [Produtos]
 *     security: [{ cookieAuth: [] }]
 *     responses:
 *       200: { description: Lista de produtos }
 */
router.get('/manage', ...manage, controller.listProductsAdmin);
router.get('/manage/:id', ...manage, controller.getProductAdmin);

// ---------- Coleções (admin) — antes de /:slug para evitar colisão ----------
/**
 * @openapi
 * /api/products/collections/manage:
 *   get:
 *     summary: Listar todas as coleções (admin, inclui inativas + contagem de produtos)
 *     tags: [Produtos]
 *     security: [{ cookieAuth: [] }]
 *     responses:
 *       200: { description: Lista de coleções }
 */
router.get('/collections/manage', ...manage, controller.listCollectionsAdmin);
router.get('/collections/manage/:id', ...manage, controller.getCollectionAdmin);
router.post(
  '/collections',
  ...manage,
  validateBody(createCollectionSchema),
  controller.createCollection
);
router.put(
  '/collections/:id',
  ...manage,
  validateBody(updateCollectionSchema),
  controller.updateCollection
);
router.delete('/collections/:id', ...manage, controller.deleteCollection);

// Produtos relacionados (curadoria manual)
router.get('/manage/:id/related', ...manage, controller.getRelatedAdmin);
router.put(
  '/manage/:id/related',
  ...manage,
  validateBody(setRelatedProductsSchema),
  controller.setRelatedAdmin
);

/**
 * @openapi
 * /api/products:
 *   post:
 *     summary: Criar produto (admin)
 *     tags: [Produtos]
 *     security: [{ cookieAuth: [] }]
 *     responses:
 *       201: { description: Produto criado }
 *       403: { description: Sem permissão }
 */
router.post('/', ...manage, validateBody(createProductSchema), controller.createProduct);
router.put('/:id', ...manage, validateBody(updateProductSchema), controller.updateProduct);
router.delete('/:id', ...manage, controller.deleteProduct);

// Variantes
router.post(
  '/:id/variants',
  ...manage,
  validateBody(createVariantSchema),
  controller.createVariant
);
router.put(
  '/variants/:variantId',
  ...manage,
  validateBody(updateVariantSchema),
  controller.updateVariant
);
router.delete('/variants/:variantId', ...manage, controller.deleteVariant);

// Imagens (upload via StorageProvider)
router.post('/:id/images', ...manage, controller.uploadImage);
router.delete('/images/:imageId', ...manage, controller.deleteImage);

// Galeria de conteúdo da PDP (imagens no R2; Instagram vem na Fase 3)
router.get('/manage/:id/gallery', ...manage, controller.listGalleryItems);
router.post('/:id/gallery/images', ...manage, controller.uploadGalleryImage);
router.post(
  '/:id/gallery/instagram',
  ...manage,
  validateBody(instagramItemSchema),
  controller.addInstagramItem
);
router.put(
  '/:id/gallery/order',
  ...manage,
  validateBody(reorderGalleryItemsSchema),
  controller.reorderGalleryItems
);
router.patch(
  '/gallery/:itemId',
  ...manage,
  validateBody(updateGalleryItemSchema),
  controller.updateGalleryItem
);
router.delete('/gallery/:itemId', ...manage, controller.deleteGalleryItem);

// ---------- Público (loja) ----------
/**
 * @openapi
 * /api/products:
 *   get:
 *     summary: Listar produtos ativos (PLP)
 *     tags: [Produtos]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *     responses:
 *       200: { description: Lista de produtos }
 */
router.get('/', controller.listProducts);

/**
 * @openapi
 * /api/products/collections:
 *   get:
 *     summary: Listar coleções ativas (temas curatoriais)
 *     tags: [Produtos]
 *     responses:
 *       200: { description: Lista de coleções }
 */
router.get('/collections', controller.listCollections);

/**
 * @openapi
 * /api/products/featured:
 *   get:
 *     summary: Produto em destaque na Home (ou null)
 *     tags: [Produtos]
 *     responses:
 *       200: { description: Produto em destaque ou null }
 */
router.get('/featured', controller.getFeaturedProduct);

/**
 * @openapi
 * /api/products/{slug}:
 *   get:
 *     summary: Obter um produto pelo slug (PDP)
 *     tags: [Produtos]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Produto }
 *       404: { description: Produto não encontrado }
 */
router.get('/:slug', controller.getProductBySlug);

/**
 * @openapi
 * /api/products/{slug}/related:
 *   get:
 *     summary: Produtos relacionados de um produto (PDP)
 *     tags: [Produtos]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Lista de produtos relacionados (pode ser vazia) }
 */
router.get('/:slug/related', controller.getRelatedProducts);

export default router;
