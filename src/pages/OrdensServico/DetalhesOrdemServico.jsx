import { useState } from "react";
import { formatarHorarioLog } from "../../services/horarioLog";
import { formatarDataHoraOficina } from "../../services/horarioOficina";
import { mostrarQuantidade } from "../../services/quantidades";

const ABAS = [
    { id: "resumo", titulo: "Entrada e vistoria", icone: "bi-car-front" },
    { id: "orcamento", titulo: "Orçamento", icone: "bi-receipt" },
    { id: "andamento", titulo: "Em andamento", icone: "bi-tools" },
    { id: "conclusao", titulo: "Conclusão", icone: "bi-check-circle" },
    { id: "historico", titulo: "Histórico", icone: "bi-clock-history" },
];

const FORMAS = [
    { value: "PRESENCIAL", label: "Conversa presencial com o cliente" },
    { value: "TELEFONE", label: "Ligação telefônica" },
    { value: "WHATSAPP", label: "Conversa pelo WhatsApp" },
];

function formatarData(data) {
    if (!data) return "Não registrada";
    return formatarDataHoraOficina(data) || "Não registrada";
}

function descricaoPeca(item) {
    return (item.peca?.nome || `Peça #${item.peca_id}`).replace(/^\[Compra direta\] /, "");
}

function descricaoServico(item) {
    return (item.servico?.descricao || `Serviço #${item.servico_id}`).replace(/^\[Avulso\] /, "");
}

function obterSituacao(ordem) {
    switch (ordem.status) {
        case "CANCELADA": return { texto: "Atendimento cancelado", classe: "os-stage-cancelada", dica: "Esta ordem foi cancelada. Consulte o motivo no atendimento." };
        case "ENCERRADA": return { texto: "Veículo entregue / OS encerrada", classe: "os-stage-encerrada", dica: "Atendimento finalizado. O documento permanece disponível para consulta." };
        case "CONCLUIDA": return { texto: "Serviço concluído", classe: "os-stage-concluida", dica: "O serviço terminou. O próximo passo é entregar o veículo e encerrar a ordem." };
        case "EM_ANDAMENTO": return ordem.status_orcamento === "PENDENTE"
            ? { texto: "Em serviço · aguardando novo orçamento", classe: "os-stage-pendente", dica: "O trabalho autorizado continua, mas o orçamento atualizado precisa da aprovação do cliente." }
            : ordem.status_orcamento === "REPROVADO"
                ? { texto: "Em serviço · complemento recusado", classe: "os-stage-cancelada", dica: "O cliente recusou o orçamento atualizado. Revise a proposta antes de concluir." }
                : { texto: "Serviço em andamento", classe: "os-stage-andamento", dica: "Orçamento aprovado. Registre o andamento e depois conclua o serviço." };
        default: return { texto: "Em andamento", classe: "os-stage-andamento", dica: "Ordem em aberto. Monte o orçamento e solicite a autorização do cliente antes de executar o serviço." };
    }
}

