/**
 * log_os.data e log_peca.data são TIMESTAMP WITHOUT TIME ZONE.
 * O servidor grava a hora civil da oficina (America/Sao_Paulo).
 * Não passar por new Date().toLocaleString(): o navegador interpretaria a
 * hora sem fuso como UTC e aplicaria -3h novamente no Brasil.
 */
export function formatarHorarioLog(valor) {
    if (!valor) return "Não registrado";
    const texto = String(valor);
    const partes = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(texto);
    if (!partes) return "Data inválida";
    const [, ano, mes, dia, horas, minutos, segundos] = partes;
    return `${dia}/${mes}/${ano} ${horas}:${minutos}${segundos ? `:${segundos}` : ""}`;
}
