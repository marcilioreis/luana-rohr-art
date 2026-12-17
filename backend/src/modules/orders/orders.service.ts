// src/modules/orders/orders.service.ts
import { randomBytes } from 'crypto';
import { eq, and, desc, sql, inArray, gte, lte } from 'drizzle-orm';
import { db } from '../../shared/db/index.js';
import { orders, orderItems, ORDER_STATUSES } from '../../shared/db/schema/orders.js';
import type { OrderStatus, DeliveryMethod } from '../../shared/db/schema/orders.js';
import { products, productVariants } from '../../shared/db/schema/products.js';
import type { OrderEnriched } from '../../shared/db/schema/views.types.js';
import { buildOrderPix } from '../../shared/pix/pix.js';
import { resolveShipping } from '../../shared/shipping/shipping.js';
import { computeEffectivePrice } from '../../shared/pricing/pricing.js';
import { loadActivePromotions, candidatesFor } from '../promotions/promotions.resolver.js';
import { isValidTransition, isReopening } from './orders.transitions.js';

// Valores sentinela que significam "eixo de variação ausente" (compat. com
// dados antigos cadastrados como "N/A" antes de a cor virar opcional).
const NON_AXIS_VALUES = new Set(['', 'n/a', 'na', '-', '—', 'nao aplicavel', 'não aplicável']);
const isRealAxisValue = (v?: string | null): v is string =>
  v != null && !NON_AXIS_VALUES.has(v.trim().toLowerCase());

// Monta o rótulo da variante (snapshot do pedido) descartando eixos vazios/sentinela.
const buildVariantLabel = (size?: string | null, color?: string | null): string =>
  [size, color].filter(isRealAxisValue).join(' / ');

// ---- Mapeamento da view orders_enriched (top-level snake_case → camelCase) ----
const mapRow = (row: Record<string, unknown>): OrderEnriched => ({
  id: row.id as number,
  orderNumber: row.order_number as string,
  customerId: (row.customer_id as string | null) ?? null,
  status: row.status as OrderStatus,
  statusLabel: row.status_label as string,
  deliveryMethod: (row.delivery_method as DeliveryMethod) ?? 'entrega',
  subtotal: Number(row.subtotal),
  shippingFee: Number(row.shipping_fee),
  total: Number(row.total),
  pixPayload: (row.pix_payload as string | null) ?? null,
  pixTxid: (row.pix_txid as string | null) ?? null,
  customerName: row.customer_name as string,
  customerEmail: row.customer_email as string,
  customerPhone: (row.customer_phone as string | null) ?? null,
  shippingAddress: row.shipping_address,
  notes: (row.notes as string | null) ?? null,
  createdAt: new Date(row.created_at as string),
  paidAt: row.paid_at ? new Date(row.paid_at as string) : null,
  shippedAt: row.shipped_at ? new Date(row.shipped_at as string) : null,
  deliveredAt: row.delivered_at ? new Date(row.delivered_at as string) : null,
  cancelledAt: row.cancelled_at ? new Date(row.cancelled_at as string) : null,
  itemCount: Number(row.item_count) || 0,
  items: (row.items as OrderEnriched['items']) ?? [],
});

export const findByIdEnriched = async (id: number): Promise<OrderEnriched | null> => {
  const rows = await db.execute(sql`SELECT * FROM orders_enriched WHERE id = ${id}`);
  const list = (rows as unknown as Record<string, unknown>[]).map(mapRow);
  return list[0] ?? null;
};

export const findAllEnriched = async (status?: OrderStatus): Promise<OrderEnriched[]> => {
  const rows = status
    ? await db.execute(
        sql`SELECT * FROM orders_enriched WHERE status = ${status} ORDER BY created_at DESC`
      )
    : await db.execute(sql`SELECT * FROM orders_enriched ORDER BY created_at DESC`);
  return (rows as unknown as Record<string, unknown>[]).map(mapRow);
};

export const findByCustomerEnriched = async (customerId: string): Promise<OrderEnriched[]> => {
  const rows = await db.execute(
    sql`SELECT * FROM orders_enriched WHERE customer_id = ${customerId} ORDER BY created_at DESC`
  );
  return (rows as unknown as Record<string, unknown>[]).map(mapRow);
};