function DetalhesOrdemServico({ ordem, cliente, veiculo, fotos, carregandoFotos, montarUrlFoto, moeda,
    erro, sucesso, compartilhandoPdf, linkWhatsAppManual, onFechar, onEditar, onPdf, onEnviarPdf,
    onSolicitarAprovacao, onAprovarManual, aprovandoManual, gerandoLinkOrcamento, abaInicial = "resumo" }) {
    const [aba, setAba] = useState(abaInicial);
    const [mostrarAprovacao, setMostrarAprovacao] = useState(false);
    const [forma, setForma] = useState("");
    const [observacao, setObservacao] = useState("");
    const [confirmado, setConfirmado] = useState(false);
    const situacao = obterSituacao(ordem);
    const pendente = ["PENDENTE", "ABERTA", "EM_ANDAMENTO"].includes(ordem.status) && (ordem.status_orcamento || "PENDENTE") === "PENDENTE";
    const pecas = ordem.pecas_os || [];
    const servicos = ordem.servicos_os || [];
    const temItensOrcamento = pecas.length + servicos.length > 0;
    const historico = [...(ordem.logs || [])].sort((a, b) => new Date(b.data) - new Date(a.data));
    const ultimoEventoAprovacao = historico.find(registro => /^(ORÇAMENTO APROVADO MANUALMENTE|ORÇAMENTO APROVADO PELO CLIENTE|ORÇAMENTO REVISTO PARA NOVA APROVAÇÃO)/.test(registro.acao || ""));
    const aprovacaoManual = ordem.status_orcamento === "APROVADO" && ultimoEventoAprovacao?.acao?.startsWith("ORÇAMENTO APROVADO MANUALMENTE") ? ultimoEventoAprovacao : null;
    const valorPecas = pecas.reduce((s, item) => s + Number(item.quantidade || 0) * Number(item.valor_unitario || 0), 0);
    const valorServicos = servicos.reduce((s, item) => s + Number(item.valor_servico || 0), 0);
    const valorOrcamento = moeda(ordem.valor_total);
    const editavel = !["ENCERRADA", "CANCELADA"].includes(ordem.status);

    async function registrarAprovacao(evento) {
        evento.preventDefault();
        if (!forma || !confirmado || aprovandoManual) return;
        const sucesso = await onAprovarManual({ forma_confirmacao: forma, observacao });
        if (sucesso) {
            setMostrarAprovacao(false);
            setConfirmado(false);
            setForma("");
            setObservacao("");
        }
    }

    return (
        <div className="modal-overlay" role="presentation">
            <div className="modal-box modal-box-xl os-details-dialog" role="dialog" aria-modal="true" aria-label={`Ordem de serviço ${ordem.id}`}>
                <div className="modal-header-custom os-details-top">
                    <div><h5>Ordem de serviço #{ordem.id}</h5><p>{veiculo?.placa || "Sem placa"} • {veiculo?.modelo || "Veículo não informado"} • {cliente?.nome || "Cliente não informado"}</p></div>
                    <button type="button" className="modal-close" aria-label="Fechar ordem de serviço" onClick={onFechar}><i className="bi bi-x-lg" /></button>
                </div>
                {erro && <div className="alert alert-danger" role="alert">{erro}</div>}
                {sucesso && <div className="alert alert-success" role="status">{sucesso}</div>}
                {linkWhatsAppManual && <div className="alert alert-info" role="status">O navegador pode ter bloqueado a abertura. <a className="btn btn-sm btn-success" href={linkWhatsAppManual} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a></div>}

                <div className="os-details-summary" aria-label="Resumo do atendimento">
                    <div><span>Situação do serviço</span><strong className={`os-stage-badge ${situacao.classe}`}>{situacao.texto}</strong></div>
                    <div><span>Orçamento</span><strong>{ordem.status_orcamento === "APROVADO" ? "Aprovado" : ordem.status_orcamento === "REPROVADO" ? "Reprovado" : temItensOrcamento ? "Aguardando aprovação" : "Orçamento a montar"}</strong></div>
                    <div><span>Valor do orçamento</span><strong className="os-details-value">{valorOrcamento}</strong></div>
                </div>
                <div className="os-details-next" role="status"><i className="bi bi-info-circle" /><span>{situacao.dica}</span>{pendente && (temItensOrcamento ? <button type="button" className="btn btn-success btn-sm" disabled={gerandoLinkOrcamento} onClick={onSolicitarAprovacao}><i className="bi bi-whatsapp me-1" />{gerandoLinkOrcamento ? "Preparando..." : "Enviar orçamento no WhatsApp"}</button> : <button type="button" className="btn btn-primary btn-sm" onClick={() => onEditar("orcamento")}><i className="bi bi-plus-circle me-1" />Montar orçamento</button>)}{ordem.status === "EM_ANDAMENTO" && ordem.status_orcamento === "APROVADO" && <button type="button" className="btn btn-primary btn-sm" onClick={() => onEditar("conclusao")}>Concluir serviço <i className="bi bi-arrow-right" /></button>}{ordem.status === "EM_ANDAMENTO" && ordem.status_orcamento === "APROVADO" && <button type="button" className="btn btn-outline-warning btn-sm" onClick={() => onEditar("orcamento")}><i className="bi bi-plus-circle me-1" />Orçamento adicional</button>}{ordem.status === "CONCLUIDA" && <button type="button" className="btn btn-primary btn-sm" onClick={() => onEditar("conclusao")}>Registrar entrega <i className="bi bi-arrow-right" /></button>}</div>

                <nav className="os-details-tabs" aria-label="Informações da ordem de serviço">
                    {ABAS.map((item) => <button key={item.id} type="button" className={aba === item.id ? "os-details-tab ativo" : "os-details-tab"} aria-current={aba === item.id ? "page" : undefined} onClick={() => setAba(item.id)}><i className={`bi ${item.icone}`} /> {item.titulo}</button>)}
                </nav>

                <div className="os-details-body">
                    {aba === "resumo" && <>
                        <h6 className="os-details-heading">Cliente e veículo</h6>
                        <div className="os-details-info-grid">
                            <div><span>Cliente</span><strong>{cliente?.nome || "-"}</strong><small>{cliente?.telefone || "Telefone não informado"}</small></div>
                            <div><span>Veículo</span><strong>{veiculo?.placa || "-"}</strong><small>{veiculo?.modelo || "Modelo não informado"}</small></div>
                            <div><span>KM na entrada</span><strong>{ordem.km_entrada == null ? "Não informada" : `${Number(ordem.km_entrada).toLocaleString("pt-BR")} km`}</strong><small>Registrada nesta OS</small></div>
                            <div><span>Início do atendimento (data e hora)</span><strong>{formatarData(ordem.data_criacao || ordem.created_at)}</strong><small>Por {ordem.usuario?.nome || "Não informado"}</small></div>
                            <div><span>Orçamento respondido em</span><strong>{formatarData(ordem.data_resposta_orcamento)}</strong><small>{aprovacaoManual ? "Registrado pela oficina" : ordem.status_orcamento === "APROVADO" ? "Aprovado pelo cliente no portal" : ""}</small></div>
                            <div><span>Conclusão do serviço</span><strong>{formatarData(ordem.data_conclusao)}</strong></div>
                        </div>
                        <div className="os-details-section-title mt-3"><h6>Solicitação do cliente</h6>{editavel && <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => onEditar("entrada")}>Editar entrada</button>}</div>
                        <div className="os-details-reading">{ordem.solicitado || "Não informado."}</div>
                        <h6 className="os-details-heading mt-4">Vistoria na chegada (opcional)</h6>
                        <p className="text-muted">Registra como o veículo chegou à oficina, antes do início do serviço. As fotos ficam preservadas.</p>
                        {carregandoFotos ? <p>Carregando fotos...</p> : fotos.length ? <div className="os-vistoria-preview-grid">{fotos.map((foto) => <div className="os-vistoria-preview-card" key={foto.id}><a href={montarUrlFoto(foto.caminho_arquivo)} target="_blank" rel="noopener noreferrer"><img src={montarUrlFoto(foto.caminho_arquivo)} alt="Foto da vistoria de entrada" loading="lazy" /></a></div>)}</div> : <div className="os-details-empty"><i className="bi bi-camera" /><strong>Sem fotos de vistoria</strong><p>Não é obrigatório fazer a vistoria.</p></div>}
                        {pendente && ["PENDENTE", "ABERTA"].includes(ordem.status) && <button type="button" className="btn btn-outline-primary mt-3" onClick={() => onEditar("entrada")}><i className="bi bi-camera me-2" />Adicionar fotos da chegada</button>}
                        {ordem.status === "CANCELADA" && <><h6 className="os-details-heading">Motivo do cancelamento</h6><div className="os-details-reading">{ordem.motivo_cancelamento || "Não informado."}</div></>}
                    </>}

                    {aba === "orcamento" && <>
                        <div className="os-details-section-title"><div><h6>Peças e serviços orçados</h6><p>Confira os itens e o valor antes de solicitar a autorização.</p></div>{editavel && ordem.status !== "CONCLUIDA" && <button type="button" className="btn btn-outline-primary" onClick={() => onEditar("orcamento")}>{ordem.status_orcamento === "APROVADO" ? "Criar nova versão do orçamento" : "Editar itens"}</button>}</div>
                        <div className="os-details-quote-list">
                            <h6>Peças <span>{pecas.length}</span></h6>
                            {!pecas.length ? <p className="text-muted">Nenhuma peça adicionada.</p> : pecas.map((item) => <div className="os-details-item" key={`p-${item.id}`}><span><strong>{descricaoPeca(item)}</strong><small>{mostrarQuantidade(item.quantidade)} × {moeda(item.valor_unitario)}{item.peca?.nome?.startsWith("[Compra direta] ") ? " • Compra direta" : ""}</small></span><strong>{moeda(Number(item.quantidade) * Number(item.valor_unitario))}</strong></div>)}
                            <h6>Serviços <span>{servicos.length}</span></h6>
                            {!servicos.length ? <p className="text-muted">Nenhum serviço adicionado.</p> : servicos.map((item) => <div className="os-details-item" key={`s-${item.id}`}><span><strong>{descricaoServico(item)}</strong><small>{item.servico?.descricao?.startsWith("[Avulso] ") ? "Serviço avulso" : "Serviço do catálogo"}</small></span><strong>{moeda(item.valor_servico)}</strong></div>)}
                        </div>
                        <div className="os-details-totals"><span>Peças: {moeda(valorPecas)}<br />Serviços: {moeda(valorServicos)}</span><strong>Total: {valorOrcamento}</strong></div>
                        <div className="os-details-approval">
                            <div><strong><i className="bi bi-shield-check me-2" />Aprovação do orçamento</strong><p>{ordem.status_orcamento === "APROVADO" ? (aprovacaoManual ? `Registrada manualmente pela oficina em ${formatarData(ordem.data_resposta_orcamento)}.` : `Aprovado pelo cliente no portal em ${formatarData(ordem.data_resposta_orcamento)}.`) : ordem.status_orcamento === "REPROVADO" ? "Este orçamento foi recusado pelo cliente." : "O cliente pode aprovar ou recusar pelo link do WhatsApp, sem login. Se ele já autorizou pessoalmente, registre essa confirmação manualmente."}</p></div>
                            {pendente && <div className="os-details-approval-actions">{temItensOrcamento ? <button type="button" className="btn btn-success" onClick={onSolicitarAprovacao} disabled={gerandoLinkOrcamento}><i className="bi bi-whatsapp me-2" />{gerandoLinkOrcamento ? "Preparando link..." : "Enviar para o cliente no WhatsApp"}</button> : <button type="button" className="btn btn-primary" onClick={() => onEditar("orcamento")}>Adicionar itens ao orçamento</button>}<button type="button" className="btn btn-outline-primary" onClick={() => setMostrarAprovacao((valor) => !valor)}><i className="bi bi-check-circle me-2" />Registrar aprovação manual</button></div>}
                            {pendente && mostrarAprovacao && <form className="os-details-manual-form" onSubmit={registrarAprovacao}>
                                <p><strong>Registrar autorização recebida fora do portal</strong></p>
                                <label className="form-label" htmlFor="os-forma-aprovacao">Como o cliente autorizou? *</label>
                                <select id="os-forma-aprovacao" className="form-select" value={forma} onChange={(e) => setForma(e.target.value)} required><option value="">Selecione a forma de contato</option>{FORMAS.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select>
                                <label className="form-label mt-3" htmlFor="os-observacao-aprovacao">Detalhes adicionais (opcional)</label>
                                <textarea id="os-observacao-aprovacao" className="form-control" maxLength={250} rows={2} value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="Ex.: Conversa na recepção com o proprietário" />
                                <label className="os-details-confirm"><input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} /><span>Confirmo que o cliente autorizou o orçamento de {valorOrcamento} fora do portal. Este registro não é uma assinatura digital.</span></label>
                                <div className="d-flex flex-wrap gap-2"><button className="btn btn-success" type="submit" disabled={!forma || !confirmado || aprovandoManual}>{aprovandoManual ? "Registrando..." : "Confirmar aprovação"}</button><button className="btn btn-outline-secondary" type="button" onClick={() => setMostrarAprovacao(false)} disabled={aprovandoManual}>Cancelar</button></div>
                            </form>}
                            {aprovacaoManual && <p className="os-details-approval-log">{aprovacaoManual.acao}<br /><small>Responsável pelo registro: {aprovacaoManual.usuario?.nome || "Usuário da oficina"}</small></p>}
                        </div>
                    </>}

                    {aba === "andamento" && <>
                        <div className="os-details-section-title"><div><h6>Diagnósticos e observações da oficina</h6><p>Área interna. Estas anotações não são exibidas no portal do cliente nem no PDF compartilhado.</p></div>{editavel && <button type="button" className="btn btn-primary" onClick={() => onEditar("andamento")}>Adicionar anotação</button>}</div>
                        <div className="os-details-reading">{ordem.observacoes || "Ainda não há anotações internas."}</div>
                        {!editavel && <p className="text-muted mt-2">Esta OS foi encerrada ou cancelada; as anotações permanecem disponíveis apenas para consulta.</p>}
                    </>}

                    {aba === "conclusao" && <>
                        <div className="os-details-section-title"><div><h6>Conclusão do serviço</h6><p>O texto pode ser preparado antes da finalização. O cliente só o vê após a conclusão da OS.</p></div>{editavel && <button type="button" className="btn btn-primary" onClick={() => onEditar("conclusao")}>Editar conclusão e situação</button>}</div>
                        <div className="os-details-reading">{ordem.conclusao || "Nenhuma conclusão registrada."}</div>
                        <div className="os-details-status-help mt-3">
                            {ordem.status === "EM_ANDAMENTO" && <>O serviço terminou? Escreva ou revise a conclusão e clique em <strong>Marcar como concluída</strong> na edição.</>}
                            {ordem.status === "CONCLUIDA" && <>Serviço concluído. Ao entregar o veículo, selecione <strong>Encerrar / entregar</strong> na edição.</>}
                            {["PENDENTE", "ABERTA"].includes(ordem.status) && <>Aguardando aprovação do orçamento. Você já pode preparar o texto, mas só poderá concluir após a aprovação.</>}
                            {ordem.status === "ENCERRADA" && <>Veículo entregue. A conclusão está disponível ao cliente.</>}
                            {ordem.status === "CANCELADA" && <>Esta ordem foi cancelada.</>}
                        </div>
                    </>}

                    {aba === "historico" && <>
                        <h6 className="os-details-heading">Registros de alterações</h6>
                        <p className="text-muted">Histórico de ações, datas e responsáveis para conferência posterior.</p>
                        {historico.length ? <div className="os-details-history">{historico.map((item) => <div key={item.id}><time>{formatarHorarioLog(item.data_local || item.data)}</time><strong>{item.acao}</strong><small>{item.usuario?.nome || "Cliente / sistema"}</small></div>)}</div> : <p className="text-muted">Ainda não há registros.</p>}
                    </>}
                </div>
                <div className="modal-actions os-details-footer">
                    <button type="button" className="btn btn-outline-secondary" onClick={onFechar}>Fechar</button>
                    <details className="os-details-more"><summary><i className="bi bi-file-earmark-pdf me-1" />Documentos (PDF)</summary><div className="os-details-more-items"><button type="button" className="btn btn-outline-dark" onClick={onPdf}>Visualizar PDF da OS</button><button type="button" className="btn btn-outline-secondary" disabled={compartilhandoPdf} onClick={onEnviarPdf}>{compartilhandoPdf ? "Preparando PDF..." : "Compartilhar PDF da OS"}</button><small>O compartilhamento do PDF é diferente da aprovação do orçamento.</small></div></details>
                    {editavel && <button type="button" className="btn btn-outline-primary" onClick={() => onEditar(aba === "resumo" ? "entrada" : aba === "historico" ? "andamento" : aba)}><i className="bi bi-pencil-square me-1" />Editar esta etapa</button>}
                </div>
            </div>
        </div>
    );
}

export default DetalhesOrdemServico;
