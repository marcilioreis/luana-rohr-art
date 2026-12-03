import { test, expect } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { adminApi } from '../utis/api';

// Módulo de promoções (FASE 2): uma promoção por escopo de PRODUTO aplica o
// desconto na PDP e no checkout, sem precisar do campo manual no produto.
// Escopo de produto (não store-wide) para não interferir em outros specs em paralelo.
test.describe('Módulo de promoções (por escopo)', () => {
  let api: APIRequestContext;
  let productId: number;
  let slug: string;
  let variantId: number;
  let promotionId: number;
  const basePrice = 300;

  test.beforeAll(async () => {
    api = await adminApi();
    const prod = await api.post('/api/products', {
      data: {
        name: `Scope E2E ${Date.now()}`,
        basePrice,
        active: true,
        variants: [{ size: 'Único', stock: 10, active: true }],
      },
    });
    expect(prod.status()).toBe(201);
    const product = (await prod.json()) as { id: number; slug: string };
    productId = product.id;
    slug = product.slug;

    const pdp = await api.get(`/api/products/${slug}`);
    variantId = ((await pdp.json()) as { variants: Array<{ id: number }> }).variants[0].id;

    const promo = await api.post('/api/promotions', {
      data: {
        name: `Promo 10% ${Date.now()}`,
        discountType: 'percent',
        discountValue: 10,
        scope: 'product',
        active: true,
        productIds: [productId],
      },
    });
    expect(promo.status()).toBe(201);
    promotionId = ((await promo.json()) as { id: number }).id;
  });

  test.afterAll(async () => {
    await api.delete(`/api/promotions/${promotionId}`);
    await api.delete(`/api/products/${productId}`);
    await api.dispose();
  });

  test('PDP reflete a promoção por escopo de produto', async ({ page }) => {
    await page.goto(`/produto/${slug}`);
    await expect(page.getByTestId('price-regular')).toHaveText(/300,00/);
    await expect(page.getByTestId('price-current')).toHaveText(/270,00/);
    await expect(page.getByTestId('price-discount')).toHaveText('-10%');
  });

  test('checkout aplica o preço da promoção (server-authoritative)', async () => {
    const res = await api.post('/api/orders', {
      data: {
        items: [{ variantId, quantity: 1 }],
        customer: { name: 'Scope Cliente', email: 'scope@e2e.com' },
        deliveryMethod: 'retirada',
      },
    });
    expect(res.status()).toBe(201);
    const order = (await res.json()) as {
      subtotal: number;
      items: Array<{ unitPrice: number }>;
    };
    expect(order.subtotal).toBe(270);
    expect(order.items[0].unitPrice).toBe(270);
  });
});
