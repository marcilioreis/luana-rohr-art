# Plano de implementação — Preço "De/Por" + Módulo de Promoções

> Documento de planejamento. Nada implementado ainda.

## Decisões (entrevista)

- **Granularidade:** ambos — campo manual por produto/variante **e** engine de regras por escopo.
- **Tipos de desconto:** percentual, valor fixo e preço final direto.
- **Vigência:** janela de datas com auto-ativação (início/fim).
- **Faseamento:** Fase 1 ("De/Por" simples) agora; módulo configurável na Fase 2.

## Conceito central: *preço efetivo*

Hoje o preço vendável é `variant.price ?? product.basePrice`, calculado em 3 lugares:
`frontend/src/features/products/ProductDetail.tsx:97`,
`frontend/src/features/products/ProductCard.tsx:33`,
`backend/src/modules/orders/orders.service.ts:151`.

Introduzimos uma única fonte de verdade — `computeEffectivePrice(product, variant, now)` — que retorna:

- **`regularPrice`** = `variant.price ?? basePrice` → vira o **"De"**.
- **`effectivePrice`** = menor preço entre o regular e todas as fontes de promoção aplicáveis → vira o **"Por"**.
- `discountSource` (campo manual | id da promoção) para auditoria/snapshot.

A PDP/PLP só exibem "De/Por" quando `effectivePrice < regularPrice`. `priceOnRequest` **nunca** recebe promoção.

### Regra de precedência (em aberto)

Como escolhemos "ambos" (campo manual + engine), proposta padrão: **menor preço vence** (melhor para o
cliente), com desempate por `priority`. Alternativa possível: "campo manual sempre sobrescreve a regra".
**Decisão pendente de confirmação.**

---

## FASE 1 — "De/Por" simples (entrega rápida)

Campo manual de promoção, sem engine ainda.

### Schema (`backend/src/shared/db/schema/products.ts`) — espelha o override atual de `price`

- `products.promoPrice` (`doublePrecision`, nullable)
- `productVariants.promoPrice` (`doublePrecision`, nullable)
- Migration via `drizzle-kit generate` → revisar → `db:migrate`. Nenhuma coluna nova entra na view
  `orders_enriched` nesta fase, então **sem** o `DROP VIEW`.

### Backend

- Novo `shared/pricing/pricing.ts` com `computeEffectivePrice` (na Fase 1 só olha `promoPrice`).
  Testável isoladamente, estilo `pix.test.ts`.
- `products.service` passa a devolver `regularPrice` / `effectivePrice` / `onSale` nos reads públicos
  (PLP/PDP) — o front não calcula nada.
- `orders.service` (`:151`): troca o cálculo inline por `computeEffectivePrice` (server-authoritative,
  igual ao frete). Snapshot no `order_items`: manter `unitPrice` = efetivo + **adicionar
  `originalUnitPrice`** (regular) para o pedido registrar o desconto concedido.
- Zod (`backend/src/shared/validation/schemas.ts`): `promoPrice` opcional, `> 0` e **`< regularPrice`**
  (erro em PT: `'Preço promocional deve ser menor que o preço'`).

### Frontend

- `products.types.ts`: adicionar os campos computados aos DTOs públicos.
- Componente compartilhado `PriceTag` (De riscado + Por + badge "-X%") usado em `ProductCard` e
  `ProductDetail`; na PDP recalcula por variante selecionada.
- Admin `AdminProductForm.tsx`: campo "Preço promocional" por produto e por variante.
- Só tokens de tema (ex.: `text-muted-foreground` para o "De" riscado), sem cor fixa.

### E2E

- PDP mostra De/Por; checkout grava o preço promocional.

---

## FASE 2 — Módulo de promoções configurável

### Schema novo

```
promotions
  id, name, description
  discountType  varchar  -- 'percent' | 'fixed' | 'final_price'
  discountValue double    -- % (0–100) | R$ | preço final
  scope         varchar  -- 'product' | 'collection' | 'store'
  startsAt, endsAt  timestamptz (nullable)   -- janela com auto-ativação
  active        boolean
  priority      integer                       -- desempate
  createdBy, createdAt
promotion_products     (promotionId, productId)
promotion_collections  (promotionId, collectionId)
```

Store-wide não precisa de tabela de alvos. Migration + **sincronizar `views.types.ts`**; se a view
`orders_enriched` passar a expor desconto, aplicar a regra do `DROP VIEW IF EXISTS`.

### Engine

`computeEffectivePrice` ganha as promoções ativas na data (`startsAt <= now <= endsAt`, bounds nulos =
aberto), filtradas por escopo, calcula o preço resultante de cada uma e aplica o menor. Auto-ativação é
natural: a vigência é por data, sem job (opcional: cron só para invalidar cache na virada).

### Novo módulo `modules/promotions/` (route → controller → service → db)

Seguindo o skill `loja-feature-builder`:

- CRUD protegido por **nova permissão RBAC `promotion:manage`** (seed + `authorize(...)`).
- Audit logs nas mutações.
- **Invalidação de cache:** ao criar/editar/excluir promoção, invalidar o cache Redis de produtos (a
  promoção muda o preço efetivo).

### Frontend admin

Nova feature slice `admin/promotions/*` (RTK Query + `lazyPage`), lista + form (tipo, valor, escopo com
seletor de produtos/coleção, datas, ativo), reaproveitando o `PriceTag`.

### Snapshot / relatórios

Gravar `promotionId` aplicado no `order_items`. Faturamento GraphQL já usa `unitPrice` (efetivo) →
continua correto automaticamente.

---

## Pontos de atenção

- **Server-authoritative:** preço de promoção enviado pelo cliente é ignorado e recalculado no checkout
  (mesmo princípio do frete).
- **Snapshot imutável:** pedido guarda o preço na hora da compra; mudar/expirar promoção não altera
  pedidos antigos (igual ao `pixPayload`).
- **Validações:** `final_price` e `promoPrice` > 0 e < regular; `percent` 0–100.
- **Cache Redis** de produtos precisa invalidar ao mudar promoções (Fase 2).
