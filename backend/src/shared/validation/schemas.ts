// src/shared/validation/schemas.ts
import { z } from 'zod';
import { ORDER_STATUSES } from '../db/schema/orders.js';
import { DISCOUNT_TYPES, PROMOTION_SCOPES } from '../db/schema/promotions.js';

// ================== PRODUTOS ==================
export const variantSchema = z.object({
  size: z.string().min(1, 'Tamanho é obrigatório'),
  // Segundo eixo (cor/material) é opcional: peças únicas podem não ter.
  color: z.string().min(1).optional().nullable(),
  sku: z.string().optional(),
  price: z.number().gt(0).optional().nullable(),
  promoPrice: z.number().gt(0, 'Preço promocional deve ser maior que zero').optional().nullable(),
  stock: z.number().int().min(0, 'Estoque não pode ser negativo').default(0),
  active: z.boolean().optional().default(true),
});

export const imageSchema = z.object({
  url: z.string().min(1, 'URL da imagem é obrigatória'),
  key: z.string().optional(),
  alt: z.string().optional(),
  order: z.number().int().optional(),
});

export const createProductSchema = z
  .object({
    name: z.string().min(1, 'Nome é obrigatório'),
    slug: z.string().min(1).optional(),
    description: z.string().optional().nullable(),
    basePrice: z.number().gt(0, 'Preço deve ser maior que zero'),
    promoPrice: z.number().gt(0, 'Preço promocional deve ser maior que zero').optional().nullable(),
    active: z.boolean().optional().default(true),
    featured: z.boolean().optional(),
    priceOnRequest: z.boolean().optional(),
    collectionId: z.number().int().positive().nullable().optional(),
    customStyle: z.unknown().optional(),
    tags: z.array(z.string()).optional(),
    variants: z.array(variantSchema).optional(),
    images: z.array(imageSchema).optional(),
  })
  .refine((data) => data.promoPrice == null || data.promoPrice < data.basePrice, {
    message: 'Preço promocional deve ser menor que o preço base',
    path: ['promoPrice'],
  });

export const updateProductSchema = z
  .object({
    name: z.string().min(1).optional(),
    slug: z.string().min(1).optional(),
    description: z.string().optional().nullable(),
    basePrice: z.number().gt(0).optional(),
    promoPrice: z.number().gt(0, 'Preço promocional deve ser maior que zero').optional().nullable(),
    active: z.boolean().optional(),
    featured: z.boolean().optional(),
    priceOnRequest: z.boolean().optional(),
    collectionId: z.number().int().positive().nullable().optional(),
    customStyle: z.unknown().optional(),
    tags: z.array(z.string()).optional(),
    // Título da galeria de conteúdo da PDP (null limpa; '' também vira sem título).
    galleryTitle: z.string().max(120).optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Nenhum campo para atualizar',
  });

// ================== GALERIA DE CONTEÚDO (PDP) ==================
// Atualização parcial de um item da galeria (legenda / alt / ativo / ordem).
export const updateGalleryItemSchema = z
  .object({
    caption: z.string().max(300).optional().nullable(),
    alt: z.string().max(200).optional().nullable(),
    active: z.boolean().optional(),
    order: z.number().int().optional(),
    // Só surte efeito em itens type='instagram' (oculta a legenda no embed).
    hideCaption: z.boolean().optional(),
    // Só type='instagram': 'embed' (post interativo) | 'thumbnail' (só a capa).
    displayMode: z.enum(['embed', 'thumbnail']).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Nenhum campo para atualizar',
  });

// Reordenação: lista de ids na ordem desejada (o service aplica order = índice).
export const reorderGalleryItemsSchema = z.object({
  orderedIds: z.array(z.number().int().positive()).max(100, 'Máximo de 100 itens na galeria'),
});

