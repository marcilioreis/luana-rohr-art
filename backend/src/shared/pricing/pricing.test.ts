import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeEffectivePrice } from './pricing.js';

test('sem promoção: effective = regular, onSale false', () => {
  const r = computeEffectivePrice({ basePrice: 100 });
  assert.deepEqual(r, {
    regularPrice: 100,
    effectivePrice: 100,
    onSale: false,
    discountPercent: 0,
  });
});

test('promoPrice do produto gera De/Por com % arredondado', () => {
  const r = computeEffectivePrice({ basePrice: 100, promoPrice: 80 });
  assert.equal(r.regularPrice, 100);
  assert.equal(r.effectivePrice, 80);
  assert.equal(r.onSale, true);
  assert.equal(r.discountPercent, 20);
});

test('variante usa seu próprio price como regular', () => {
  const r = computeEffectivePrice({ basePrice: 100 }, { price: 120 });
  assert.equal(r.regularPrice, 120);
  assert.equal(r.effectivePrice, 120);
  assert.equal(r.onSale, false);
});

test('promoPrice da variante tem precedência sobre o do produto', () => {
  const r = computeEffectivePrice({ basePrice: 100, promoPrice: 90 }, { promoPrice: 70 });
  assert.equal(r.effectivePrice, 70);
  assert.equal(r.discountPercent, 30);
});

test('promo >= regular é ignorada (não vira "aumento")', () => {
  const r = computeEffectivePrice({ basePrice: 100, promoPrice: 100 });
  assert.equal(r.effectivePrice, 100);
  assert.equal(r.onSale, false);
});

test('promo <= 0 é ignorada', () => {
  const r = computeEffectivePrice({ basePrice: 100, promoPrice: 0 });
  assert.equal(r.effectivePrice, 100);
  assert.equal(r.onSale, false);
});

test('priceOnRequest nunca entra em promoção', () => {
  const r = computeEffectivePrice({ basePrice: 100, promoPrice: 50, priceOnRequest: true });
  assert.equal(r.effectivePrice, 100);
  assert.equal(r.onSale, false);
  assert.equal(r.discountPercent, 0);
});

test('variante sem promoPrice cai no promoPrice do produto', () => {
  const r = computeEffectivePrice(
    { basePrice: 100, promoPrice: 75 },
    { price: null, promoPrice: null }
  );
  assert.equal(r.effectivePrice, 75);
});