const generateOrderNumber = (): string =>
  `LR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

export interface CheckoutItem {
  variantId: number;
  quantity: number;
}
export interface CheckoutAddress {
  cep: string;
  street: string;
  number: string;
  complement?: string;
  district: string;
  city: string;
  state: string;
}
export interface CheckoutPayload {
  items: CheckoutItem[];
  customer: { name: string; email: string; phone?: string };
  deliveryMethod?: DeliveryMethod;
  // Obrigatório para 'entrega'; ignorado/omitido para 'retirada'.
  shippingAddress?: CheckoutAddress;
  // Ignorado — o frete é calculado no servidor a partir da UF (server-authoritative).
  shippingFee?: number;
  notes?: string;
}

// ========== CRIAR PEDIDO (checkout) ==========
export const createOrder = async (customerId: string | null, payload: CheckoutPayload) => {
  const deliveryMethod: DeliveryMethod = payload.deliveryMethod ?? 'entrega';
  const isPickup = deliveryMethod === 'retirada';
  // Retirada é sem custo; entrega tem frete autoritativo pelo servidor (cotação
  // dinâmica Melhor Envio por CEP, com fallback por UF), nunca confiando no valor
  // do cliente. Na retirada não guardamos endereço de entrega.
  const shippingAddress = isPickup ? null : (payload.shippingAddress ?? null);
  const totalQty = payload.items.reduce((sum, item) => sum + item.quantity, 0);
  const shippingFee =
    isPickup || !payload.shippingAddress
      ? 0
      : (
          await resolveShipping({
            cep: payload.shippingAddress.cep,
            uf: payload.shippingAddress.state,
            quantity: totalQty,
          })
        ).fee;

  const orderNumber = generateOrderNumber();
  const pixTxid = orderNumber.replace(/[^A-Za-z0-9]/g, '').slice(0, 25);
  // Token de acesso público só para convidado (reabre o pedido/PIX via /pedido/:token).
  // Usuário logado acompanha por /mine, então não recebe token (menor superfície de ataque).
  const accessToken = customerId ? null : randomBytes(24).toString('base64url');

  const created = await db.transaction(async (tx) => {
    // Fase 1: baixa de estoque atômica por variante (só decrementa se houver
    // estoque suficiente). A condição precisa rodar por variante — guardamos as
    // variantes decrementadas para montar os itens depois.
    const decremented: Array<{ variant: typeof productVariants.$inferSelect; quantity: number }> =
      [];
    for (const item of payload.items) {
      const [variant] = await tx
        .update(productVariants)
        .set({ stock: sql`${productVariants.stock} - ${item.quantity}` })
        .where(
          and(
            eq(productVariants.id, item.variantId),
            eq(productVariants.active, true),
            sql`${productVariants.stock} >= ${item.quantity}`
          )
        )
        .returning();

      if (!variant) {
        throw new Error(`Estoque insuficiente para a variante ${item.variantId}`);
      }
      decremented.push({ variant, quantity: item.quantity });
    }

    // Fase 2: busca todos os produtos das variantes de uma vez (evita N+1).
    const productIds = [...new Set(decremented.map((d) => d.variant.productId))];
    const productList = await tx.select().from(products).where(inArray(products.id, productIds));
    const productById = new Map(productList.map((p) => [p.id, p]));

    // Fase 3: valida disponibilidade e monta os itens / subtotal.
    // Promoções ativas resolvidas uma vez (campo manual + regras por escopo).
    const promoIndex = await loadActivePromotions();
    let subtotal = 0;
    const itemsToInsert = decremented.map(({ variant, quantity }) => {
      const product = productById.get(variant.productId);
      if (!product || !product.active) {
        throw new Error(`Produto indisponível para a variante ${variant.id}`);
      }
      // Preço server-authoritative: o cliente não dita o valor. O preço promocional
      // (De/Por) é recalculado aqui e gravado no snapshot do item.
      const regular = variant.price ?? product.basePrice;
      const { regularPrice, effectivePrice, appliedPromotionId } = computeEffectivePrice(
        product,
        variant,
        candidatesFor(promoIndex, product, regular)
      );
      const unitPrice = effectivePrice;
      const lineTotal = unitPrice * quantity;
      subtotal += lineTotal;
      return {
        productId: product.id,
        variantId: variant.id,
        productName: product.name,
        variantLabel: buildVariantLabel(variant.size, variant.color),
        unitPrice,
        originalUnitPrice: regularPrice,
        promotionId: appliedPromotionId,
        quantity,
        lineTotal,
      };
    });

    const total = subtotal + shippingFee;
    const pixPayload = buildOrderPix(total, pixTxid);

    const [order] = await tx
      .insert(orders)
      .values({
        orderNumber,
        customerId,
        status: 'aguardando_pagamento',
        deliveryMethod,
        subtotal,
        shippingFee,
        total,
        pixPayload,
        pixTxid,
        accessToken,
        customerName: payload.customer.name,
        customerEmail: payload.customer.email,
        customerPhone: payload.customer.phone,
        shippingAddress,
        notes: payload.notes,
      })
      .returning();

    await tx.insert(orderItems).values(itemsToInsert.map((it) => ({ ...it, orderId: order.id })));

    return order;
  });

  // A view orders_enriched NÃO expõe access_token; anexa-o ao objeto enriquecido
  // para que o frontend possa redirecionar o convidado para /pedido/:token.
  const enriched = await findByIdEnriched(created.id);
  return enriched ? { ...enriched, accessToken: created.accessToken } : enriched;
};

// Busca pedido pelo token de acesso público (convidado). Reusa a view enriquecida.
export const findByAccessToken = async (token: string): Promise<OrderEnriched | null> => {
  const [row] = await db
    .select({ id: orders.id, accessToken: orders.accessToken })
    .from(orders)
    .where(eq(orders.accessToken, token));
  if (!row) return null;
  const enriched = await findByIdEnriched(row.id);
  return enriched ? { ...enriched, accessToken: row.accessToken } : enriched;
};

// ========== TRANSIÇÃO DE STATUS ==========
export const updateStatus = async (orderId: number, next: OrderStatus) => {
  if (!ORDER_STATUSES.includes(next)) throw new Error('Status inválido');

  // Executa a transição dentro da transação; retorna se o pedido existe.
  const found = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId));
    if (!order) return false;

    const current = order.status as OrderStatus;
    if (current === next) return true;
    if (!isValidTransition(current, next)) {
      throw new Error(`Transição inválida: ${current} → ${next}`);
    }

    const patch: Record<string, unknown> = { status: next };
    const now = new Date();
    if (next === 'pago') patch.paidAt = now;
    if (next === 'enviado') patch.shippedAt = now;
    if (next === 'entregue') patch.deliveredAt = now;
    if (next === 'cancelado') {
      patch.cancelledAt = now;
      // Devolve o estoque ao cancelar (se ainda não foi entregue)
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      for (const it of items) {
        if (it.variantId) {
          await tx
            .update(productVariants)
            .set({ stock: sql`${productVariants.stock} + ${it.quantity}` })
            .where(eq(productVariants.id, it.variantId));
        }
      }
    }
    // Reabertura de pedido cancelado: limpa o cancelamento e re-baixa o estoque
    // que havia sido devolvido. Decremento atômico (nunca deixa negativo) —
    // estoque insuficiente aborta a transação com 409, como no checkout.
    if (isReopening(current, next)) {
      patch.cancelledAt = null;
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      for (const it of items) {
        if (it.variantId) {
          const [variant] = await tx
            .update(productVariants)
            .set({ stock: sql`${productVariants.stock} - ${it.quantity}` })
            .where(
              and(
                eq(productVariants.id, it.variantId),
                sql`${productVariants.stock} >= ${it.quantity}`
              )
            )
            .returning();
          if (!variant) throw new Error('Estoque insuficiente');
        }
      }
    }

    await tx.update(orders).set(patch).where(eq(orders.id, orderId));
    return true;
  });

  if (!found) return null;
  // Busca o estado enriquecido já com a transação confirmada
  return findByIdEnriched(orderId);
};

// Retorna o pedido cru (para checagem de posse)
export const findRaw = async (id: number) => {
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  return order ?? null;
};

// Dados achatados para exportação
export const getExportData = async (filters: {
  status?: OrderStatus;
  startDate?: Date;
  endDate?: Date;
}) => {
  const conditions = [];
  if (filters.status) conditions.push(eq(orders.status, filters.status));
  // Use gte/lte (não sql`...${date}`) para que o Drizzle serialize o Date via o
  // tipo da coluna; interpolar um Date cru num template sql o envia sem tipo e o
  // driver postgres-js quebra no bind (ERR_INVALID_ARG_TYPE: Received instance of Date).
  if (filters.startDate) conditions.push(gte(orders.createdAt, filters.startDate));
  if (filters.endDate) conditions.push(lte(orders.createdAt, filters.endDate));

  const rows = await db
    .select()
    .from(orders)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(orders.createdAt));

  return rows.map((o) => ({
    numero: o.orderNumber,
    status: o.status,
    modalidade: o.deliveryMethod,
    cliente: o.customerName,
    email: o.customerEmail,
    telefone: o.customerPhone ?? '',
    subtotal: o.subtotal,
    frete: o.shippingFee,
    total: o.total,
    criado_em: o.createdAt?.toISOString() ?? '',
    pago_em: o.paidAt?.toISOString() ?? '',
    enviado_em: o.shippedAt?.toISOString() ?? '',
  }));
};
