import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeEffectivePrice, applyDiscount } from './pricing.js';

test('sem promoção: effective = regular, sem desconto', () => {
  const r = computeEffectivePrice({ basePrice: 100 });
  assert.equal(r.regularPrice, 100);
  assert.equal(r.effectivePrice, 100);
  assert.equal(r.onSale, false);
  assert.equal(r.discountPercent, 0);
  assert.equal(r.appliedSource, 'none');
  assert.equal(r.appliedPromotionId, null);
});

test('promoPrice do produto gera De/Por (source manual)', () => {
  const r = computeEffectivePrice({ basePrice: 100, promoPrice: 80 });
  assert.equal(r.effectivePrice, 80);
  assert.equal(r.onSale, true);
  assert.equal(r.discountPercent, 20);
  assert.equal(r.appliedSource, 'manual');
});

test('variante usa seu próprio price como regular', () => {
  const r = computeEffectivePrice({ basePrice: 100 }, { price: 120 });
  assert.equal(r.regularPrice, 120);
  assert.equal(r.onSale, false);
});

test('promoPrice da variante tem precedência sobre o do produto', () => {
  const r = computeEffectivePrice({ basePrice: 100, promoPrice: 90 }, { promoPrice: 70 });
  assert.equal(r.effectivePrice, 70);
  assert.equal(r.discountPercent, 30);
});

test('promo >= regular é ignorada', () => {
  const r = computeEffectivePrice({ basePrice: 100, promoPrice: 100 });
  assert.equal(r.onSale, false);
});

test('priceOnRequest nunca entra em promoção', () => {
  const r = computeEffectivePrice({ basePrice: 100, promoPrice: 50, priceOnRequest: true }, null, [
    { price: 40, source: 'promotion', promotionId: 1 },
  ]);
  assert.equal(r.effectivePrice, 100);
  assert.equal(r.onSale, false);
});

test('candidato de promoção vence o campo manual se for menor', () => {
  const r = computeEffectivePrice({ basePrice: 100, promoPrice: 90 }, null, [
    { price: 60, source: 'promotion', promotionId: 7 },
  ]);
  assert.equal(r.effectivePrice, 60);
  assert.equal(r.appliedSource, 'promotion');
  assert.equal(r.appliedPromotionId, 7);
});

test('campo manual vence se for menor que a promoção', () => {
  const r = computeEffectivePrice({ basePrice: 100, promoPrice: 50 }, null, [
    { price: 70, source: 'promotion', promotionId: 7 },
  ]);
  assert.equal(r.effectivePrice, 50);
  assert.equal(r.appliedSource, 'manual');
  assert.equal(r.appliedPromotionId, null);
});

test('entre duas promoções, a de menor preço vence', () => {
  const r = computeEffectivePrice({ basePrice: 100 }, null, [
    { price: 80, source: 'promotion', promotionId: 1 },
    { price: 65, source: 'promotion', promotionId: 2 },
  ]);
  assert.equal(r.effectivePrice, 65);
  assert.equal(r.appliedPromotionId, 2);
});

test('applyDiscount: percentual', () => {
  assert.equal(applyDiscount(100, 'percent', 20), 80);
  assert.equal(applyDiscount(89.9, 'percent', 25), 67.43);
});

test('applyDiscount: valor fixo', () => {
  assert.equal(applyDiscount(100, 'fixed', 30), 70);
});

test('applyDiscount: preço final', () => {
  assert.equal(applyDiscount(100, 'final_price', 59.9), 59.9);
});
