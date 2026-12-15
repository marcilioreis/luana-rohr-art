// src/modules/orders/orders.transitions.ts
// Máquina de estados do pedido — lógica pura (sem db), testável isoladamente.
import type { OrderStatus } from '../../shared/db/schema/orders.js';

// Transições válidas a partir de cada status. A reabertura de um pedido
// cancelado (por engano) o devolve ao fluxo; a re-baixa de estoque dessa
// transição é tratada no service (orders.service.updateStatus).
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  aguardando_pagamento: ['pago', 'cancelado'],
  pago: ['enviado', 'cancelado'],
  enviado: ['entregue', 'cancelado'],
  entregue: [],
  cancelado: ['aguardando_pagamento', 'pago'],
};

export const isValidTransition = (from: OrderStatus, to: OrderStatus): boolean =>
  ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;

// Reabertura = sair de 'cancelado' para qualquer status do fluxo. Nessa transição
// o estoque devolvido no cancelamento precisa ser re-baixado.
export const isReopening = (from: OrderStatus, to: OrderStatus): boolean =>
  from === 'cancelado' && to !== 'cancelado';
