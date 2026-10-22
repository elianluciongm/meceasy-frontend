// Converte o instante da API para a hora civil da oficina (Brasília),
// adequada ao <input type="datetime-local">.
export function formatarCampoDataHora(valor = new Date()) {
    if (!valor) return "";
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return "";
    return new Intl.DateTimeFormat("sv-SE", {
        timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(data).replace(" ", "T");
}

// Considera conteúdo, não apenas total: trocar uma peça por outra de mesmo
// preço também altera o orçamento que o cliente precisa autorizar.
export function itensOrcamentoAlterados(ordem, pecas = [], servicos = []) {
    if (!ordem) return pecas.length + servicos.length > 0;
    const assinaturaPeca = item => [Number(item.id) || null, Number(item.peca_id) || null, Number(item.quantidade), Number(item.valor_unitario)];
    const assinaturaServico = item => [Number(item.id) || null, Number(item.servico_id) || null, Number(item.valor_servico)];
    const normalizar = (lista, fn) => JSON.stringify(lista.map(fn).sort((a, b) => (a[0] || 0) - (b[0] || 0)));
    return normalizar(ordem.pecas_os || [], assinaturaPeca) !== normalizar(pecas, assinaturaPeca) ||
        normalizar(ordem.servicos_os || [], assinaturaServico) !== normalizar(servicos, assinaturaServico);
}
