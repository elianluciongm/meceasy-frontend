import { test } from 'node:test';import assert from 'node:assert/strict';
import { formatarCampoDataHora, itensOrcamentoAlterados } from '../src/pages/OrdensServico/datasOs.js';
test('data exibida no horário da oficina',()=>{assert.equal(formatarCampoDataHora('2026-10-21T13:45:00.000Z'),'2026-10-21T10:45');});
test('trocar preço, peça ou quantidade de orçamento aprovado exige autorização nova',()=>{
 const os={pecas_os:[{id:5,peca_id:6,quantidade:1,valor_unitario:100}],servicos_os:[]};
 assert.equal(itensOrcamentoAlterados(os,[{id:5,peca_id:6,quantidade:1,valor_unitario:100}],[]),false);
 assert.equal(itensOrcamentoAlterados(os,[{id:5,peca_id:6,quantidade:2,valor_unitario:50}],[]),true);
 assert.equal(itensOrcamentoAlterados(os,[{id:5,peca_id:7,quantidade:1,valor_unitario:100}],[]),true);
});
