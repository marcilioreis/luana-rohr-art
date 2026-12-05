// src/modules/products/products.controller.ts
import { Request, Response } from 'express';
import * as productService from './products.service.js';
import { storage } from '../../shared/storage/storage.js';
import { db } from '../../shared/db/index.js';
import { auditLogs } from '../../shared/db/schema/audit.js';

const getNumericId = (param: string | string[]): number => {
  const id = Array.isArray(param) ? param[0] : param;
  return parseInt(id, 10);
};

// ========== PÚBLICO ==========
export const listCollections = async (_req: Request, res: Response) => {
  try {
    const items = await productService.listCollections();
    res.json(items);
  } catch (error) {
    console.error('List collections error:', error);
    res.status(500).json({ error: 'Falha ao listar coleções' });
  }
};

export const getFeaturedProduct = async (_req: Request, res: Response) => {
  try {
    const product = await productService.getFeaturedPublic();
    res.json(product); // pode ser null (nenhum destaque definido)
  } catch (error) {
    console.error('Get featured product error:', error);
    res.status(500).json({ error: 'Falha ao obter produto em destaque' });
  }
};

export const listProducts = async (req: Request, res: Response) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const collection = typeof req.query.collection === 'string' ? req.query.collection : undefined;
    const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : undefined;
    const offset = req.query.offset ? parseInt(String(req.query.offset), 10) : undefined;
    const items = await productService.listPublic({ search, collection, limit, offset });
    res.json(items);
  } catch (error) {
    console.error('List products error:', error);
    res.status(500).json({ error: 'Falha ao listar produtos' });
  }
};

export const getProductBySlug = async (req: Request, res: Response) => {
  try {
    const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
    const product = await productService.getBySlugPublic(slug);
    if (!product) return res.status(404).json({ error: 'Produto não encontrado' });
    res.json(product);
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ error: 'Falha ao obter produto' });
  }
};

export const getRelatedProducts = async (req: Request, res: Response) => {
  try {
    const slug = Array.isArray(req.params.slug) ? req.params.slug[0] : req.params.slug;
    const items = await productService.getRelatedPublic(slug);
    res.json(items);
  } catch (error) {
    console.error('Get related products error:', error);
    res.status(500).json({ error: 'Falha ao obter produtos relacionados' });
  }
};

// ========== ADMIN ==========
export const listProductsAdmin = async (_req: Request, res: Response) => {
  try {
    const items = await productService.listAdmin();
    res.json(items);
  } catch (error) {
    console.error('List products (admin) error:', error);
    res.status(500).json({ error: 'Falha ao listar produtos' });
  }
};

export const getProductAdmin = async (req: Request, res: Response) => {
  try {
    const product = await productService.getByIdAdmin(getNumericId(req.params.id));
    if (!product) return res.status(404).json({ error: 'Produto não encontrado' });
    res.json(product);
  } catch (error) {
    console.error('Get product (admin) error:', error);
    res.status(500).json({ error: 'Falha ao obter produto' });
  }
};

