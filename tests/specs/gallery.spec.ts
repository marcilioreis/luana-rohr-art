import { test, expect } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { adminApi } from '../utis/api';

// Galeria de conteúdo da PDP: seção editorial exibida entre as infos do produto
// e os relacionados, que SÓ aparece quando há item ativo. Cobrimos o fluxo de
// IMAGEM (upload → storage local/R2); o Instagram é evitado de propósito, pois
// o oEmbed bate na API real da Meta (rede) e deixaria o E2E flaky.

// PNG 1x1 transparente (base64) usado no upload.
const PNG_1x1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

test.describe('Galeria de conteúdo da PDP', () => {
  let api: APIRequestContext;
  let withId: number;
  let withSlug: string;
  let withoutId: number;
  let withoutSlug: string;

  test.beforeAll(async () => {
    api = await adminApi();

    // Produto COM item de galeria (+ título da seção via update, pois galleryTitle
    // só é aceito no PUT, não na criação).
    const a = await api.post('/api/products', {
      data: {
        name: `Galeria E2E ${Date.now()}`,
        basePrice: 100,
        active: true,
        variants: [{ size: 'Único', stock: 5, active: true }],
      },
    });
    expect(a.status()).toBe(201);
    const pa = (await a.json()) as { id: number; slug: string };
    withId = pa.id;
    withSlug = pa.slug;

    const title = await api.put(`/api/products/${withId}`, {
      data: { galleryTitle: 'Nos detalhes' },
    });
    expect(title.status()).toBe(200);

    const up = await api.post(`/api/products/${withId}/gallery/images`, {
      data: {
        fileName: 'g.png',
        contentBase64: PNG_1x1,
        mimeType: 'image/png',
        caption: 'Detalhe da estampa',
      },
    });
    expect(up.status()).toBe(201);

    // Produto SEM itens de galeria.
    const b = await api.post('/api/products', {
      data: {
        name: `Sem galeria E2E ${Date.now()}`,
        basePrice: 100,
        active: true,
        variants: [{ size: 'Único', stock: 5, active: true }],
      },
    });
    expect(b.status()).toBe(201);
    const pb = (await b.json()) as { id: number; slug: string };
    withoutId = pb.id;
    withoutSlug = pb.slug;
  });

  test.afterAll(async () => {
    await api.delete(`/api/products/${withId}`);
    await api.delete(`/api/products/${withoutId}`);
    await api.dispose();
  });

  test('exibe a seção com a imagem e o título quando há item ativo', async ({ page }) => {
    await page.goto(`/produto/${withSlug}`);
    const grid = page.getByTestId('content-gallery-grid');
    await expect(grid).toBeVisible();
    await expect(grid.locator('img')).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Nos detalhes' })).toBeVisible();
  });

  test('oculta a seção quando o produto não tem itens', async ({ page }) => {
    await page.goto(`/produto/${withoutSlug}`);
    // A PDP carregou (botão de carrinho presente), mas sem a seção de galeria.
    await expect(page.getByTestId('add-to-cart')).toBeVisible();
    await expect(page.getByTestId('content-gallery-grid')).toHaveCount(0);
  });

  test('a seção some quando o único item é desativado', async ({ page }) => {
    const list = await api.get(`/api/products/manage/${withId}/gallery`);
    expect(list.status()).toBe(200);
    const items = (await list.json()) as Array<{ id: number }>;
    const itemId = items[0].id;

    const off = await api.patch(`/api/products/gallery/${itemId}`, {
      data: { active: false },
    });
    expect(off.status()).toBe(200);

    await page.goto(`/produto/${withSlug}`);
    await expect(page.getByTestId('add-to-cart')).toBeVisible();
    await expect(page.getByTestId('content-gallery-grid')).toHaveCount(0);

    // Reativa (não deixa efeito colateral entre reruns do mesmo worker).
    const on = await api.patch(`/api/products/gallery/${itemId}`, {
      data: { active: true },
    });
    expect(on.status()).toBe(200);
  });
});
