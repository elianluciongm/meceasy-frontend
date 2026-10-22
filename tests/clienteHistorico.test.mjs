import test from "node:test";
import assert from "node:assert/strict";
import { filtrarHistorico, precisaAprovar, formatarDataCliente } from "../src/pages/ClientePortal/clienteHistorico.js";

const ordem = (id, status, campos = {}) => ({
    id, status, status_orcamento: "APROVADO", data_criacao: `2026-10-${id.toString().padStart(2, "0")}T14:00:00Z`,
    veiculo: { placa: "AAA1234", modelo: "Fiat Uno" },
    solicitado: "Troca de óleo", conclusao: "Troca realizada e testada", observacoes: "DIAGNÓSTICO SECRETO",
    observacao_cliente: "MENSAGEM ANTIGA NÃO PESQUISÁVEL",
    pecas_os: [], servicos_os: [], ...campos,
});

test("histórico fica do mais recente para o mais antigo e busca por OS, data e placa", () => {
    const ordens = [ordem(1, "ENCERRADA"), ordem(12, "CONCLUIDA"), ordem(7, "CONCLUIDA")];
    assert.deepEqual(filtrarHistorico(ordens, "").map((o) => o.id), [12, 7, 1]);
    assert.deepEqual(filtrarHistorico(ordens, "12/10/2026").map((o) => o.id), [12]);
    assert.deepEqual(filtrarHistorico(ordens, "AAA1234").map((o) => o.id), [12, 7, 1]);
    assert.deepEqual(filtrarHistorico(ordens, "OS 7").map((o) => o.id), [7]);
    assert.equal(formatarDataCliente(null), "Data não informada");
});

test("pesquisa aceita acentos, palavras separadas, solicitação e conclusão", () => {
    const ordens = [ordem(1, "CONCLUIDA"), ordem(2, "CONCLUIDA", { solicitado: "Verificar freio", conclusao: "Pastilha substituída" })];
    assert.deepEqual(filtrarHistorico(ordens, "oleo").map((o) => o.id), [1]);
    assert.deepEqual(filtrarHistorico(ordens, "pastilha SUBSTITUIDA").map((o) => o.id), [2]);
    assert.deepEqual(filtrarHistorico(ordens, "Fiat veiculo-nao-cadastrado").map((o) => o.id), []);
});

test("diagnósticos privados e conclusões em rascunho não são pesquisáveis", () => {
    const ordens = [ordem(3, "EM_ANDAMENTO", { conclusao: "SEGREDO RASCUNHO" }), ordem(4, "CONCLUIDA")];
    assert.equal(filtrarHistorico(ordens, "DIAGNÓSTICO SECRETO").length, 0);
    assert.equal(filtrarHistorico(ordens, "SEGREDO RASCUNHO").length, 0);
    assert.equal(filtrarHistorico(ordens, "MENSAGEM ANTIGA NÃO PESQUISÁVEL").length, 0);
    assert.equal(filtrarHistorico(ordens, "realizada").length, 1);
});

test("destaca apenas orçamentos pendentes com itens e OS aberta", () => {
    const base = ordem(4, "ABERTA", { status_orcamento: "PENDENTE", pecas_os: [{ id: 1 }] });
    assert.equal(precisaAprovar(base), true);
    assert.equal(precisaAprovar({ ...base, status: "CONCLUIDA" }), false);
    assert.equal(precisaAprovar({ ...base, status_orcamento: "APROVADO" }), false);
    assert.equal(precisaAprovar({ ...base, pecas_os: [] }), false);
});

test('orçamento complementar pendente aparece também durante o serviço', () => {
    const ordem = { status: 'EM_ANDAMENTO', status_orcamento: 'PENDENTE', pecas_os: [{id:5}], servicos_os: [] };
    assert.equal(precisaAprovar(ordem), true);
    assert.equal(precisaAprovar({ ...ordem, status_orcamento: 'REPROVADO' }), false);
});
