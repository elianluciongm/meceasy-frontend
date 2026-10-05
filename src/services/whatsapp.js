/**
 * Números brasileiros devem ser informados com DDD (10/11 dígitos).
 * Aceita opcionalmente +55/55 no cadastro, sem acrescentar o país duas vezes.
 */
export function normalizarTelefoneWhatsApp(valor) {
    const digitos = String(valor ?? "").replace(/\D/g, "");
    const nacional = digitos.startsWith("55") && [12, 13].includes(digitos.length)
        ? digitos.slice(2)
        : digitos;
    if (![10, 11].includes(nacional.length) || nacional[0] === "0" || nacional[1] === "0") return "";
    return `55${nacional}`;
}

/** WhatsApp Web no computador, página de abertura compatível com o app no celular. */
export function montarLinkWhatsApp(telefone, mensagem, { mobile = false } = {}) {
    const numero = normalizarTelefoneWhatsApp(telefone);
    if (!numero) return "";
    const origem = mobile ? "https://api.whatsapp.com/send" : "https://web.whatsapp.com/send";
    return `${origem}?phone=${numero}&text=${encodeURIComponent(mensagem)}`;
}
