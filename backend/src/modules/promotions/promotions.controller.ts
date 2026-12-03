// src/modules/promotions/promotions.controller.ts
import { Request, Response } from 'express';
import * as promotionService from './promotions.service.js';
import { db } from '../../shared/db/index.js';
import { auditLogs } from '../../shared/db/schema/audit.js';

const getNumericId = (param: string | string[]): number => {
  const id = Array.isArray(param) ? param[0] : param;
  return parseInt(id, 10);
};

export const listPromotions = async (_req: Request, res: Response) => {
  try {
    const items = await promotionService.listAdmin();
    res.json(items);
  } catch (error) {
    console.error('List promotions error:', error);
    res.status(500).json({ error: 'Falha ao listar promoções' });
  }
};

export const getPromotion = async (req: Request, res: Response) => {
  try {
    const promotion = await promotionService.getByIdAdmin(getNumericId(req.params.id));
    if (!promotion) return res.status(404).json({ error: 'Promoção não encontrada' });
    res.json(promotion);
  } catch (error) {
    console.error('Get promotion error:', error);
    res.status(500).json({ error: 'Falha ao obter promoção' });
  }
};

export const createPromotion = async (req: Request, res: Response) => {
  try {
    const promotion = await promotionService.create(req.body, req.user!.id);
    const full = await promotionService.getByIdAdmin(promotion.id);
    res.status(201).json(full);

    await db.insert(auditLogs).values({
      userId: req.user!.id,
      action: 'promotion.create',
      entityType: 'promotion',
      entityId: promotion.id,
      details: { name: promotion.name, scope: promotion.scope },
      ip: req.ip,
    });
  } catch (error) {
    console.error('Create promotion error:', error);
    res.status(500).json({ error: 'Falha ao criar promoção' });
  }
};

export const updatePromotion = async (req: Request, res: Response) => {
  try {
    const id = getNumericId(req.params.id);
    const promotion = await promotionService.update(id, req.body);
    if (!promotion) return res.status(404).json({ error: 'Promoção não encontrada' });
    const full = await promotionService.getByIdAdmin(id);
    res.json(full);

    await db.insert(auditLogs).values({
      userId: req.user!.id,
      action: 'promotion.update',
      entityType: 'promotion',
      entityId: id,
      details: { name: promotion.name, scope: promotion.scope },
      ip: req.ip,
    });
  } catch (error) {
    console.error('Update promotion error:', error);
    res.status(500).json({ error: 'Falha ao atualizar promoção' });
  }
};

export const deletePromotion = async (req: Request, res: Response) => {
  try {
    const id = getNumericId(req.params.id);
    const deleted = await promotionService.remove(id);
    if (!deleted) return res.status(404).json({ error: 'Promoção não encontrada' });
    res.status(204).send();

    await db.insert(auditLogs).values({
      userId: req.user!.id,
      action: 'promotion.delete',
      entityType: 'promotion',
      entityId: id,
      details: { name: deleted.name },
      ip: req.ip,
    });
  } catch (error) {
    console.error('Delete promotion error:', error);
    res.status(500).json({ error: 'Falha ao remover promoção' });
  }
};
