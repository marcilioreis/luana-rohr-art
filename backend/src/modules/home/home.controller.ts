// src/modules/home/home.controller.ts
import { Request, Response } from 'express';
import * as homeService from './home.service.js';

// ========== PÚBLICO ==========
// Configuração da vitrine resolvida (hero + destaques) para a HomePage.
export const getHome = async (_req: Request, res: Response) => {
  try {
    const data = await homeService.getPublic();
    res.json(data);
  } catch (error) {
    console.error('Get home settings error:', error);
    res.status(500).json({ error: 'Falha ao carregar a vitrine' });
  }
};

// ========== GESTÃO (admin) ==========
// Config bruta para preencher o formulário do admin.
export const getHomeAdmin = async (_req: Request, res: Response) => {
  try {
    const data = await homeService.getAdmin();
    res.json(data);
  } catch (error) {
    console.error('Get home settings (admin) error:', error);
    res.status(500).json({ error: 'Falha ao carregar a configuração da vitrine' });
  }
};

export const updateHome = async (req: Request, res: Response) => {
  try {
    const row = await homeService.upsert(req.body, req.user!.id);
    res.json(row);
  } catch (error) {
    console.error('Update home settings error:', error);
    res.status(500).json({ error: 'Falha ao salvar a configuração da vitrine' });
  }
};
