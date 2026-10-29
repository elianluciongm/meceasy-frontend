import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerQuantidade, mostrarQuantidade } from '../src/services/quantidades.js';

test('quantidades fracionadas aceitam vírgula e totalizam corretamente', () => {
  assert.equal(lerQuantidade('3,5') * 50, 175);
  assert.equal(lerQuantidade('0,125'), 0.125);
  assert.equal(mostrarQuantidade(3.5), '3,5');
  assert.equal(mostrarQuantidade('3.500'), '3,5');
  assert.equal(mostrarQuantidade('0.125'), '0,125');
  assert.equal(mostrarQuantidade('2.000'), '2');
  assert.equal(mostrarQuantidade('3500.000'), '3.500');
});
test('quantidades inválidas não são convertidas silenciosamente', () => {
  for (const v of ['', '0', '-1', '3,5001', '1e3']) assert.ok(Number.isNaN(lerQuantidade(v)));
  assert.equal(lerQuantidade('0', true), 0);
});
