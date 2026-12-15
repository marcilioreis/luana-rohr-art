import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidTransition, isReopening } from './orders.transitions.js';

test('fluxo normal permite avançar e cancelar em cada etapa', () => {
  assert.equal(isValidTransition('aguardando_pagamento', 'pago'), true);
  assert.equal(isValidTransition('pago', 'enviado'), true);
  assert.equal(isValidTransition('enviado', 'entregue'), true);
  assert.equal(isValidTransition('aguardando_pagamento', 'cancelado'), true);
  assert.equal(isValidTransition('pago', 'cancelado'), true);
  assert.equal(isValidTransition('enviado', 'cancelado'), true);
});

test('entregue é terminal', () => {
  assert.equal(isValidTransition('entregue', 'cancelado'), false);
  assert.equal(isValidTransition('entregue', 'pago'), false);
});

test('reabertura: cancelado volta para aguardando_pagamento ou pago', () => {
  assert.equal(isValidTransition('cancelado', 'aguardando_pagamento'), true);
  assert.equal(isValidTransition('cancelado', 'pago'), true);
});

test('reabertura não pula etapas (não vai direto para enviado/entregue)', () => {
  assert.equal(isValidTransition('cancelado', 'enviado'), false);
  assert.equal(isValidTransition('cancelado', 'entregue'), false);
});

test('isReopening só é verdadeiro ao sair de cancelado para o fluxo', () => {
  assert.equal(isReopening('cancelado', 'pago'), true);
  assert.equal(isReopening('cancelado', 'aguardando_pagamento'), true);
  assert.equal(isReopening('cancelado', 'cancelado'), false);
  assert.equal(isReopening('pago', 'enviado'), false);
  assert.equal(isReopening('aguardando_pagamento', 'pago'), false);
});