// Adiciona um post do Instagram à galeria (link público de /p/, /reel/ ou /tv/).
// Aceita tanto a forma curta (instagram.com/p/<code>) quanto a com usuário no
// caminho (instagram.com/<usuario>/p/<code>), além de /reel/, /reels/ e /tv/.
export const instagramItemSchema = z.object({
  url: z
    .string()
    .regex(
      /^https?:\/\/(?:www\.)?instagram\.com\/(?:[A-Za-z0-9._]+\/)?(?:p|reel|reels|tv)\/[\w-]+/i,
      'Informe o link de um post do Instagram (/p/, /reel/ ou /tv/)'
    ),
  caption: z.string().max(300).optional().nullable(),
  // Oculta a legenda no embed (param `hidecaption` do oEmbed). Default: true.
  hideCaption: z.boolean().optional().default(true),
  // 'embed' (post interativo) | 'thumbnail' (só a imagem de capa). Default: embed.
  displayMode: z.enum(['embed', 'thumbnail']).optional().default('embed'),
});

// Define a lista de produtos relacionados (curadoria manual) de um produto.
// Aceita ids inteiros positivos; o service deduplica, remove o próprio id e
// valida a existência. Lista vazia = limpar as relações manuais.
export const setRelatedProductsSchema = z.object({
  relatedIds: z.array(z.number().int().positive()).max(50, 'Máximo de 50 produtos relacionados'),
});

// ================== VITRINE / HOME ==================
// Botão (CTA) do hero. variant controla o estilo no frontend.
const heroCtaSchema = z.object({
  label: z.string().min(1, 'Texto do botão é obrigatório'),
  href: z.string().min(1, 'Link do botão é obrigatório'),
  variant: z.enum(['default', 'outline']).optional().default('default'),
});

// Atualização da configuração da vitrine (registro único id = 1). Todos os
// campos são opcionais (atualização parcial); nulos limpam o campo e a Home
// cai no valor padrão.
export const updateHomeSettingsSchema = z
  .object({
    heroTitle: z.string().optional().nullable(),
    heroSubtitle: z.string().optional().nullable(),
    heroCtas: z.array(heroCtaSchema).max(4, 'Máximo de 4 botões').optional().nullable(),
    heroProductId: z.number().int().positive().nullable().optional(),
    heroImageId: z.number().int().positive().nullable().optional(),
    highlightProductIds: z
      .array(z.number().int().positive())
      .max(12, 'Máximo de 12 destaques')
      .optional()
      .nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Nenhum campo para atualizar',
  });
export type UpdateHomeSettingsInput = z.infer<typeof updateHomeSettingsSchema>;

// ================== COLEÇÕES ==================
export const createCollectionSchema = z.object({
  title: z.string().min(1, 'Título é obrigatório'),
  // Slug opcional: gerado a partir do título quando ausente.
  slug: z.string().min(1).optional(),
  subtitle: z.string().optional().nullable(),
  accent: z.enum(['blue', 'red']).optional().default('blue'),
  sortOrder: z.number().int().optional().default(0),
  active: z.boolean().optional().default(true),
});

export const updateCollectionSchema = z
  .object({
    title: z.string().min(1).optional(),
    slug: z.string().min(1).optional(),
    subtitle: z.string().optional().nullable(),
    accent: z.enum(['blue', 'red']).optional(),
    sortOrder: z.number().int().optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Nenhum campo para atualizar',
  });

export const createVariantSchema = variantSchema;
export const updateVariantSchema = z
  .object({
    size: z.string().min(1).optional(),
    color: z.string().min(1).optional().nullable(),
    sku: z.string().optional(),
    price: z.number().gt(0).optional().nullable(),
    promoPrice: z.number().gt(0, 'Preço promocional deve ser maior que zero').optional().nullable(),
    stock: z.number().int().min(0, 'Estoque não pode ser negativo').optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Nenhum campo para atualizar',
  });

