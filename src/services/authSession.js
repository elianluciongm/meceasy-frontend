// O painel interno só é renovado quando existe atividade real do usuário.
// A autenticação do cliente usa outro armazenamento e não sofre esse limite.
export const EVENTO_SESSAO_ALTERADA = "meceasy:sessao-alterada";
export const EVENTO_ATIVIDADE_ADMIN = "meceasy:atividade-admin";
export const LIMITE_INATIVIDADE_MS = 8 * 60 * 60 * 1000;
export const CHAVE_ULTIMA_ATIVIDADE = "adminUltimaAtividade";
const MARGEM_EXPIRACAO_MS = 30_000;
const INTERVALO_REGISTRO_MS = 15_000;

function payloadToken(token) {
    try {
        if (typeof token !== "string") return null;
        const partes = token.split(".");
        if (partes.length !== 3 || !partes[1]) return null;
        const base64 = partes[1].replace(/-/g, "+").replace(/_/g, "/");
        return JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
    } catch { return null; }
}

export function obterExpiracaoToken(token) {
    const exp = Number(payloadToken(token)?.exp) * 1000;
    return Number.isFinite(exp) && exp > 0 ? exp : null;
}

export function tokenExpirado(token, agora = Date.now()) {
    const exp = obterExpiracaoToken(token);
    return exp === null || exp <= agora + MARGEM_EXPIRACAO_MS;
}

export function ultimaAtividadeAdmin(token = localStorage.getItem("token")) {
    const salvo = Number(localStorage.getItem(CHAVE_ULTIMA_ATIVIDADE));
    const inicioToken = Number(payloadToken(token)?.iat) * 1000;
    const inicio = Number.isFinite(inicioToken) && inicioToken > 0 ? inicioToken : 0;
    // Para tokens antigos sem registro, não presumir que ficaram ativos.
    if (Number.isFinite(salvo) && salvo > 0) return salvo;
    return inicio;
}

export function adminInativo(token, agora = Date.now()) {
    const ultima = ultimaAtividadeAdmin(token);
    return !ultima || ultima > agora + 60_000 || agora - ultima >= LIMITE_INATIVIDADE_MS;
}

export function registrarAtividadeAdmin(agora = Date.now()) {
    const token = localStorage.getItem("token");
    if (!token || tokenExpirado(token, agora) || adminInativo(token, agora)) return false;
    const ultima = Number(localStorage.getItem(CHAVE_ULTIMA_ATIVIDADE)) || 0;
    if (agora - ultima < INTERVALO_REGISTRO_MS) return false;
    localStorage.setItem(CHAVE_ULTIMA_ATIVIDADE, String(agora));
    window.dispatchEvent(new Event(EVENTO_ATIVIDADE_ADMIN));
    return true;
}

export function limparSessao(tokenEsperado = null) {
    const atual = localStorage.getItem("token");
    if (tokenEsperado !== null && atual !== tokenEsperado) return false;
    const existia = atual !== null || localStorage.getItem("usuario") !== null;
    localStorage.removeItem("token");
    localStorage.removeItem("usuario");
    localStorage.removeItem(CHAVE_ULTIMA_ATIVIDADE);
    if (existia) window.dispatchEvent(new Event(EVENTO_SESSAO_ALTERADA));
    return true;
}

export function lerSessaoSalva() {
    const token = localStorage.getItem("token");
    const usuarioJson = localStorage.getItem("usuario");
    let usuario = null;
    try { usuario = usuarioJson ? JSON.parse(usuarioJson) : null; } catch { /* storage antigo */ }
    if (!token || !usuario || typeof usuario !== "object" || !usuario.perfil ||
        tokenExpirado(token) || adminInativo(token)) {
        if (token || usuarioJson) limparSessao();
        return { token: null, usuario: null };
    }
    return { token, usuario };
}

export function salvarSessao(token, usuario, tokenEsperado = null) {
    if (tokenEsperado !== null && localStorage.getItem("token") !== tokenEsperado) return false;
    localStorage.setItem("usuario", JSON.stringify(usuario));
    if (tokenEsperado === null) localStorage.setItem(CHAVE_ULTIMA_ATIVIDADE, String(Date.now()));
    localStorage.setItem("token", token);
    window.dispatchEvent(new Event(EVENTO_SESSAO_ALTERADA));
    return true;
}

export function tempoAteExpiracao(token) {
    const exp = obterExpiracaoToken(token);
    return exp === null ? 0 : Math.max(0, exp - Date.now() - MARGEM_EXPIRACAO_MS);
}

export function deveRenovarToken(token, agora = Date.now()) {
    const exp = obterExpiracaoToken(token);
    const ultima = ultimaAtividadeAdmin(token);
    // Renovação após metade das 8h, apenas se houve atividade recente (sem polling).
    return Boolean(exp && exp - agora < 4 * 60 * 60 * 1000 &&
        exp > agora + MARGEM_EXPIRACAO_MS && !adminInativo(token, agora) &&
        agora - ultima < 15 * 60 * 1000);
}

export function tratarFalhaAutenticacao(status, tokenDaRequisicao) {
    if (status !== 401 || !tokenDaRequisicao) return false;
    return limparSessao(tokenDaRequisicao);
}
