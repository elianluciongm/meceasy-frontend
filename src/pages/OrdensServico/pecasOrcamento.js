import { lerQuantidade, mostrarQuantidade } from "../../services/quantidades.js";

/**
 * Uma peça deve ocupar apenas uma linha na OS. Adicionar a mesma peça novamente
 * aumenta sua quantidade, sem perder o ID do registro e sem duplicar o desconto
 * no estoque ao salvar. O preço unitário já usado é preservado.
 */
export function incluirPecaNoOrcamento({ itens, novaPeca, estoqueDisponivel = null, quantidadeJaReservada = 0 }) {
    const quantidade = lerQuantidade(novaPeca.quantidade);
    if (!Number.isFinite(quantidade)) {
        return { erro: "Informe uma quantidade maior que zero, com até 3 casas decimais (ex.: 3,5)." };
    }
    const valorUnitario = Number(novaPeca.valor_unitario);
    if (!Number.isFinite(valorUnitario) || valorUnitario < 0) {
        return { erro: "Informe um valor unitário válido." };
    }

    const manual = novaPeca.manual === true;
    const descricaoNormalizada = String(novaPeca.descricao_manual || "").trim().toLocaleLowerCase("pt-BR");
    const indice = itens.findIndex(item => manual
        ? item.manual === true && String(item.descricao_manual || "").trim().toLocaleLowerCase("pt-BR") === descricaoNormalizada
        : !item.manual && Number(item.peca_id) === Number(novaPeca.peca_id));
    const existente = indice >= 0 ? itens[indice] : null;

    if (existente && Math.round(Number(existente.valor_unitario) * 100) !== Math.round(valorUnitario * 100)) {
        return { erro: `Esta peça já está na OS com valor unitário de ${Number(existente.valor_unitario).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}. Utilize o mesmo preço para somar a quantidade; para alterar o preço, remova a linha e adicione novamente.` };
    }

    const quantidadeTotal = Math.round(((existente ? Number(existente.quantidade) : 0) + quantidade) * 1000) / 1000;
    if (quantidadeTotal > 999999999) return { erro: "Quantidade muito alta para esta peça." };
    if (!manual && estoqueDisponivel != null && quantidadeTotal > Number(estoqueDisponivel) + Number(quantidadeJaReservada) + 0.000001) {
        const disponivel = Math.max(0, Number(estoqueDisponivel) + Number(quantidadeJaReservada));
        return { erro: `Estoque insuficiente. Disponível para esta OS: ${mostrarQuantidade(disponivel)}.` };
    }

    if (!existente) return { itens: [...itens, { ...novaPeca, quantidade, valor_unitario: valorUnitario }], somado: false };
    return { itens: itens.map((item, idx) => idx === indice ? { ...item, quantidade: quantidadeTotal } : item), somado: true, quantidadeTotal };
}
