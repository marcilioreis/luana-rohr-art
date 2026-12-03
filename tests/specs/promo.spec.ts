import { test, expect } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { adminApi } from '../utis/api';

// Preço "De/Por" (FASE 1): o produto tem promoPrice; a PDP exibe o preço cheio
// riscado + o promocional + o selo de desconto, e o checkout aplica o preço
// promocional de forma server-authoritative (o cliente nunca dita o valor).
test.describe('Preço De/Por e promoção', () => {
  let api: APIRequestContext;
  let slug: string;
  let productId: number;
  let variantId: number;
  const basePrice = 200;
  const promoPrice = 150; // 25% OFF

  test.beforeAll(async () => {
    api = await adminApi();
    const res = await api.post('/api/products', {
      data: {
        name: `Promo E2E ${Date.now()}`,
        basePrice,
        promoPrice,
        active: true,
        variants: [{ size: 'Único', stock: 10, active: true }],
      },
    });
    expect(res.status()).toBe(201);
    const product = (await res.json()) as { id: number; slug: string };
    productId = product.id;
    slug = product.slug;

    const pdp = await api.get(`/api/products/${slug}`);
    const full = (await pdp.json()) as { variants: Array<{ id: number }> };
    variantId = full.variants[0].id;
  });

  test.afterAll(async () => {
    // Limpa o produto de teste do catálogo (o pedido criado permanece; o snapshot
    // do item preserva o histórico mesmo sem o produto).
    await api.delete(`/api/products/${productId}`);
    await api.dispose();
  });

  test('PDP exibe De/Por com o desconto correto', async ({ page }) => {
    await page.goto(`/produto/${slug}`);

    await expect(page.getByTestId('price-sale')).toBeVisible();
    await expect(page.getByTestId('price-regular')).toHaveText(/200,00/);
    await expect(page.getByTestId('price-current')).toHaveText(/150,00/);
    await expect(page.getByTestId('price-discount')).toHaveText('-25%');
  });

  test('checkout aplica o preço promocional (server-authoritative)', async () => {
    const res = await api.post('/api/orders', {
      data: {
        items: [{ variantId, quantity: 2 }],
        customer: { name: 'Promo Cliente', email: 'promo@e2e.com' },
        deliveryMethod: 'retirada',
      },
    });
    expect(res.status()).toBe(201);
    const order = (await res.json()) as {
      subtotal: number;
      items: Array<{ unitPrice: number; quantity: number }>;
    };

    // Subtotal e preço unitário usam o promocional, não o preço base.
    expect(order.subtotal).toBe(promoPrice * 2);
    expect(order.items[0].unitPrice).toBe(promoPrice);
    expect(order.items[0].quantity).toBe(2);
  });
});
