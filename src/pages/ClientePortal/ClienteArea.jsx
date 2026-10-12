import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { useNavigate } from "react-router-dom";
import clienteApi from "../../services/clienteApi";
import {
    ativarNotificacoes, desativarNotificacoes, obterEstadoNotificacoes,
    sincronizarNotificacoesJaPermitidas, suporteNotificacoes,
} from "../../services/pushNotifications";
import {
    FINALIZADA, dataOrdem, filtrarHistorico, formatarDataCliente,
    precisaAprovar, temOrcamento,
} from "./clienteHistorico";
import logo from "../../assets/logo.png";

function moeda(valor) {
    return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const statusTexto = {
    PENDENTE: "Aguardando orçamento", ABERTA: "Aguardando aprovação",
    EM_ANDAMENTO: "Em serviço", CONCLUIDA: "Serviço concluído",
    ENCERRADA: "Veículo entregue", CANCELADA: "Cancelada",
};

function Situacao({ ordem }) {
    const estilo = ordem.status === "CANCELADA" ? "red"
        : FINALIZADA.has(ordem.status) ? "green"
        : ordem.status === "EM_ANDAMENTO" ? "blue" : "yellow";
    return <span className={`cliente-badge cliente-badge-${estilo}`}>{statusTexto[ordem.status] || ordem.status || "Em atendimento"}</span>;
}

function TabelaOrcamento({ ordem }) {
    const pecas = ordem.pecas_os || [];
    const servicos = ordem.servicos_os || [];
    return (
        <div className="cliente-resumo-itens">
            {pecas.map((item) => (
                <div className="cliente-resumo-item" key={`p-${item.id}`}>
                    <div><strong>{item.peca?.nome || "Peça"}</strong><small>Peça · {item.quantidade} × {moeda(item.valor_unitario)}</small></div>
                    <strong>{moeda(Number(item.quantidade) * Number(item.valor_unitario))}</strong>
                </div>
            ))}
            {servicos.map((item) => (
                <div className="cliente-resumo-item" key={`s-${item.id}`}>
                    <div><strong>{item.servico?.descricao || "Mão de obra"}</strong><small>Serviço / mão de obra</small></div>
                    <strong>{moeda(item.valor_servico)}</strong>
                </div>
            ))}
            {!pecas.length && !servicos.length && <p>O orçamento ainda não tem itens informados.</p>}
            <div className="cliente-resumo-total"><span>Valor total</span><strong>{moeda(ordem.valor_total)}</strong></div>
        </div>
    );
}

function ClienteArea() {
    const navigate = useNavigate();
    const [cliente, setCliente] = useState(null);
    const [veiculos, setVeiculos] = useState([]);
    const [ordens, setOrdens] = useState([]);
    const [busca, setBusca] = useState("");
    const [abertaId, setAbertaId] = useState(null);
    const [observacoes, setObservacoes] = useState({});
    const [confirmacao, setConfirmacao] = useState(null);
    const [respondendoId, setRespondendoId] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");
    const [permissaoNotificacao, setPermissaoNotificacao] = useState("default");
    const [ativandoNotificacoes, setAtivandoNotificacoes] = useState(false);

    async function carregarAreaCliente({ mostrarCarregamento = false } = {}) {
        if (!localStorage.getItem("clienteToken")) {
            navigate("/cliente/login", { replace: true });
            return;
        }
        try {
            if (mostrarCarregamento) setCarregando(true);
            const { data } = await clienteApi.get("/portal-cliente/minha-area");
            setCliente(data.cliente);
            setVeiculos(data.veiculos || []);
            setOrdens(data.ordens || []);
            setErro("");
        } catch (error) {
            if (error.response?.status === 401 || error.response?.status === 403) {
                localStorage.removeItem("clienteToken");
                localStorage.removeItem("clienteDados");
                navigate("/cliente/login", { replace: true });
                return;
            }
            setErro("Não foi possível atualizar seus serviços. Verifique sua conexão e tente novamente.");
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        const token = localStorage.getItem("clienteToken");
        if (!token) { navigate("/cliente/login", { replace: true }); return; }
        carregarAreaCliente({ mostrarCarregamento: true });
        obterEstadoNotificacoes().then(async (estado) => {
            setPermissaoNotificacao(estado);
            if (estado === "granted") {
                try { await sincronizarNotificacoesJaPermitidas(); }
                catch (error) { console.warn("Notificações:", error.message); }
            }
        });
        const socket = io("https://api.meceasy.com.br", {
            auth: { token }, transports: ["websocket", "polling"],
        });
        socket.on("ordem:atualizada", () => carregarAreaCliente());
        socket.on("ordem:criada", () => carregarAreaCliente());
        socket.on("ordem:removida", () => carregarAreaCliente());
        socket.on("connect_error", (error) => console.warn("Canal do cliente:", error.message));
        return () => socket.disconnect();
    }, []);

    const pendentes = useMemo(() => ordens.filter(precisaAprovar), [ordens]);
    const historico = useMemo(() => filtrarHistorico(ordens, busca), [ordens, busca]);

    async function responderOrcamento(ordemId, resposta) {
        try {
            setRespondendoId(ordemId);
            setErro(""); setSucesso("");
            await clienteApi.patch(`/portal-cliente/ordens/${ordemId}/orcamento`, {
                status_orcamento: resposta,
                observacao_cliente: observacoes[ordemId]?.trim() || null,
            });
            setConfirmacao(null);
            setSucesso(resposta === "APROVADO"
                ? `Orçamento da OS #${ordemId} aprovado. A oficina foi informada.`
                : `Orçamento da OS #${ordemId} recusado. A oficina foi informada.`);
            await carregarAreaCliente();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Não foi possível enviar sua resposta. Tente novamente.");
            setConfirmacao(null);
        } finally {
            setRespondendoId(null);
        }
    }

    function abrirHistorico(id) {
        setBusca("");
        setAbertaId(id);
        window.requestAnimationFrame(() => {
            document.getElementById(`cliente-os-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
    }

    async function sair() {
        try { await desativarNotificacoes(); }
        catch (error) { console.warn("Notificações:", error.message); }
        finally {
            localStorage.removeItem("clienteToken");
            localStorage.removeItem("clienteDados");
            navigate("/cliente/login", { replace: true });
        }
    }

    async function solicitarNotificacoes() {
        try {
            setAtivandoNotificacoes(true); setErro("");
            await ativarNotificacoes();
            setPermissaoNotificacao("granted");
            setSucesso("Notificações ativadas.");
        } catch (error) {
            setPermissaoNotificacao(Notification.permission);
            setErro(error.message || "Não foi possível ativar as notificações.");
        } finally { setAtivandoNotificacoes(false); }
    }

    function urlFoto(caminho) {
        if (!caminho) return "";
        if (/^https:\/\//i.test(caminho)) return caminho;
        return `${clienteApi.defaults.baseURL}${caminho.startsWith("/") ? "" : "/"}${caminho}`;
    }

    return (
        <div className="cliente-area-page cliente-portal-simples">
            <header className="cliente-area-header">
                <div className="cliente-header-content">
                    <div className="cliente-header-brand"><img src={logo} alt="MecEasy" /><div><h4>MecEasy</h4><span>Área do cliente</span></div></div>
                    <button type="button" className="cliente-logout-btn" onClick={sair}><i className="bi bi-box-arrow-right" aria-hidden="true" /> Sair</button>
                </div>
            </header>
            <main className="cliente-area-content">
                {carregando && !cliente ? <div className="cliente-loading" role="status"><div className="spinner" /><p>Buscando seus serviços...</p></div> : <>
                    <section className="cliente-welcome-card" aria-label="Boas-vindas">
                        <div><span>Bem-vindo à sua área</span><h1>{cliente?.nome || "Cliente"}</h1><p>Acompanhe seus serviços e consulte os orçamentos da oficina.</p></div>
                    </section>

                    {erro && <div className="alert alert-danger cliente-aviso" role="alert">{erro} <button type="button" className="btn btn-sm btn-outline-danger ms-2" onClick={() => carregarAreaCliente({ mostrarCarregamento: true })}>Tentar novamente</button></div>}
                    {sucesso && <div className="alert alert-success cliente-aviso" role="status">{sucesso}</div>}

                    {pendentes.length > 0 && (
                        <section className="cliente-section cliente-pendentes" aria-labelledby="titulo-pendentes">
                            <div className="cliente-section-title"><span className="cliente-kicker"><i className="bi bi-exclamation-circle-fill" aria-hidden="true" /> Precisa da sua atenção</span><h2 id="titulo-pendentes">{pendentes.length === 1 ? "Você tem um orçamento para responder" : `Você tem ${pendentes.length} orçamentos para responder`}</h2><p>Confira os valores e escolha aprovar ou recusar.</p></div>
                            {pendentes.map((ordem) => (
                                <article className="cliente-pendente-card" key={ordem.id}>
                                    <div className="cliente-pendente-topo"><div><span className="cliente-os-data">OS #{ordem.id} · {formatarDataCliente(dataOrdem(ordem))}</span><h3>{ordem.veiculo ? `${ordem.veiculo.modelo} · ${ordem.veiculo.placa}` : "Seu veículo"}</h3></div><span className="cliente-badge cliente-badge-yellow">Aguardando sua resposta</span></div>
                                    <TabelaOrcamento ordem={ordem} />
                                    <label className="cliente-label-opcional" htmlFor={`mensagem-${ordem.id}`}>Mensagem para a oficina <small>(opcional)</small></label>
                                    <textarea id={`mensagem-${ordem.id}`} className="cliente-mensagem" rows={2} placeholder="Escreva aqui se quiser enviar alguma informação" value={observacoes[ordem.id] || ""} onChange={(e) => setObservacoes((antigas) => ({ ...antigas, [ordem.id]: e.target.value }))} />
                                    {confirmacao?.id === ordem.id ? (
                                        <div className="cliente-confirmar" role="group" aria-label="Confirmar resposta ao orçamento">
                                            <strong>Confirmar {confirmacao.resposta === "APROVADO" ? "aprovação" : "recusa"}?</strong>
                                            <p>Esta resposta será enviada à oficina e não poderá ser alterada pelo portal.</p>
                                            <div className="cliente-pendente-acoes"><button type="button" className={confirmacao.resposta === "APROVADO" ? "cliente-acao-aprovar" : "cliente-acao-recusar"} disabled={respondendoId === ordem.id} onClick={() => responderOrcamento(ordem.id, confirmacao.resposta)}>{respondendoId === ordem.id ? "Enviando..." : "Sim, confirmar"}</button><button type="button" className="cliente-acao-neutra" disabled={respondendoId === ordem.id} onClick={() => setConfirmacao(null)}>Voltar</button></div>
                                        </div>
                                    ) : (
                                        <div className="cliente-pendente-acoes"><button type="button" className="cliente-acao-aprovar" onClick={() => setConfirmacao({ id: ordem.id, resposta: "APROVADO" })}><i className="bi bi-check-circle" aria-hidden="true" /> Aprovar orçamento</button><button type="button" className="cliente-acao-recusar" onClick={() => setConfirmacao({ id: ordem.id, resposta: "REPROVADO" })}><i className="bi bi-x-circle" aria-hidden="true" /> Recusar orçamento</button></div>
                                    )}
                                </article>
                            ))}
                        </section>
                    )}

                    <section className="cliente-section" aria-labelledby="titulo-veiculos">
                        <div className="cliente-section-title"><h2 id="titulo-veiculos">Meus veículos</h2><p>Veículos cadastrados na oficina.</p></div>
                        {veiculos.length === 0 ? <div className="cliente-empty-card">Nenhum veículo cadastrado.</div> : (
                            <div className="cliente-veiculos-grid">{veiculos.map((veiculo) => (
                                <div className="cliente-veiculo-card" key={veiculo.id}><div className="cliente-veiculo-icon"><i className="bi bi-car-front" aria-hidden="true" /></div><div><h3>{veiculo.modelo}</h3><p>Placa: <strong>{veiculo.placa}</strong></p></div></div>
                            ))}</div>
                        )}
                    </section>

                    <section className="cliente-section" aria-labelledby="titulo-historico">
                        <div className="cliente-section-title"><h2 id="titulo-historico">Histórico de serviços</h2><p>Toque em uma ordem de serviço para ver os detalhes.</p></div>
                        <div className="cliente-busca"><label htmlFor="cliente-busca-os"><i className="bi bi-search" aria-hidden="true" /> Pesquisar serviço</label><div className="cliente-busca-campo"><i className="bi bi-search" aria-hidden="true" /><input type="search" id="cliente-busca-os" placeholder="Ex.: troca de óleo, placa ou data" value={busca} onChange={(e) => setBusca(e.target.value)} />{busca && <button type="button" onClick={() => setBusca("")} aria-label="Limpar pesquisa"><i className="bi bi-x-lg" aria-hidden="true" /></button>}</div><small>Pesquisa pela solicitação, conclusão, veículo, número ou data da OS.</small></div>
                        {ordens.length === 0 ? <div className="cliente-empty-card">Ainda não há ordens de serviço para consultar.</div> : historico.length === 0 ? <div className="cliente-empty-card">Nenhuma ordem encontrada. Experimente outra palavra.</div> : (
                            <div className="cliente-historico-lista">{historico.map((ordem) => {
                                const expandida = abertaId === ordem.id;
                                const fotos = ordem.fotos_vistoria || [];
                                return <article className="cliente-historico-card" id={`cliente-os-${ordem.id}`} key={ordem.id}>
                                    <button type="button" className="cliente-historico-resumo" aria-expanded={expandida} aria-controls={`cliente-os-detalhes-${ordem.id}`} onClick={() => setAbertaId(expandida ? null : ordem.id)}>
                                        <div className="cliente-historico-data"><i className="bi bi-calendar3" aria-hidden="true" /><span>{formatarDataCliente(dataOrdem(ordem))}</span><small>OS #{ordem.id}</small></div>
                                        <div className="cliente-historico-veiculo"><strong>{ordem.veiculo ? ordem.veiculo.modelo : "Veículo"}</strong><span>{ordem.veiculo?.placa || ""}</span></div>
                                        <Situacao ordem={ordem} />
                                        <span className="cliente-historico-seta" aria-hidden="true"><i className={`bi bi-chevron-${expandida ? "up" : "down"}`} /></span>
                                        <span className="cliente-sr-only">{expandida ? "Fechar detalhes" : "Abrir detalhes"}</span>
                                    </button>
                                    {expandida && <div className="cliente-historico-detalhes" id={`cliente-os-detalhes-${ordem.id}`}>
                                        <div className="cliente-texto-atendimento"><h3>O que foi solicitado</h3><p>{ordem.solicitado || "Não informado."}</p></div>
                                        {FINALIZADA.has(ordem.status) && <div className="cliente-texto-atendimento"><h3>Conclusão do serviço</h3><p>{ordem.conclusao || "A oficina não informou uma conclusão por escrito."}</p></div>}
                                        {ordem.status === "CANCELADA" && ordem.motivo_cancelamento && <div className="cliente-texto-atendimento"><h3>Cancelamento</h3><p>{ordem.motivo_cancelamento}</p></div>}
                                        <div className="cliente-detalhes-meta"><div><span>Valor informado</span><strong>{moeda(ordem.valor_total)}</strong></div>{ordem.data_conclusao && <div><span>Data da conclusão</span><strong>{formatarDataCliente(ordem.data_conclusao)}</strong></div>}</div>
                                        {temOrcamento(ordem) && <details className="cliente-subdetalhe"><summary><i className="bi bi-receipt" aria-hidden="true" /> Ver peças e mão de obra <i className="bi bi-chevron-down" aria-hidden="true" /></summary><TabelaOrcamento ordem={ordem} />{ordem.aprovacao_manual && <p className="cliente-nota">A aprovação foi registrada pela oficina por outro meio.</p>}{ordem.observacao_cliente && <p className="cliente-nota"><strong>Sua mensagem:</strong> {ordem.observacao_cliente}</p>}{precisaAprovar(ordem) && <button type="button" className="cliente-acao-neutra" onClick={() => document.getElementById("titulo-pendentes")?.scrollIntoView({ behavior: "smooth" })}>Responder orçamento acima</button>}</details>}
                                        {fotos.length > 0 && <details className="cliente-subdetalhe"><summary><i className="bi bi-images" aria-hidden="true" /> Fotos da entrada ({fotos.length}) <i className="bi bi-chevron-down" aria-hidden="true" /></summary><div className="cliente-vistoria-grid">{fotos.map((foto) => <a key={foto.id} href={urlFoto(foto.caminho_arquivo)} target="_blank" rel="noreferrer" className="cliente-vistoria-card" title="Abrir foto da entrada"><img src={urlFoto(foto.caminho_arquivo)} alt={`Vistoria do veículo, foto ${foto.id}`} loading="lazy" /><span>Ver foto</span></a>)}</div></details>}
                                    </div>}
                                </article>;
                            })}</div>
                        )}
                    </section>

                    {suporteNotificacoes() && permissaoNotificacao !== "granted" && <section className="cliente-notificacao-simples"><div><h2><i className="bi bi-bell" aria-hidden="true" /> Receber avisos</h2><p>Ative notificações para ser avisado quando seu serviço mudar de situação.</p></div><button type="button" onClick={solicitarNotificacoes} disabled={ativandoNotificacoes || permissaoNotificacao === "denied"}>{ativandoNotificacoes ? "Ativando..." : permissaoNotificacao === "denied" ? "Notificações bloqueadas" : "Ativar avisos"}</button></section>}
                </>}
            </main>
        </div>
    );
}

export default ClienteArea;
