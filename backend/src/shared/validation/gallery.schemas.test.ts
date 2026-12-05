import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  instagramItemSchema,
  updateGalleryItemSchema,
  reorderGalleryItemsSchema,
} from './schemas.js';

test('instagramItemSchema aceita links de post, reel e tv', () => {
  for (const url of [
    'https://www.instagram.com/p/Cabc123/',
    'https://instagram.com/reel/XYZ_-9/',
    'https://www.instagram.com/reels/XYZ_-9/',
    'http://www.instagram.com/tv/abc/',
    'https://www.instagram.com/p/Cabc123/?img_index=1',
    // Forma com usuário no caminho (permalink real)
    'https://www.instagram.com/luanarohrart/p/De1as82FfkR/?img_index=2',
    'https://www.instagram.com/luanarohrart/reel/De1as82FfkR/',
  ]) {
    assert.equal(instagramItemSchema.safeParse({ url }).success, true, url);
  }
});

test('instagramItemSchema rejeita perfis e domínios estranhos', () => {
  for (const url of [
    'https://www.instagram.com/luana.rohr/', // perfil, não é post
    'https://example.com/p/abc',
    'https://facebook.com/p/abc',
    'not-a-url',
    '',
  ]) {
    assert.equal(instagramItemSchema.safeParse({ url }).success, false, url);
  }
});

test('instagramItemSchema trata caption como opcional e limita a 300', () => {
  const url = 'https://www.instagram.com/p/Cabc123/';
  assert.equal(instagramItemSchema.safeParse({ url }).success, true);
  assert.equal(instagramItemSchema.safeParse({ url, caption: 'bastidores' }).success, true);
  assert.equal(instagramItemSchema.safeParse({ url, caption: 'x'.repeat(300) }).success, true);
  assert.equal(instagramItemSchema.safeParse({ url, caption: 'x'.repeat(301) }).success, false);
});

test('instagramItemSchema: hideCaption default true e aceita false', () => {
  const url = 'https://www.instagram.com/p/Cabc123/';
  const def = instagramItemSchema.parse({ url });
  assert.equal(def.hideCaption, true);
  const explicit = instagramItemSchema.parse({ url, hideCaption: false });
  assert.equal(explicit.hideCaption, false);
});

test('updateGalleryItemSchema aceita hideCaption', () => {
  assert.equal(updateGalleryItemSchema.safeParse({ hideCaption: false }).success, true);
});

test('instagramItemSchema: displayMode default embed e aceita thumbnail', () => {
  const url = 'https://www.instagram.com/p/Cabc123/';
  assert.equal(instagramItemSchema.parse({ url }).displayMode, 'embed');
  assert.equal(
    instagramItemSchema.parse({ url, displayMode: 'thumbnail' }).displayMode,
    'thumbnail'
  );
  assert.equal(instagramItemSchema.safeParse({ url, displayMode: 'carousel' }).success, false);
});

test('updateGalleryItemSchema aceita displayMode válido e rejeita inválido', () => {
  assert.equal(updateGalleryItemSchema.safeParse({ displayMode: 'thumbnail' }).success, true);
  assert.equal(updateGalleryItemSchema.safeParse({ displayMode: 'embed' }).success, true);
  assert.equal(updateGalleryItemSchema.safeParse({ displayMode: 'x' }).success, false);
});

test('updateGalleryItemSchema exige ao menos um campo', () => {
  assert.equal(updateGalleryItemSchema.safeParse({}).success, false);
  assert.equal(updateGalleryItemSchema.safeParse({ active: false }).success, true);
  assert.equal(updateGalleryItemSchema.safeParse({ caption: null }).success, true);
  assert.equal(updateGalleryItemSchema.safeParse({ order: 3 }).success, true);
});

test('reorderGalleryItemsSchema valida ids positivos e o teto de 100', () => {
  assert.equal(reorderGalleryItemsSchema.safeParse({ orderedIds: [3, 1, 2] }).success, true);
  assert.equal(reorderGalleryItemsSchema.safeParse({ orderedIds: [] }).success, true);
  assert.equal(reorderGalleryItemsSchema.safeParse({ orderedIds: [0] }).success, false);
  assert.equal(reorderGalleryItemsSchema.safeParse({ orderedIds: [-1] }).success, false);
  assert.equal(
    reorderGalleryItemsSchema.safeParse({
      orderedIds: Array.from({ length: 101 }, (_, i) => i + 1),
    }).success,
    false
  );
});