export const createProduct = async (req: Request, res: Response) => {
  try {
    const { variants, images, ...productData } = req.body;
    const product = await productService.create(
      productData,
      req.user!.id,
      variants ?? [],
      images ?? []
    );
    const full = await productService.getByIdAdmin(product.id);
    res.status(201).json(full);

    await db.insert(auditLogs).values({
      userId: req.user!.id,
      action: 'product.create',
      entityType: 'product',
      entityId: product.id,
      details: { name: product.name },
      ip: req.ip,
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Falha ao criar produto' });
  }
};

export const updateProduct = async (req: Request, res: Response) => {
  try {
    const id = getNumericId(req.params.id);
    const product = await productService.update(id, req.body);
    if (!product) return res.status(404).json({ error: 'Produto não encontrado' });
    const full = await productService.getByIdAdmin(id);
    res.json(full);
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Falha ao atualizar produto' });
  }
};

export const deleteProduct = async (req: Request, res: Response) => {
  try {
    const deleted = await productService.remove(getNumericId(req.params.id));
    if (!deleted) return res.status(404).json({ error: 'Produto não encontrado' });
    res.status(204).send();
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Falha ao excluir produto' });
  }
};

// ========== COLEÇÕES (admin) ==========
export const listCollectionsAdmin = async (_req: Request, res: Response) => {
  try {
    const items = await productService.listCollectionsAdmin();
    res.json(items);
  } catch (error) {
    console.error('List collections (admin) error:', error);
    res.status(500).json({ error: 'Falha ao listar coleções' });
  }
};

export const getCollectionAdmin = async (req: Request, res: Response) => {
  try {
    const collection = await productService.getCollectionByIdAdmin(getNumericId(req.params.id));
    if (!collection) return res.status(404).json({ error: 'Coleção não encontrada' });
    res.json(collection);
  } catch (error) {
    console.error('Get collection (admin) error:', error);
    res.status(500).json({ error: 'Falha ao obter coleção' });
  }
};

export const createCollection = async (req: Request, res: Response) => {
  try {
    const collection = await productService.createCollection(req.body);
    res.status(201).json(collection);

    await db.insert(auditLogs).values({
      userId: req.user!.id,
      action: 'collection.create',
      entityType: 'collection',
      entityId: collection.id,
      details: { title: collection.title },
      ip: req.ip,
    });
  } catch (error) {
    console.error('Create collection error:', error);
    res.status(500).json({ error: 'Falha ao criar coleção' });
  }
};

export const updateCollection = async (req: Request, res: Response) => {
  try {
    const id = getNumericId(req.params.id);
    const collection = await productService.updateCollection(id, req.body);
    if (!collection) return res.status(404).json({ error: 'Coleção não encontrada' });
    res.json(collection);

    await db.insert(auditLogs).values({
      userId: req.user!.id,
      action: 'collection.update',
      entityType: 'collection',
      entityId: id,
      details: { title: collection.title },
      ip: req.ip,
    });
  } catch (error) {
    console.error('Update collection error:', error);
    res.status(500).json({ error: 'Falha ao atualizar coleção' });
  }
};

export const deleteCollection = async (req: Request, res: Response) => {
  try {
    const id = getNumericId(req.params.id);
    const deleted = await productService.removeCollection(id);
    if (!deleted) return res.status(404).json({ error: 'Coleção não encontrada' });
    res.status(204).send();

    await db.insert(auditLogs).values({
      userId: req.user!.id,
      action: 'collection.delete',
      entityType: 'collection',
      entityId: id,
      details: { title: deleted.title },
      ip: req.ip,
    });
  } catch (error) {
    console.error('Delete collection error:', error);
    res.status(500).json({ error: 'Falha ao excluir coleção' });
  }
};

// ========== PRODUTOS RELACIONADOS (admin) ==========
export const getRelatedAdmin = async (req: Request, res: Response) => {
  try {
    const product = await productService.getByIdAdmin(getNumericId(req.params.id));
    if (!product) return res.status(404).json({ error: 'Produto não encontrado' });
    const items = await productService.getRelatedAdmin(product.id);
    res.json(items);
  } catch (error) {
    console.error('Get related (admin) error:', error);
    res.status(500).json({ error: 'Falha ao obter produtos relacionados' });
  }
};

export const setRelatedAdmin = async (req: Request, res: Response) => {
  try {
    const id = getNumericId(req.params.id);
    const { relatedIds } = req.body as { relatedIds: number[] };
    const saved = await productService.setRelated(id, relatedIds);

    await db.insert(auditLogs).values({
      userId: req.user!.id,
      action: 'product.related.update',
      entityType: 'product',
      entityId: id,
      details: { relatedIds: saved },
      ip: req.ip,
    });

    const items = await productService.getRelatedAdmin(id);
    res.json(items);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'Produto não encontrado' || message === 'Produto relacionado não encontrado') {
      return res.status(404).json({ error: message });
    }
    console.error('Set related (admin) error:', error);
    res.status(500).json({ error: 'Falha ao salvar produtos relacionados' });
  }
};

// ========== VARIANTES ==========
export const createVariant = async (req: Request, res: Response) => {
  try {
    const productId = getNumericId(req.params.id);
    const variant = await productService.addVariant(productId, req.body);
    res.status(201).json(variant);
  } catch (error) {
    console.error('Create variant error:', error);
    res.status(500).json({ error: 'Falha ao criar variante' });
  }
};

export const updateVariant = async (req: Request, res: Response) => {
  try {
    const variantId = getNumericId(req.params.variantId);
    const variant = await productService.updateVariant(variantId, req.body);
    if (!variant) return res.status(404).json({ error: 'Variante não encontrada' });
    res.json(variant);
  } catch (error) {
    console.error('Update variant error:', error);
    res.status(500).json({ error: 'Falha ao atualizar variante' });
  }
};

export const deleteVariant = async (req: Request, res: Response) => {
  try {
    const deleted = await productService.deleteVariant(getNumericId(req.params.variantId));
    if (!deleted) return res.status(404).json({ error: 'Variante não encontrada' });
    res.status(204).send();
  } catch (error) {
    console.error('Delete variant error:', error);
    res.status(500).json({ error: 'Falha ao excluir variante' });
  }
};

// ========== IMAGENS (upload via StorageProvider) ==========
export const uploadImage = async (req: Request, res: Response) => {
  try {
    const productId = getNumericId(req.params.id);
    const { fileName, contentBase64, mimeType, alt, order } = req.body as {
      fileName?: string;
      contentBase64?: string;
      mimeType?: string;
      alt?: string;
      order?: number;
    };
    if (!fileName || !contentBase64 || !mimeType) {
      return res.status(400).json({ error: 'fileName, contentBase64 e mimeType são obrigatórios' });
    }
    const safeName = `products/${productId}/${Date.now()}_${fileName}`;
    const buffer = Buffer.from(contentBase64, 'base64');
    const url = await storage.save(safeName, buffer, mimeType);
    const image = await productService.addImage(productId, {
      url,
      key: safeName,
      alt,
      order,
    });
    res.status(201).json(image);
  } catch (error) {
    console.error('Upload image error:', error);
    res.status(500).json({ error: 'Falha ao enviar imagem' });
  }
};

export const deleteImage = async (req: Request, res: Response) => {
  try {
    const deleted = await productService.deleteImage(getNumericId(req.params.imageId));
    if (!deleted) return res.status(404).json({ error: 'Imagem não encontrada' });
    if (deleted.key) {
      try {
        await storage.delete(deleted.key);
      } catch (e) {
        console.warn('Falha ao remover imagem do storage:', e);
      }
    }
    res.status(204).send();
  } catch (error) {
    console.error('Delete image error:', error);
    res.status(500).json({ error: 'Falha ao excluir imagem' });
  }
};

// ========== GALERIA DE CONTEÚDO DA PDP ==========
export const listGalleryItems = async (req: Request, res: Response) => {
  try {
    const items = await productService.getGalleryItemsAdmin(getNumericId(req.params.id));
    res.json(items);
  } catch (error) {
    console.error('List gallery items error:', error);
    res.status(500).json({ error: 'Falha ao listar itens da galeria' });
  }
};

export const uploadGalleryImage = async (req: Request, res: Response) => {
  try {
    const productId = getNumericId(req.params.id);
    const { fileName, contentBase64, mimeType, caption, alt } = req.body as {
      fileName?: string;
      contentBase64?: string;
      mimeType?: string;
      caption?: string;
      alt?: string;
    };
    if (!fileName || !contentBase64 || !mimeType) {
      return res.status(400).json({ error: 'fileName, contentBase64 e mimeType são obrigatórios' });
    }
    const safeName = `products/${productId}/gallery/${Date.now()}_${fileName}`;
    const buffer = Buffer.from(contentBase64, 'base64');
    const url = await storage.save(safeName, buffer, mimeType);
    const item = await productService.addGalleryItem(productId, {
      type: 'image',
      url,
      key: safeName,
      caption,
      alt,
    });
    res.status(201).json(item);
  } catch (error) {
    console.error('Upload gallery image error:', error);
    res.status(500).json({ error: 'Falha ao enviar imagem da galeria' });
  }
};

export const updateGalleryItem = async (req: Request, res: Response) => {
  try {
    const updated = await productService.updateGalleryItem(
      getNumericId(req.params.itemId),
      req.body
    );
    if (!updated) return res.status(404).json({ error: 'Item da galeria não encontrado' });
    res.json(updated);
  } catch (error) {
    console.error('Update gallery item error:', error);
    res.status(500).json({ error: 'Falha ao atualizar item da galeria' });
  }
};

export const deleteGalleryItem = async (req: Request, res: Response) => {
  try {
    const deleted = await productService.deleteGalleryItem(getNumericId(req.params.itemId));
    if (!deleted) return res.status(404).json({ error: 'Item da galeria não encontrado' });
    if (deleted.key) {
      try {
        await storage.delete(deleted.key);
      } catch (e) {
        console.warn('Falha ao remover imagem da galeria do storage:', e);
      }
    }
    res.status(204).send();
  } catch (error) {
    console.error('Delete gallery item error:', error);
    res.status(500).json({ error: 'Falha ao excluir item da galeria' });
  }
};

export const reorderGalleryItems = async (req: Request, res: Response) => {
  try {
    const { orderedIds } = req.body as { orderedIds: number[] };
    const items = await productService.reorderGalleryItems(getNumericId(req.params.id), orderedIds);
    res.json(items);
  } catch (error) {
    console.error('Reorder gallery items error:', error);
    res.status(500).json({ error: 'Falha ao reordenar itens da galeria' });
  }
};

export const addInstagramItem = async (req: Request, res: Response) => {
  try {
    const productId = getNumericId(req.params.id);
    const { url, caption, hideCaption, displayMode } = req.body as {
      url: string;
      caption?: string | null;
      hideCaption?: boolean;
      displayMode?: 'embed' | 'thumbnail';
    };
    const item = await productService.addGalleryItem(productId, {
      type: 'instagram',
      url,
      caption: caption ?? undefined,
      hideCaption: hideCaption ?? true,
      displayMode: displayMode ?? 'embed',
    });
    res.status(201).json(item);
  } catch (error) {
    console.error('Add instagram item error:', error);
    res.status(500).json({ error: 'Falha ao adicionar post do Instagram' });
  }
};
