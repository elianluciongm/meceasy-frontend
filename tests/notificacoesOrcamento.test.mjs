import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const origem = new URL('../src/', import.meta.url);
const ler = (relativo) => readFileSync(new URL(relativo, origem), 'utf8');

test('sino está no dashboard antes de atualizar e na listagem de OS antes de nova ordem', () => {
    const dashboard = ler('pages/Dashboard/Dashboard.jsx');
    const os = ler('pages/OrdensServico/OrdensServico.jsx');
    assert.match(dashboard, /<NotificacoesOrcamento\s*\/>[\s\S]*?onClick=\{carregarDashboard\}/);
    assert.match(os, /<NotificacoesOrcamento\s*\/><button className="btn btn-primary" onClick=\{abrirNova\}/);
});

test('sino usa API autenticada, atualização em tempo real, indicador e opção de leitura', () => {
    const componente = ler('components/NotificacoesOrcamento.jsx');
    for (const texto of ['/notificacoes/orcamentos', 'useAtualizacaoTempoReal', 'aria-label', 'localStorage', 'Marcar todas como lidas', 'abrirOsId']) {
        assert.ok(componente.includes(texto), `ausente: ${texto}`);
    }
});

test('usuários têm somente opções de editar/excluir no menu contextual', () => {
    const pagina = ler('pages/Usuarios/Usuarios.jsx');
    assert.match(pagina, /MenuAcoesTabela/);
    assert.match(pagina, /rotulo: "Editar"/);
    assert.match(pagina, /rotulo: "Excluir"/);
});
