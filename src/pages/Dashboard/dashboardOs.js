// Uma OS continua aberta enquanto aguarda autorização/início ou está em execução.
// Os grupos do gráfico são exclusivos: a mesma OS não entra em duas barras.
export function normalizarStatusOs(status) {
    return String(status || "").trim().toUpperCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[\s-]+/g, "_");
}

export function categoriaOs(status) {
    const s = normalizarStatusOs(status);
    if (["PENDENTE", "ABERTA"].includes(s)) return "aguardando";
    if (["EM_ANDAMENTO", "ANDAMENTO"].includes(s)) return "andamento";
    if (["CONCLUIDA", "CONCLUIDO", "ENCERRADA", "ENCERRADO", "FINALIZADA", "FINALIZADO"].includes(s)) return "finalizada";
    if (["CANCELADA", "CANCELADO"].includes(s)) return "cancelada";
    return "outra";
}

export function contarOs(lista) {
    const contagem = { aguardando: 0, andamento: 0, finalizada: 0, cancelada: 0, outra: 0, abertas: 0 };
    for (const os of Array.isArray(lista) ? lista : []) {
        const grupo = categoriaOs(os?.status);
        contagem[grupo] += 1;
        if (grupo === "aguardando" || grupo === "andamento") contagem.abertas += 1;
    }
    return contagem;
}
