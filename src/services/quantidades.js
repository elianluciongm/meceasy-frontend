// Entrada brasileira de quantidade fracionada: "3,5" = 3.5; máximo de três casas.
export function lerQuantidade(valor, permitirZero = false) {
    const texto = String(valor ?? "").trim().replace(",", ".");
    if (!/^\d+(?:\.\d{1,3})?$/.test(texto)) return NaN;
    const numero = Number(texto);
    return Number.isFinite(numero) && (permitirZero ? numero >= 0 : numero > 0) && numero <= 999999999 ? numero : NaN;
}
export function mostrarQuantidade(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}
