import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import {
    ativarNotificacoes,
    desativarNotificacoes,
    obterEstadoNotificacoes,
    sincronizarNotificacoesJaPermitidas,
    suporteNotificacoes,
} from "../../services/pushNotifications";
import { useNavigate } from "react-router-dom";
import clienteApi from "../../services/clienteApi";
import logo from "../../assets/logo.png";

function ClienteArea() {
    const navigate = useNavigate();

    const [cliente, setCliente] = useState(null);
    const [veiculos, setVeiculos] = useState([]);
    const [ordens, setOrdens] = useState([]);

    const [observacoes, setObservacoes] = useState({});
    const [carregando, setCarregando] = useState(false);
    const [respondendoId, setRespondendoId] = useState(null);
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");
    const [permissaoNotificacao, setPermissaoNotificacao] = useState("default");
    const [ativandoNotificacoes, setAtivandoNotificacoes] = useState(false);

    async function carregarAreaCliente() {
        try {
            setCarregando(true);
            setErro("");

            const token = localStorage.getItem("clienteToken");

            if (!token) {
                navigate("/cliente/login");
                return;
            }

            const response = await clienteApi.get("/portal-cliente/minha-area");

            setCliente(response.data.cliente);
            setVeiculos(response.data.veiculos || []);
            setOrdens(response.data.ordens || []);
        } catch (error) {
            setErro(
                error.response?.data?.mensagem ||
                "Erro ao carregar área do cliente."
            );

            if (error.response?.status === 401) {
                localStorage.removeItem("clienteToken");
                localStorage.removeItem("clienteDados");
                navigate("/cliente/login");
            }
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        const token = localStorage.getItem("clienteToken");
        if (!token) {
            carregarAreaCliente();
            return undefined;
        }

        carregarAreaCliente();
        carregarEstadoNotificacoes();

        const socket = io("https://api.meceasy.com.br", {
            auth: { token },
            transports: ["websocket", "polling"],
        });

        let jaConectou = false;
        socket.on("connect", () => {
            if (jaConectou) carregarAreaCliente();
            jaConectou = true;
        });

        socket.on("ordem:atualizada", (dados) => {
            setOrdens((atuais) =>
                atuais.map((ordem) =>
                    Number(ordem.id) === Number(dados.id)
                        ? { ...ordem, ...dados }
                        : ordem
                )
            );
            // Também carrega peças, serviços e valores quando o orçamento é modificado.
            carregarAreaCliente();
        });

        socket.on("ordem:criada", () => carregarAreaCliente());

        socket.on("ordem:removida", ({ id }) => {
            setOrdens((atuais) => atuais.filter((ordem) => Number(ordem.id) !== Number(id)));
        });

        socket.on("connect_error", (error) => {
            console.warn("Não foi possível conectar ao canal em tempo real:", error.message);
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    async function carregarEstadoNotificacoes() {
        const estado = await obterEstadoNotificacoes();
        setPermissaoNotificacao(estado);

        if (estado === "granted") {
            try {
                await sincronizarNotificacoesJaPermitidas();
            } catch (error) {
                console.warn("Não foi possível sincronizar as notificações:", error.message);
            }
        }
    }

    async function solicitarNotificacoes() {
        try {
            setAtivandoNotificacoes(true);
            setErro("");
            setSucesso("");

            await ativarNotificacoes();
            setPermissaoNotificacao("granted");
            setSucesso("Notificações do navegador ativadas com sucesso.");
        } catch (error) {
            setPermissaoNotificacao(Notification.permission);
            setErro(error.message || "Não foi possível ativar as notificações.");
        } finally {
            setAtivandoNotificacoes(false);
        }
    }

    async function sair() {
        try {
            await desativarNotificacoes();
        } catch (error) {
            console.warn("Não foi possível remover a assinatura de notificações:", error.message);
        } finally {
            localStorage.removeItem("clienteToken");
            localStorage.removeItem("clienteDados");
            navigate("/cliente/login");
        }
    }

    function traduzirStatus(status) {
        switch (status) {
            case "PENDENTE":
                return "Pendente";
            case "ABERTA":
                return "Aberta";
            case "EM_ANDAMENTO":
                return "Em andamento";
            case "CONCLUIDA":
                return "Concluída";
            case "ENCERRADA":
                return "Encerrada";
            case "CANCELADA":
                return "Cancelada";
            default:
                return status || "-";
        }
    }

    function classeStatus(status) {
        switch (status) {
            case "PENDENTE":
            case "ABERTA":
                return "cliente-badge cliente-badge-blue";
            case "EM_ANDAMENTO":
                return "cliente-badge cliente-badge-yellow";
            case "CONCLUIDA":
            case "ENCERRADA":
                return "cliente-badge cliente-badge-green";
            case "CANCELADA":
                return "cliente-badge cliente-badge-red";
            default:
                return "cliente-badge cliente-badge-gray";
        }
    }

    function traduzirStatusOrcamento(status) {
        switch (status) {
            case "PENDENTE":
                return "Pendente";
            case "APROVADO":
                return "Aprovado";
            case "REPROVADO":
                return "Reprovado";
            default:
                return status || "Pendente";
        }
    }

    function classeStatusOrcamento(status) {
        switch (status) {
            case "APROVADO":
                return "cliente-badge cliente-badge-green";
            case "REPROVADO":
                return "cliente-badge cliente-badge-red";
            case "PENDENTE":
            default:
                return "cliente-badge cliente-badge-yellow";
        }
    }

    function formatarValor(valor) {
        return Number(valor || 0).toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
        });
    }

    function formatarData(data) {
        if (!data) return "-";

        return new Date(data).toLocaleDateString("pt-BR");
    }

    function montarUrlFoto(caminho) {
        if (!caminho) return "";

        if (caminho.startsWith("http")) {
            return caminho;
        }

        const baseUrl = clienteApi.defaults.baseURL || "https://api.meceasy.com.br";

        return `${baseUrl}${caminho}`;
    }

    function fotosDaOrdem(ordem) {
        return ordem.fotos_vistoria || [];
    }

    async function responderOrcamento(ordemId, statusOrcamento) {
        try {
            setRespondendoId(ordemId);
            setErro("");
            setSucesso("");

            await clienteApi.patch(`/portal-cliente/ordens/${ordemId}/orcamento`, {
                status_orcamento: statusOrcamento,
                observacao_cliente: observacoes[ordemId] || null,
            });

            setSucesso(
                statusOrcamento === "APROVADO"
                    ? "Orçamento aprovado com sucesso."
                    : "Orçamento reprovado com sucesso."
            );

            await carregarAreaCliente();
        } catch (error) {
            setErro(
                error.response?.data?.mensagem ||
                "Erro ao responder orçamento."
            );
        } finally {
            setRespondendoId(null);
        }
    }

    return (
        <div className="cliente-area-page">
            <header className="cliente-area-header">
                <div className="cliente-header-content">
                    <div className="cliente-header-brand">
                        <img src={logo} alt="MecEasy" />
                        <div>
                            <h4>MecEasy</h4>
                            <span>Área do Cliente</span>
                        </div>
                    </div>

                    <button className="cliente-logout-btn" onClick={sair}>
                        <i className="bi bi-box-arrow-right me-1"></i>
                        Sair
                    </button>
                </div>
            </header>

            <main className="cliente-area-content">
                {carregando ? (
                    <div className="cliente-loading">
                        <div className="spinner"></div>
                        <p>Carregando suas informações...</p>
                    </div>
                ) : (
                    <>
                        <section className="cliente-welcome-card">
                            <div>
                                <span>Bem-vindo</span>
                                <h1>{cliente?.nome}</h1>
                                <p>
                                    Acompanhe abaixo seus veículos, histórico de serviços,
                                    vistorias e orçamentos pendentes.
                                </p>
                            </div>

                            <div className="cliente-info-box">
                                <strong>CPF/CNPJ</strong>
                                <span>{cliente?.cpf_cnpj}</span>
                            </div>
                        </section>

                        {suporteNotificacoes() && permissaoNotificacao !== "granted" && (
                            <section className="cliente-notification-card">
                                <div>
                                    <span className="cliente-notification-eyebrow">Notificações</span>
                                    <h3>Receba atualizações da sua ordem de serviço</h3>
                                    <p>
                                        Permita as notificações do navegador para ser avisado quando houver mudanças no status da sua OS.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="cliente-notification-btn"
                                    onClick={solicitarNotificacoes}
                                    disabled={ativandoNotificacoes || permissaoNotificacao === "denied"}
                                >
                                    <i className="bi bi-bell-fill me-2"></i>
                                    {ativandoNotificacoes
                                        ? "Ativando..."
                                        : permissaoNotificacao === "denied"
                                            ? "Notificações bloqueadas"
                                            : "Ativar notificações"}
                                </button>
                            </section>
                        )}

                        {permissaoNotificacao === "granted" && (
                            <div className="cliente-notification-status">
                                <i className="bi bi-bell-fill me-2"></i>
                                Notificações do navegador estão ativadas.
                            </div>
                        )}

                        {erro && (
                            <div className="alert alert-danger" role="alert">
                                {erro}
                            </div>
                        )}

                        {sucesso && (
                            <div className="alert alert-success" role="alert">
                                {sucesso}
                            </div>
                        )}

                        <section className="cliente-section">
                            <div className="cliente-section-title">
                                <h2>Meus veículos</h2>
                                <p>Veículos vinculados ao seu cadastro.</p>
                            </div>

                            {veiculos.length === 0 ? (
                                <div className="cliente-empty-card">
                                    Nenhum veículo vinculado ao seu cadastro.
                                </div>
                            ) : (
                                <div className="cliente-veiculos-grid">
                                    {veiculos.map((veiculo) => (
                                        <div className="cliente-veiculo-card" key={veiculo.id}>
                                            <div className="cliente-veiculo-icon">
                                                <i className="bi bi-car-front"></i>
                                            </div>

                                            <div>
                                                <h5>{veiculo.placa}</h5>
                                                <p>{veiculo.modelo}</p>
                                                {veiculo.observacoes && (
                                                    <span>{veiculo.observacoes}</span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        <section className="cliente-section">
                            <div className="cliente-section-title">
                                <h2>Histórico de ordens de serviço</h2>
                                <p>Acompanhe status, valores, vistoria e aprovação de orçamento.</p>
                            </div>

                            {ordens.length === 0 ? (
                                <div className="cliente-empty-card">
                                    Nenhuma ordem de serviço encontrada.
                                </div>
                            ) : (
                                <div className="cliente-os-list">
                                    {ordens.map((ordem) => {
                                        const fotos = fotosDaOrdem(ordem);

                                        return (
                                            <div className="cliente-os-card" key={ordem.id}>
                                                <div className="cliente-os-header">
                                                    <div>
                                                        <span>OS #{ordem.id}</span>
                                                        <h5>
                                                            {ordem.veiculo
                                                                ? `${ordem.veiculo.placa} - ${ordem.veiculo.modelo}`
                                                                : "Veículo não informado"}
                                                        </h5>
                                                    </div>

                                                    <div className="cliente-os-badges">
                                                        <span className={classeStatus(ordem.status)}>
                                                            {traduzirStatus(ordem.status)}
                                                        </span>

                                                        <span
                                                            className={classeStatusOrcamento(
                                                                ordem.status_orcamento || "PENDENTE"
                                                            )}
                                                        >
                                                            Orçamento{" "}
                                                            {traduzirStatusOrcamento(
                                                                ordem.status_orcamento || "PENDENTE"
                                                            )}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="cliente-os-body">
                                                    <div>
                                                        <strong>Solicitado</strong>
                                                        <p>{ordem.solicitado || "-"}</p>
                                                    </div>

                                                    <div>
                                                        <strong>Observações da oficina</strong>
                                                        <p style={{ whiteSpace: "pre-wrap" }}>{ordem.observacoes || "-"}</p>
                                                    </div>

                                                    <div>
                                                        <strong>Conclusão</strong>
                                                        <p>{ordem.conclusao || "-"}</p>
                                                    </div>
                                                </div>

                                                <div className="cliente-vistoria-box">
                                                    <div className="cliente-vistoria-header">
                                                        <div>
                                                            <strong>Fotos da vistoria</strong>
                                                            <p>
                                                                Imagens registradas pela oficina na entrada do veículo.
                                                            </p>
                                                        </div>

                                                        <span>{fotos.length} foto(s)</span>
                                                    </div>

                                                    {fotos.length === 0 ? (
                                                        <div className="cliente-vistoria-empty">
                                                            Nenhuma foto de vistoria cadastrada para esta OS.
                                                        </div>
                                                    ) : (
                                                        <div className="cliente-vistoria-grid">
                                                            {fotos.map((foto) => (
                                                                <a
                                                                    key={foto.id}
                                                                    href={montarUrlFoto(foto.caminho_arquivo)}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="cliente-vistoria-card"
                                                                    title="Abrir foto"
                                                                >
                                                                    <img
                                                                        src={montarUrlFoto(foto.caminho_arquivo)}
                                                                        alt="Foto da vistoria"
                                                                    />

                                                                    <span>Foto #{foto.id}</span>
                                                                </a>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="cliente-vistoria-box">
                                                    <div className="cliente-vistoria-header">
                                                        <div>
                                                            <strong>Orçamento detalhado</strong>
                                                            <p>Peças e serviços vinculados à ordem de serviço.</p>
                                                        </div>
                                                    </div>

                                                    {(ordem.pecas_os || []).length > 0 && (
                                                        <div className="table-responsive mb-3">
                                                            <table className="table table-sm align-middle mb-0">
                                                                <thead><tr><th>Peça</th><th>Qtd.</th><th>Unitário</th><th>Subtotal</th></tr></thead>
                                                                <tbody>
                                                                    {(ordem.pecas_os || []).map((item) => (
                                                                        <tr key={`p-${item.id}`}>
                                                                            <td>{item.peca?.nome || "Peça"}</td>
                                                                            <td>{item.quantidade}</td>
                                                                            <td>{formatarValor(item.valor_unitario)}</td>
                                                                            <td>{formatarValor(Number(item.quantidade) * Number(item.valor_unitario))}</td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )}

                                                    {(ordem.servicos_os || []).length > 0 && (
                                                        <div className="table-responsive">
                                                            <table className="table table-sm align-middle mb-0">
                                                                <thead><tr><th>Serviço</th><th>Valor</th></tr></thead>
                                                                <tbody>
                                                                    {(ordem.servicos_os || []).map((item) => (
                                                                        <tr key={`s-${item.id}`}>
                                                                            <td>{item.servico?.descricao || "Serviço"}</td>
                                                                            <td>{formatarValor(item.valor_servico)}</td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )}

                                                    {(ordem.pecas_os || []).length === 0 && (ordem.servicos_os || []).length === 0 && (
                                                        <div className="cliente-vistoria-empty">Nenhum item detalhado cadastrado neste orçamento.</div>
                                                    )}
                                                </div>

                                                {ordem.status === "CANCELADA" && ordem.motivo_cancelamento && (
                                                    <div className="alert alert-danger mt-3">
                                                        <strong>Motivo do cancelamento:</strong> {ordem.motivo_cancelamento}
                                                    </div>
                                                )}

                                                <div className="cliente-os-footer">
                                                    <div>
                                                        <strong>Valor</strong>
                                                        <span>{formatarValor(ordem.valor_total)}</span>
                                                    </div>

                                                    <div>
                                                        <strong>Data de conclusão</strong>
                                                        <span>{formatarData(ordem.data_conclusao)}</span>
                                                    </div>

                                                    <div>
                                                        <strong>Resposta do orçamento</strong>
                                                        <span>
                                                            {formatarData(ordem.data_resposta_orcamento)}
                                                        </span>
                                                    </div>
                                                </div>

                                                {(ordem.status_orcamento || "PENDENTE") === "PENDENTE" && ["PENDENTE", "ABERTA"].includes(ordem.status) && (
                                                    <div className="cliente-orcamento-box">
                                                        <label className="form-label">
                                                            Observação para a oficina
                                                        </label>

                                                        <textarea
                                                            className="form-control"
                                                            rows="3"
                                                            value={observacoes[ordem.id] || ""}
                                                            onChange={(e) =>
                                                                setObservacoes({
                                                                    ...observacoes,
                                                                    [ordem.id]: e.target.value,
                                                                })
                                                            }
                                                            placeholder="Opcional: deixe uma observação sobre o orçamento"
                                                        ></textarea>

                                                        <div className="cliente-orcamento-actions">
                                                            <button
                                                                className="btn btn-success"
                                                                disabled={respondendoId === ordem.id}
                                                                onClick={() =>
                                                                    responderOrcamento(ordem.id, "APROVADO")
                                                                }
                                                            >
                                                                <i className="bi bi-check-circle me-1"></i>
                                                                Aprovar orçamento
                                                            </button>

                                                            <button
                                                                className="btn btn-outline-danger"
                                                                disabled={respondendoId === ordem.id}
                                                                onClick={() =>
                                                                    responderOrcamento(ordem.id, "REPROVADO")
                                                                }
                                                            >
                                                                <i className="bi bi-x-circle me-1"></i>
                                                                Reprovar orçamento
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}

                                                {(ordem.status_orcamento || "PENDENTE") !== "PENDENTE" && (
                                                    <div className="cliente-orcamento-respondido">
                                                        {ordem.aprovacao_manual ? <>
                                                            <strong>Aprovação registrada pela oficina</strong>
                                                            <p>A autorização foi informada à oficina por outro meio e registrada no atendimento. Este registro não é uma assinatura digital no portal.</p>
                                                        </> : <>
                                                            <strong>Observação enviada:</strong>
                                                            <p>{ordem.observacao_cliente || "Nenhuma observação."}</p>
                                                        </>}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>
                    </>
                )}
            </main>
        </div>
    );
}

export default ClienteArea;