// ================== PROMOÇÕES (módulo configurável) ==================
export const createPromotionSchema = z
  .object({
    name: z.string().min(1, 'Nome é obrigatório'),
    description: z.string().optional().nullable(),
    discountType: z.enum(DISCOUNT_TYPES),
    discountValue: z.number().gt(0, 'Valor do desconto deve ser maior que zero'),
    scope: z.enum(PROMOTION_SCOPES),
    // Datas ISO opcionais (janela de vigência). Bound nulo = aberto nessa ponta.
    startsAt: z.iso.datetime({ message: 'Data de início inválida' }).optional().nullable(),
    endsAt: z.iso.datetime({ message: 'Data de término inválida' }).optional().nullable(),
    active: z.boolean().optional().default(true),
    priority: z.number().int().optional().default(0),
    productIds: z.array(z.number().int().positive()).optional(),
    collectionIds: z.array(z.number().int().positive()).optional(),
  })
  .refine((d) => d.discountType !== 'percent' || d.discountValue <= 100, {
    message: 'Percentual deve ser no máximo 100',
    path: ['discountValue'],
  })
  .refine((d) => d.scope !== 'product' || (d.productIds?.length ?? 0) > 0, {
    message: 'Selecione ao menos um produto',
    path: ['productIds'],
  })
  .refine((d) => d.scope !== 'collection' || (d.collectionIds?.length ?? 0) > 0, {
    message: 'Selecione ao menos uma coleção',
    path: ['collectionIds'],
  })
  .refine((d) => !d.startsAt || !d.endsAt || new Date(d.endsAt) > new Date(d.startsAt), {
    message: 'Término deve ser após o início',
    path: ['endsAt'],
  });

// PUT substitui a promoção por inteiro (o form envia todos os campos).
export const updatePromotionSchema = createPromotionSchema;

// ================== CHECKOUT / PEDIDOS ==================
export const addressSchema = z.object({
  cep: z.string().min(8).max(10),
  street: z.string().min(1, 'Logradouro é obrigatório'),
  number: z.string().min(1, 'Número é obrigatório'),
  complement: z.string().optional(),
  district: z.string().min(1, 'Bairro é obrigatório'),
  city: z.string().min(1, 'Cidade é obrigatória'),
  state: z.string().length(2, 'UF deve ter 2 letras'),
});

export const checkoutItemSchema = z.object({
  variantId: z.number().int().positive('Variante inválida'),
  // Teto por linha: o estoque real ainda limita de fato, mas o cap evita payloads
  // absurdos e overflow no cálculo de total.
  quantity: z
    .number()
    .int()
    .positive('Quantidade deve ser positiva')
    .max(100, 'Quantidade máxima por item é 100'),
});

export const createOrderSchema = z
  .object({
    items: z
      .array(checkoutItemSchema)
      .nonempty('O carrinho não pode estar vazio')
      .max(50, 'Máximo de 50 itens por pedido'),
    customer: z.object({
      name: z.string().min(1, 'Nome é obrigatório'),
      email: z.email('E-mail inválido'),
      phone: z.string().optional(),
    }),
    // Modalidade de entrega: entrega exige endereço; retirada dispensa (sem custo).
    deliveryMethod: z.enum(['entrega', 'retirada']).optional().default('entrega'),
    shippingAddress: addressSchema.optional(),
    shippingFee: z.number().min(0).optional().default(0),
    notes: z.string().optional(),
  })
  .refine((data) => data.deliveryMethod === 'retirada' || data.shippingAddress != null, {
    message: 'Endereço de entrega é obrigatório',
    path: ['shippingAddress'],
  });

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
});

// ================== EXPORTS ==================
export const exportRequestSchema = z.object({
  format: z.enum(['csv', 'xlsx', 'json', 'pdf']).optional().default('csv'),
  filters: z
    .object({
      status: z.enum(ORDER_STATUSES).optional(),
      startDate: z.iso.datetime({ message: 'Data de início inválida' }).optional(),
      endDate: z.iso.datetime({ message: 'Data de término inválida' }).optional(),
    })
    .optional(),
});

// ================== ADMIN ==================
export const createUserAdminSchema = z.object({
  email: z.email('Email inválido'),
  password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
  name: z.string().min(1, 'Nome é obrigatório'),
  roleIds: z.array(z.number().int().positive()).optional(),
});

export const updateUserAdminSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.email().optional(),
  role: z.string().optional(),
  roleIds: z.array(z.number().int().positive()).optional(),
  active: z.boolean().optional(),
});

export const createRoleSchema = z.object({
  name: z.string().min(1, 'Nome da role é obrigatório'),
  description: z.string().optional(),
  permissionIds: z.array(z.number().int().positive()).optional(),
});

export const updateRoleSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  permissionIds: z.array(z.number().int().positive()).optional(),
});
