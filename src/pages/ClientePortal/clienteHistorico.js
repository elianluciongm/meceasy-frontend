// Busca somente informações que o cliente tem autorização para consultar.
export const FINALIZADA = new Set(["CONCLUIDA", "ENCERRADA"]);
export const PENDENTE_APROVACAO = new Set(["PENDENTE", "ABERTA"]);

export function temOrcamento(ordem) {
    return (ordem.pecas_os?.length || 0) + (ordem.servicos_os?.length || 0) > 0;
}

export function precisaAprovar(ordem) {
    return PENDENTE_APROVACAO.has(ordem.status) && ordem.status_orcamento === "PENDENTE" && temOrcamento(ordem);
}

export function dataOrdem(ordem) {
    return ordem.data_criacao || ordem.created_at || null;
}

export function formatarDataCliente(valor) {
    if (!valor) return "Data não informada";
    const data = new Date(valor);
    return Number.isNaN(data.getTime()) ? "Data não informada" : data.toLocaleDateString("pt-BR");
}

export function normalizarBusca(valor) {
    return String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function filtrarHistorico(ordens, busca) {
    const termo = normalizarBusca(busca);
    const partes = termo.split(/\s+/).filter(Boolean);
    return [...ordens]
        .sort((a, b) => {
            const dataA = Date.parse(dataOrdem(a) || "") || 0;
            const dataB = Date.parse(dataOrdem(b) || "") || 0;
            return (dataB - dataA) || (Number(b.id) - Number(a.id));
        })
        .filter((ordem) => {
            if (!partes.length) return true;
            const textoPermitido = normalizarBusca([
                `OS ${ordem.id}`, `#${ordem.id}`,
                formatarDataCliente(dataOrdem(ordem)),
                ordem.veiculo?.placa, ordem.veiculo?.modelo,
                ordem.solicitado,
                // Conclusões em rascunho não podem ser consultadas nem pela busca.
                FINALIZADA.has(ordem.status) ? ordem.conclusao : "",
                ordem.observacao_cliente,
            ].join(" "));
            return partes.every((parte) => textoPermitido.includes(parte));
        });
}
