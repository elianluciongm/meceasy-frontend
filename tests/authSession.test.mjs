import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
    EVENTO_SESSAO_ALTERADA,
    lerSessaoSalva,
    limparSessao,
    obterExpiracaoToken,
    salvarSessao,
    tempoAteExpiracao,
    tokenExpirado,
    tratarFalhaAutenticacao,
} from "../src/services/authSession.js";

const dados = new Map();
globalThis.localStorage = {
    getItem: (chave) => dados.has(chave) ? dados.get(chave) : null,
    setItem: (chave, valor) => dados.set(chave, String(valor)),
    removeItem: (chave) => dados.delete(chave),
    clear: () => dados.clear(),
};
globalThis.window = new EventTarget();

const usuario = { id: 1, nome: "Teste", perfil: "GERENTE" };
function criarToken(exp) {
    const codificar = (valor) => Buffer.from(JSON.stringify(valor)).toString("base64url");
    return `${codificar({ alg: "HS256", typ: "JWT" })}.${codificar({ exp, id: 1 })}.assinatura`;
}
const expFuturo = () => Math.floor(Date.now() / 1000) + 3600;

beforeEach(() => dados.clear());

test("lê a sessão válida armazenada, sem apagar o clienteToken", () => {
    const token = criarToken(expFuturo());
    localStorage.setItem("clienteToken", "sessao-do-cliente");
    salvarSessao(token, usuario);
    assert.deepEqual(lerSessaoSalva(), { token, usuario });
    assert.equal(localStorage.getItem("clienteToken"), "sessao-do-cliente");
    assert.equal(tokenExpirado(token), false);
    assert.ok(tempoAteExpiracao(token) > 0);
});

test("invalida na abertura um JWT expirado, removendo também o usuário fantasma", () => {
    localStorage.setItem("token", criarToken(Math.floor(Date.now() / 1000) - 60));
    localStorage.setItem("usuario", JSON.stringify(usuario));
    assert.deepEqual(lerSessaoSalva(), { token: null, usuario: null });
    assert.equal(localStorage.getItem("usuario"), null);
    assert.equal(localStorage.getItem("token"), null);
});

test("a margem de 30 segundos previne enviar token prestes a expirar", () => {
    assert.equal(tokenExpirado(criarToken(Math.floor(Date.now() / 1000) + 10)), true);
});

test("JWT inválido e JSON de usuário corrompido não derrubam a aplicação", () => {
    localStorage.setItem("token", "token-invalido");
    localStorage.setItem("usuario", "{corrompido");
    assert.equal(obterExpiracaoToken("token-invalido"), null);
    assert.deepEqual(lerSessaoSalva(), { token: null, usuario: null });
});

test("se falta o usuário ou token, não exibe layout interno", () => {
    localStorage.setItem("token", criarToken(expFuturo()));
    assert.deepEqual(lerSessaoSalva(), { token: null, usuario: null });
    assert.equal(localStorage.getItem("token"), null);
});

test("401 de requisição autenticada encerra a sessão e emite evento", () => {
    const token = criarToken(expFuturo());
    salvarSessao(token, usuario);
    let eventos = 0;
    const ouvir = () => { eventos += 1; };
    window.addEventListener(EVENTO_SESSAO_ALTERADA, ouvir);
    assert.equal(tratarFalhaAutenticacao(401, token), true);
    window.removeEventListener(EVENTO_SESSAO_ALTERADA, ouvir);
    assert.deepEqual(lerSessaoSalva(), { token: null, usuario: null });
    assert.equal(eventos, 1);
});

test("401 de login sem token e outros erros não removem uma sessão existente", () => {
    const token = criarToken(expFuturo());
    salvarSessao(token, usuario);
    assert.equal(tratarFalhaAutenticacao(401, undefined), false);
    assert.equal(tratarFalhaAutenticacao(403, token), false);
    assert.equal(localStorage.getItem("token"), token);
});

test("401 atrasado de um token antigo não desconecta a sessão nova", () => {
    const tokenAntigo = criarToken(expFuturo());
    const tokenNovo = criarToken(expFuturo() + 120);
    salvarSessao(tokenAntigo, usuario);
    salvarSessao(tokenNovo, usuario);
    assert.equal(tratarFalhaAutenticacao(401, tokenAntigo), false);
    assert.equal(limparSessao(tokenAntigo), false);
    assert.equal(localStorage.getItem("token"), tokenNovo);
});

test("8 horas sem ação humana invalidam sessão administrativa, mesmo com JWT válido", async () => {
    const { CHAVE_ULTIMA_ATIVIDADE, LIMITE_INATIVIDADE_MS, adminInativo } =
        await import("../src/services/authSession.js");
    const token = criarToken(Math.floor(Date.now() / 1000) + 10 * 3600);
    salvarSessao(token, usuario);
    const ultima = Date.now() - LIMITE_INATIVIDADE_MS - 1000;
    localStorage.setItem(CHAVE_ULTIMA_ATIVIDADE, String(ultima));
    assert.equal(adminInativo(token), true);
    assert.deepEqual(lerSessaoSalva(), { token: null, usuario: null });
});

test("atividade recente mantém painel e pode permitir renovar token após 4h", async () => {
    const { deveRenovarToken, registrarAtividadeAdmin, CHAVE_ULTIMA_ATIVIDADE } =
        await import("../src/services/authSession.js");
    const agora = Date.now();
    const token = criarToken(Math.floor((agora + 3 * 3600 * 1000) / 1000));
    salvarSessao(token, usuario);
    localStorage.setItem(CHAVE_ULTIMA_ATIVIDADE, String(agora - 20 * 60_000));
    assert.equal(deveRenovarToken(token, agora), false);
    assert.equal(registrarAtividadeAdmin(agora), true);
    assert.equal(deveRenovarToken(token, agora), true);
    assert.deepEqual(lerSessaoSalva(), { token, usuario });
});

test("resposta de renovação velha não substitui login mais recente", async () => {
    const tokenAntigo = criarToken(expFuturo());
    const tokenNovo = criarToken(expFuturo() + 7200);
    salvarSessao(tokenAntigo, usuario);
    salvarSessao(tokenNovo, usuario);
    assert.equal(salvarSessao(tokenAntigo, usuario, tokenAntigo), false);
    assert.equal(localStorage.getItem("token"), tokenNovo);
});
