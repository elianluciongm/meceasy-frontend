import test from 'node:test';
import assert from 'node:assert/strict';
import { categoriaOs, contarOs } from '../src/pages/Dashboard/dashboardOs.js';

test('ordens abertas incluem OS pendente, aberta e em andamento', () => {
    const r = contarOs([
        {status:'PENDENTE'}, {status:'ABERTA'}, {status:'EM_ANDAMENTO'},
        {status:'CONCLUIDA'}, {status:'ENCERRADA'}, {status:'CANCELADA'},
    ]);
    assert.equal(r.abertas,3);
    assert.equal(r.aguardando,2);
    assert.equal(r.andamento,1);
    assert.equal(r.finalizada,2);
    assert.equal(r.cancelada,1);
    assert.equal(r.aguardando+r.andamento+r.finalizada+r.cancelada,6);
});
test('normaliza status históricos de OS', () => {
    assert.equal(categoriaOs('em andamento'), 'andamento');
    assert.equal(categoriaOs('concluída'), 'finalizada');
    assert.equal(categoriaOs('ENCERRADA'), 'finalizada');
});
