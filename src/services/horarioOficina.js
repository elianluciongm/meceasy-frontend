// Datas de OS e respostas são instantes UTC vindos da API (Sequelize).
// Exibi-los no horário da oficina evita depender do timezone do dispositivo.
// Logs de estoque/OS são datas civis sem fuso e usam horarioLog.js.
const ZONA = "America/Sao_Paulo";

export function formatarDataOficina(valor, opcoes = {}) {
    if (!valor) return "";
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return "";
    return new Intl.DateTimeFormat("pt-BR", { timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric", ...opcoes }).format(data);
}

export function formatarDataHoraOficina(valor) {
    return formatarDataOficina(valor, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
}

export function formatarDataCurtaOficina(valor) {
    return formatarDataOficina(valor);
}

export function chaveDataOficina(valor) {
    if (!valor) return null;
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return null;
    return new Intl.DateTimeFormat("sv-SE", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).format(data);
}
