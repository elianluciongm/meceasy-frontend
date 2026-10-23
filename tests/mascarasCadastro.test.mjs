import test from 'node:test';
import assert from 'node:assert/strict';
import { mascaraCpfCnpj, mascaraTelefone, mascaraPlaca } from '../src/services/mascarasCadastro.js';

test('máscaras progressivas de CPF e CNPJ', () => {
  assert.equal(mascaraCpfCnpj('999999'), '999.999');
  assert.equal(mascaraCpfCnpj('12345678901'), '123.456.789-01');
  assert.equal(mascaraCpfCnpj('12345678000190'), '12.345.678/0001-90');
});
test('máscara de telefone fixo e celular com DDD', () => {
  assert.equal(mascaraTelefone('3333333333'), '(33) 3333-3333');
  assert.equal(mascaraTelefone('99999999999'), '(99) 99999-9999');
});
test('placa do veículo é normalizada', () => {
  assert.equal(mascaraPlaca('abc-1d23'), 'ABC1D23');
});
