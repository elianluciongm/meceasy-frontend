// Sessão dos usuários internos (independente do token da área do cliente).
// O frontend interpreta apenas a expiração; a assinatura continua sendo validada pelo backend.
export const EVENTO_SESSAO_ALTERADA = "meceasy:sessao-alterada";
const MARGEM_EXPIRACAO_MS = 30_000;

export function obterExpiracaoToken(token) {
    try {
        if (typeof token !== "string") return null;
        const partes = token.split(".");
        if (partes.length !== 3 || !partes[1]) return null;
        const base64 = partes[1].replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
        const expiracao = Number(payload.exp) * 1000;
        return Number.isFinite(expiracao) && expiracao > 0 ? expiracao : null;
    } catch {
        return null;
    }
}

export function tokenExpirado(token, agora = Date.now()) {
    const expiracao = obterExpiracaoToken(token);
    return expiracao === null || expiracao <= agora + MARGEM_EXPIRACAO_MS;
}

export function limparSessao(tokenEsperado = null) {
    const tokenAtual = localStorage.getItem("token");
    // Uma resposta atrasada de uma sessão antiga não pode derrubar um login novo.
    if (tokenEsperado !== null && tokenAtual !== tokenEsperado) return false;

    const tinhaSessao = tokenAtual !== null || localStorage.getItem("usuario") !== null;
    localStorage.removeItem("token");
    localStorage.removeItem("usuario");
    if (tinhaSessao) window.dispatchEvent(new Event(EVENTO_SESSAO_ALTERADA));
    return true;
}

export function lerSessaoSalva() {
    const token = localStorage.getItem("token");
    const usuarioSalvo = localStorage.getItem("usuario");
    let usuario = null;

    try {
        usuario = usuarioSalvo ? JSON.parse(usuarioSalvo) : null;
    } catch {
        // Um localStorage antigo/corrompido não deve impedir o aplicativo de iniciar.
    }

    if (!token || !usuario || typeof usuario !== "object" || !usuario.perfil || tokenExpirado(token)) {
        if (token || usuarioSalvo) limparSessao();
        return { token: null, usuario: null };
    }
    return { token, usuario };
}

export function salvarSessao(token, usuario) {
    localStorage.setItem("usuario", JSON.stringify(usuario));
    localStorage.setItem("token", token);
    window.dispatchEvent(new Event(EVENTO_SESSAO_ALTERADA));
}

export function tempoAteExpiracao(token) {
    const expiracao = obterExpiracaoToken(token);
    return expiracao === null ? 0 : Math.max(0, expiracao - Date.now() - MARGEM_EXPIRACAO_MS);
}

// Encerramento por 401 apenas quando uma requisição autenticada usou o token atual.
export function tratarFalhaAutenticacao(status, tokenDaRequisicao) {
    if (status !== 401 || !tokenDaRequisicao) return false;
    return limparSessao(tokenDaRequisicao);
}
