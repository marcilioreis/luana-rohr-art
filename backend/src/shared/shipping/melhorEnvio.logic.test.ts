import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickCheapest, buildProducts } from './melhorEnvio.logic.js';

test('pickCheapest escolhe a opção mais barata válida', () => {
  const services = [
    { name: 'SEDEX', price: '35.90', delivery_time: 2, company: { name: 'Correios' } },
    { name: 'PAC', price: '22.50', delivery_time: 6, company: { name: 'Correios' } },
    { name: '.Package', price: '28.00', delivery_time: 4, company: { name: 'Jadlog' } },
  ];
  const best = pickCheapest(services);
  assert.deepEqual(best, {
    fee: 22.5,
    carrier: 'Correios',
    service: 'PAC',
    deliveryDays: 6,
  });
});

test('pickCheapest ignora serviços com erro ou sem preço', () => {
  const services = [
    { name: 'SEDEX', error: 'Dimensões inválidas', company: { name: 'Correios' } },
    { name: 'PAC', price: '0', company: { name: 'Correios' } }, // preço 0 → inválido
    { name: '.Package', price: '19.90', delivery_time: 5, company: { name: 'Jadlog' } },
  ];
  const best = pickCheapest(services);
  assert.equal(best?.fee, 19.9);
  assert.equal(best?.carrier, 'Jadlog');
});

test('pickCheapest prefere custom_price quando presente', () => {
  const best = pickCheapest([
    { name: 'PAC', price: '30.00', custom_price: '24.00', company: { name: 'Correios' } },
  ]);
  assert.equal(best?.fee, 24);
});

test('pickCheapest retorna null para entrada vazia, não-array ou sem opção válida', () => {
  assert.equal(pickCheapest([]), null);
  assert.equal(pickCheapest(null), null);
  assert.equal(pickCheapest({ foo: 'bar' }), null);
  assert.equal(pickCheapest([{ error: 'x' }]), null);
});

test('buildProducts escala peso/altura pela quantidade', () => {
  const dims = { itemWeightKg: 0.3, widthCm: 20, heightCm: 4, lengthCm: 30 };
  const [p1] = buildProducts(1, 100, dims);
  assert.equal(p1.weight, 0.3);
  assert.equal(p1.height, 4);
  assert.equal(p1.insurance_value, 100);

  const [p3] = buildProducts(3, 0, dims);
  assert.equal(p3.weight, 0.9);
  assert.equal(p3.height, 12);
  assert.equal(p3.insurance_value, 0);
});
