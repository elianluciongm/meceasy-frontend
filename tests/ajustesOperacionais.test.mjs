import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const base = new URL('../src/', import.meta.url);
const ler = (path) => readFileSync(new URL(path, base), 'utf8');

test('login tem limite de espera e informa erros de conexão', () => {
  const login = ler('pages/Login/Login.jsx');
  const auth = ler('context/AuthContext.jsx');
  assert.match(auth, /timeout:\s*15000/);
  assert.match(login, /ECONNABORTED/);
  assert.match(login, /Não foi possível conectar/);
  assert.match(login, /if \(carregando\) return/);
});
test('ações compactas respeitam as permissões e preservam histórico e movimentação de peças', () => {
  const clientes = ler('pages/Clientes/Clientes.jsx');
  const veiculos = ler('pages/Veiculos/Veiculos.jsx');
  const servicos = ler('pages/Servicos/Servicos.jsx');
  const pecas = ler('pages/Pecas/Pecas.jsx');
  for(const source of [clientes,veiculos,servicos,pecas]) assert.match(source,/MenuAcoesTabela/);
  assert.match(pecas, /abrirMovimentacao\(peca\)/);
  assert.match(pecas, /abrirHistorico\(peca\)/);
  assert.match(pecas, /excluirPeca\(peca.id\)/);
});
test('dashboard preserva dados quando API falha e mostra ausência de dados', () => {
  const dashboard = ler('pages/Dashboard/Dashboard.jsx');
  assert.match(dashboard, /setDados\(\(anterior\) =>/);
  assert.match(dashboard, /indisponivel.ordens \? "—"/);
  assert.match(dashboard, /contarOs\(dados.ordens\).abertas/);
});
