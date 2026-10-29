import { test } from 'node:test';
import assert from 'node:assert/strict';
import { incluirPecaNoOrcamento } from '../src/pages/OrdensServico/pecasOrcamento.js';

const base = { manual: false, peca_id: 10, quantidade: 3.5, valor_unitario: 50, id: 32 };
function incluir(itens, nova, resto = 6.5, reservada = 3.5) {
    return incluirPecaNoOrcamento({ itens, novaPeca: nova, estoqueDisponivel: resto, quantidadeJaReservada: reservada });
}

test('peça já lançada na OS acumula 3,5 + 1 sem duplicar nem perder o ID', () => {
    const resultado = incluir([base], { ...base, id: undefined, quantidade: '1' });
    assert.equal(resultado.erro, undefined);
    assert.equal(resultado.somado, true);
    assert.equal(resultado.itens.length, 1);
    assert.equal(resultado.itens[0].id, 32);
    assert.equal(resultado.itens[0].quantidade, 4.5);
    assert.equal(resultado.itens[0].quantidade * resultado.itens[0].valor_unitario, 225);
});

test('peça nova acumula corretamente 0,125 + 0,375 e respeita estoque', () => {
    const item = { manual: false, peca_id: 10, quantidade: 0.125, valor_unitario: 50 };
    const resultado = incluir([item], { ...item, quantidade: '0,375' }, 1, 0);
    assert.equal(resultado.itens[0].quantidade, 0.5);
    assert.equal(resultado.itens[0].quantidade * 50, 25);
    const semEstoque = incluir([item], { ...item, quantidade: '1' }, 1, 0);
    assert.match(semEstoque.erro, /Estoque insuficiente/);
});

test('quantidade liberada pela OS persistida entra no limite disponível', () => {
    assert.ok(incluir([base], { ...base, quantidade: '6,5' }).itens); // total 10, estoque 6,5 + reserva 3,5
    assert.match(incluir([base], { ...base, quantidade: '6,501' }).erro, /Estoque insuficiente/);
});

test('preço diferente não reprecifica silenciosamente os itens anteriores', () => {
    const resultado = incluir([base], { ...base, valor_unitario: 60, quantidade: 1 });
    assert.match(resultado.erro, /mesmo preço/);
});

test('compra direta repetida soma pela descrição sem criar nova linha', () => {
    const item = { id: 90, manual: true, peca_id: 77, descricao_manual: 'Óleo 5W30', quantidade: 3.5, valor_unitario: 50 };
    const resultado = incluirPecaNoOrcamento({ itens: [item], novaPeca: { manual: true, peca_id: null, descricao_manual: ' óleo 5w30 ', quantidade: '1', valor_unitario: 50 } });
    assert.equal(resultado.itens.length, 1);
    assert.equal(resultado.itens[0].id, 90);
    assert.equal(resultado.itens[0].quantidade, 4.5);
});
