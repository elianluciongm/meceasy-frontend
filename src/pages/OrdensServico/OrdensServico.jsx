import { useEffect, useState } from "react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";


function OrdensServico() {
    const { usuario } = useAuth();

    const [ordens, setOrdens] = useState([]);
    const [clientes, setClientes] = useState([]);
    const [veiculos, setVeiculos] = useState([]);
    const [vinculos, setVinculos] = useState([]);

    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [alterandoStatusId, setAlterandoStatusId] = useState(null);

    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");

    const [modalAberto, setModalAberto] = useState(false);
    const [ordemEditando, setOrdemEditando] = useState(null);

    const [fotosPendentes, setFotosPendentes] = useState([]);
    const [fotoInputKey, setFotoInputKey] = useState(Date.now());

    const [fotosVistoria, setFotosVistoria] = useState([]);
    const [carregandoFotos, setCarregandoFotos] = useState(false);

    const [filtros, setFiltros] = useState({
        cliente: "",
        veiculo: "",
        status: "",
        status_orcamento: "",
        solicitado: "",
    });

    const [form, setForm] = useState({
        cliente_id: "",
        veiculo_id: "",
        solicitado: "",
        observacoes: "",
        conclusao: "",
        status: "ABERTA",
        valor_total: "",
        orcamento_pdf: "",
        data_conclusao: "",
        status_orcamento: "PENDENTE",
        data_resposta_orcamento: "",
        observacao_cliente: "",
    });

    useEffect(() => {
        carregarDados();
    }, []);

    async function carregarDados() {
        try {
            setCarregando(true);
            setErro("");

            const [
                ordensResponse,
                clientesResponse,
                veiculosResponse,
                vinculosResponse,
            ] = await Promise.all([
                api.get("/ordens-servico"),
                api.get("/clientes"),
                api.get("/veiculos"),
                api.get("/veiculo-cliente"),
            ]);

            setOrdens(ordensResponse.data);
            setClientes(clientesResponse.data);
            setVeiculos(veiculosResponse.data);
            setVinculos(vinculosResponse.data);
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao carregar dados.");
        } finally {
            setCarregando(false);
        }
    }

    function dataHoje() {
        return new Date().toISOString().slice(0, 10);
    }

    function limparFormulario() {
        setForm({
            cliente_id: "",
            veiculo_id: "",
            solicitado: "",
            observacoes: "",
            conclusao: "",
            status: "ABERTA",
            valor_total: "",
            orcamento_pdf: "",
            data_conclusao: "",
            status_orcamento: "PENDENTE",
            data_resposta_orcamento: "",
            observacao_cliente: "",
        });

        setFotosPendentes([]);
        setFotosVistoria([]);
        setFotoInputKey(Date.now());
        setOrdemEditando(null);
    }

    function limparFiltros() {
        setFiltros({
            cliente: "",
            veiculo: "",
            status: "",
            status_orcamento: "",
            solicitado: "",
        });
    }

    function abrirModalNovaOrdem() {
        limparFormulario();
        setErro("");
        setSucesso("");
        setFotosPendentes([]);
        setFotoInputKey(Date.now());
        setModalAberto(true);
        setFotosVistoria([]);
    }

    function abrirModalEditarOrdem(ordem) {
        setOrdemEditando(ordem);
        setErro("");
        setSucesso("");

        setForm({
            cliente_id: ordem.cliente_id || "",
            veiculo_id: ordem.veiculo_id || "",
            solicitado: ordem.solicitado || "",
            observacoes: ordem.observacoes || "",
            conclusao: ordem.conclusao || "",
            status: ordem.status || "ABERTA",
            valor_total: ordem.valor_total ?? "",
            orcamento_pdf: ordem.orcamento_pdf || "",
            data_conclusao: ordem.data_conclusao
                ? String(ordem.data_conclusao).slice(0, 10)
                : "",
            status_orcamento: ordem.status_orcamento || "PENDENTE",
            data_resposta_orcamento: ordem.data_resposta_orcamento || "",
            observacao_cliente: ordem.observacao_cliente || "",
        });

        setModalAberto(true);
        carregarFotosVistoria(ordem.id);
    }

    function fecharModal() {
        setModalAberto(false);
        limparFormulario();
        setFotosPendentes([]);
        setFotosVistoria([]);
        setFotoInputKey(Date.now());
        setErro("");
    }

    function handleChange(e) {
        const { name, value } = e.target;

        if (name === "cliente_id") {
            setForm({
                ...form,
                cliente_id: value,
                veiculo_id: "",
            });

            return;
        }

        setForm({
            ...form,
            [name]: value,
        });
    }

    function handleFiltroChange(e) {
        const { name, value } = e.target;

        setFiltros({
            ...filtros,
            [name]: value,
        });
    }

    function buscarCliente(ordem) {
        if (ordem.cliente) return ordem.cliente;

        return clientes.find(
            (cliente) => Number(cliente.id) === Number(ordem.cliente_id)
        );
    }

    function buscarVeiculo(ordem) {
        if (ordem.veiculo) return ordem.veiculo;

        return veiculos.find(
            (veiculo) => Number(veiculo.id) === Number(ordem.veiculo_id)
        );
    }

    function veiculosDoClienteSelecionado() {
        if (!form.cliente_id) return [];

        const idsVeiculos = vinculos
            .filter(
                (vinculo) => Number(vinculo.cliente_id) === Number(form.cliente_id)
            )
            .map((vinculo) => Number(vinculo.veiculo_id));

        return veiculos.filter((veiculo) =>
            idsVeiculos.includes(Number(veiculo.id))
        );
    }

    function formatarValor(valor) {
        return Number(valor || 0).toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
        });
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
                return "Pendente";
        }
    }

    function classeSelectStatus(status) {
        switch (status) {
            case "ABERTA":
                return "status-select status-aberta";
            case "EM_ANDAMENTO":
                return "status-select status-andamento";
            case "CONCLUIDA":
                return "status-select status-concluida";
            case "CANCELADA":
                return "status-select status-cancelada";
            default:
                return "status-select";
        }
    }

    function classeStatusOrcamento(status) {
        switch (status) {
            case "APROVADO":
                return "badge bg-success text-white";
            case "REPROVADO":
                return "badge bg-danger text-white";
            case "PENDENTE":
            default:
                return "badge bg-warning text-white";
        }
    }

    function formatarTelefoneWhatsApp(telefone) {
        if (!telefone) return "";

        let numero = telefone.replace(/\D/g, "");

        if (numero.length === 10 || numero.length === 11) {
            numero = `55${numero}`;
        }

        return numero;
    }

    function gerarLinkPdf(ordemId) {
        const baseUrl = api.defaults.baseURL || "http://localhost:3000";
        return `${baseUrl}/pdf/ordem-servico/${ordemId}`;
    }

    function visualizarPdfOrdemServico(ordemId) {
        const linkPdf = gerarLinkPdf(ordemId);
        window.open(linkPdf, "_blank");
    }

    function enviarPdfOrdemServicoWhatsApp(ordem) {
        const cliente = buscarCliente(ordem);
        const veiculo = buscarVeiculo(ordem);

        const telefone = formatarTelefoneWhatsApp(cliente?.telefone);

        if (!telefone) {
            setErro("O cliente não possui telefone válido para WhatsApp.");
            return;
        }

        const linkPdf = gerarLinkPdf(ordem.id);

        const nomeCliente = cliente?.nome || "cliente";

        const textoVeiculo = veiculo
            ? `${veiculo.placa} - ${veiculo.modelo}`
            : "seu veículo";

        const mensagem = `Olá, ${nomeCliente}! Segue o PDF da ordem de serviço do veículo ${textoVeiculo}.

Acesse pelo link:
${linkPdf}

Qualquer dúvida, estamos à disposição.`;

        const url = `https://wa.me/${telefone}?text=${encodeURIComponent(
            mensagem
        )}`;

        window.open(url, "_blank");
    }

    function enviarWhatsAppConclusao(ordem) {
        const cliente = buscarCliente(ordem);
        const veiculo = buscarVeiculo(ordem);

        const telefone = formatarTelefoneWhatsApp(cliente?.telefone);

        if (!telefone) {
            setErro("O cliente não possui telefone válido para WhatsApp.");
            return;
        }

        const nomeCliente = cliente?.nome || "cliente";

        const textoVeiculo = veiculo
            ? `${veiculo.placa} - ${veiculo.modelo}`
            : "seu veículo";

        const mensagem = `Olá, ${nomeCliente}! Seu veículo ${textoVeiculo} está pronto para retirada. Qualquer dúvida, estamos à disposição.`;

        const url = `https://wa.me/${telefone}?text=${encodeURIComponent(
            mensagem
        )}`;

        window.open(url, "_blank");
    }

    async function alterarStatusOrdem(ordem, novoStatus) {
        if (ordem.status === novoStatus) return;

        try {
            setAlterandoStatusId(ordem.id);
            setErro("");
            setSucesso("");

            const dados = {
                cliente_id: Number(ordem.cliente_id),
                veiculo_id: Number(ordem.veiculo_id),
                usuario_id: Number(ordem.usuario_id || usuario?.id),
                solicitado: ordem.solicitado,
                observacoes: ordem.observacoes || null,
                conclusao: ordem.conclusao || null,
                status: novoStatus,
                valor_total: Number(ordem.valor_total || 0),
                orcamento_pdf: ordem.orcamento_pdf || null,
                data_conclusao:
                    novoStatus === "CONCLUIDA"
                        ? ordem.data_conclusao || dataHoje()
                        : ordem.data_conclusao || null,
                status_orcamento: ordem.status_orcamento || "PENDENTE",
                data_resposta_orcamento: ordem.data_resposta_orcamento || null,
                observacao_cliente: ordem.observacao_cliente || null,
            };

            await api.put(`/ordens-servico/${ordem.id}`, dados);

            await carregarDados();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao alterar status da OS.");
        } finally {
            setAlterandoStatusId(null);
        }
    }

    function handleSelecionarFotos(e) {
        const arquivos = Array.from(e.target.files || []);

        if (arquivos.length === 0) return;

        const imagens = arquivos.filter((arquivo) =>
            arquivo.type.startsWith("image/")
        );

        if (imagens.length !== arquivos.length) {
            setErro("Envie apenas arquivos de imagem.");
        }

        setFotosPendentes((fotosAtuais) => [...fotosAtuais, ...imagens]);
        setFotoInputKey(Date.now());
    }

    function removerFotoPendente(indexFoto) {
        setFotosPendentes((fotosAtuais) =>
            fotosAtuais.filter((_, index) => index !== indexFoto)
        );
    }

    async function enviarFotosDaOrdem(ordemId) {
        if (!ordemId || fotosPendentes.length === 0) return;

        const envios = fotosPendentes.map((foto) => {
            const formData = new FormData();

            formData.append("ordem_servico_id", ordemId);
            formData.append("foto", foto);

            return api.post("/fotos-vistoria", formData, {
                headers: {
                    "Content-Type": "multipart/form-data",
                },
            });
        });

        await Promise.all(envios);
    }

    function montarUrlFoto(caminho) {
        if (!caminho) return "";

        if (caminho.startsWith("http")) {
            return caminho;
        }

        const baseUrl = api.defaults.baseURL || "http://localhost:3000";

        return `${baseUrl}${caminho}`;
    }

    async function carregarFotosVistoria(ordemId) {
        if (!ordemId) return;

        try {
            setCarregandoFotos(true);
            setErro("");

            const response = await api.get(`/fotos-vistoria/ordem-servico/${ordemId}`);

            setFotosVistoria(response.data || []);
        } catch (error) {
            setErro(
                error.response?.data?.mensagem || "Erro ao carregar fotos da vistoria."
            );
        } finally {
            setCarregandoFotos(false);
        }
    }

    async function deletarFotoVistoria(id) {
        const confirmar = window.confirm("Deseja realmente excluir esta foto da vistoria?");

        if (!confirmar) return;

        try {
            setErro("");
            setSucesso("");

            await api.delete(`/fotos-vistoria/${id}`);

            setSucesso("Foto da vistoria excluída com sucesso.");

            if (ordemEditando?.id) {
                await carregarFotosVistoria(ordemEditando.id);
            }
        } catch (error) {
            setErro(
                error.response?.data?.mensagem || "Erro ao excluir foto da vistoria."
            );
        }
    }

    async function handleSubmit(e) {
        e.preventDefault();

        try {
            setSalvando(true);
            setErro("");
            setSucesso("");

            if (!form.cliente_id || !form.veiculo_id || !form.solicitado) {
                setErro("Cliente, veículo e solicitação são obrigatórios.");
                return;
            }

            const dados = {
                cliente_id: Number(form.cliente_id),
                veiculo_id: Number(form.veiculo_id),
                usuario_id: Number(usuario?.id),
                solicitado: form.solicitado,
                observacoes: form.observacoes || null,
                conclusao: form.conclusao || null,
                status: form.status,
                valor_total: Number(form.valor_total || 0),
                orcamento_pdf: form.orcamento_pdf || null,
                data_conclusao:
                    form.status === "CONCLUIDA"
                        ? form.data_conclusao || dataHoje()
                        : form.data_conclusao || null,
                status_orcamento: form.status_orcamento || "PENDENTE",
                data_resposta_orcamento: form.data_resposta_orcamento || null,
                observacao_cliente: form.observacao_cliente || null,
            };

            let ordemIdParaFotos = null;

            if (ordemEditando) {
                await api.put(`/ordens-servico/${ordemEditando.id}`, dados);
                ordemIdParaFotos = ordemEditando.id;
            } else {
                const response = await api.post("/ordens-servico", dados);
                ordemIdParaFotos = response.data?.ordem_servico?.id;
            }

            if (fotosPendentes.length > 0) {
                if (!ordemIdParaFotos) {
                    throw new Error("Não foi possível identificar a OS para enviar as fotos.");
                }

                await enviarFotosDaOrdem(ordemIdParaFotos);
            }

            if (ordemEditando) {
                setSucesso(
                    fotosPendentes.length > 0
                        ? "Ordem de serviço atualizada e fotos enviadas com sucesso."
                        : "Ordem de serviço atualizada com sucesso."
                );
            } else {
                setSucesso(
                    fotosPendentes.length > 0
                        ? "Ordem de serviço cadastrada e fotos enviadas com sucesso."
                        : "Ordem de serviço cadastrada com sucesso."
                );
            }

            fecharModal();
            await carregarDados();
        } catch (error) {
            setErro(
                error.response?.data?.mensagem ||
                error.message ||
                "Erro ao salvar ordem de serviço."
            );
        } finally {
            setSalvando(false);
        }
    }
    async function deletarOrdem(id) {
        const confirmar = window.confirm(
            "Deseja realmente excluir esta ordem de serviço?"
        );

        if (!confirmar) return;

        try {
            setErro("");
            setSucesso("");

            await api.delete(`/ordens-servico/${id}`);

            setSucesso("Ordem de serviço excluída com sucesso.");
            carregarDados();
        } catch (error) {
            setErro(
                error.response?.data?.mensagem || "Erro ao excluir ordem de serviço."
            );
        }
    }

    const ordensFiltradas = ordens.filter((ordem) => {
        const cliente = buscarCliente(ordem);
        const veiculo = buscarVeiculo(ordem);

        const nomeCliente = cliente?.nome?.toLowerCase() || "";
        const textoVeiculo = `${veiculo?.placa || ""} ${veiculo?.modelo || ""
            }`.toLowerCase();
        const solicitado = ordem.solicitado?.toLowerCase() || "";

        const clienteConfere = nomeCliente.includes(filtros.cliente.toLowerCase());
        const veiculoConfere = textoVeiculo.includes(filtros.veiculo.toLowerCase());

        const statusConfere =
            filtros.status === "" ? true : ordem.status === filtros.status;

        const statusOrcamentoConfere =
            filtros.status_orcamento === ""
                ? true
                : (ordem.status_orcamento || "PENDENTE") === filtros.status_orcamento;

        const solicitadoConfere = solicitado.includes(
            filtros.solicitado.toLowerCase()
        );

        return (
            clienteConfere &&
            veiculoConfere &&
            statusConfere &&
            statusOrcamentoConfere &&
            solicitadoConfere
        );
    });

    return (
        <div>
            <div className="page-title d-flex justify-content-between align-items-center">
                <div>
                    <h1>Ordens de Serviço</h1>
                    <p>Controle de serviços, status da OS, aprovação e PDF.</p>
                </div>

                <button className="btn btn-primary" onClick={abrirModalNovaOrdem}>
                    <i className="bi bi-plus-lg me-2"></i>
                    Nova OS
                </button>
            </div>

            {erro && !modalAberto && (
                <div className="alert alert-danger" role="alert">
                    {erro}
                </div>
            )}

            {sucesso && (
                <div className="alert alert-success" role="alert">
                    {sucesso}
                </div>
            )}

            <div className="metric-card mb-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <h5 className="fw-bold mb-1">Filtros</h5>
                        <p className="text-muted mb-0">
                            Busque ordens por cliente, veículo, status ou solicitação.
                        </p>
                    </div>

                    <button
                        className="btn btn-outline-secondary btn-sm"
                        onClick={limparFiltros}
                    >
                        <i className="bi bi-x-circle me-1"></i>
                        Limpar filtros
                    </button>
                </div>

                <div className="row g-3">
                    <div className="col-md-3">
                        <label className="form-label">Cliente</label>
                        <input
                            type="text"
                            name="cliente"
                            className="form-control"
                            value={filtros.cliente}
                            onChange={handleFiltroChange}
                            placeholder="Buscar por cliente"
                        />
                    </div>

                    <div className="col-md-3">
                        <label className="form-label">Veículo</label>
                        <input
                            type="text"
                            name="veiculo"
                            className="form-control"
                            value={filtros.veiculo}
                            onChange={handleFiltroChange}
                            placeholder="Placa ou modelo"
                        />
                    </div>

                    <div className="col-md-2">
                        <label className="form-label">Status OS</label>
                        <select
                            name="status"
                            className="form-select"
                            value={filtros.status}
                            onChange={handleFiltroChange}
                        >
                            <option value="">Todos</option>
                            <option value="ABERTA">Aberta</option>
                            <option value="EM_ANDAMENTO">Em andamento</option>
                            <option value="CONCLUIDA">Concluída</option>
                            <option value="CANCELADA">Cancelada</option>
                        </select>
                    </div>

                    <div className="col-md-2">
                        <label className="form-label">Orçamento</label>
                        <select
                            name="status_orcamento"
                            className="form-select"
                            value={filtros.status_orcamento}
                            onChange={handleFiltroChange}
                        >
                            <option value="">Todos</option>
                            <option value="PENDENTE">Pendente</option>
                            <option value="APROVADO">Aprovado</option>
                            <option value="REPROVADO">Reprovado</option>
                        </select>
                    </div>

                    <div className="col-md-2">
                        <label className="form-label">Solicitação</label>
                        <input
                            type="text"
                            name="solicitado"
                            className="form-control"
                            value={filtros.solicitado}
                            onChange={handleFiltroChange}
                            placeholder="Buscar"
                        />
                    </div>
                </div>
            </div>

            <div className="metric-card">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <h5 className="fw-bold mb-1">Lista de ordens</h5>
                        <p className="text-muted mb-0">
                            Exibindo {ordensFiltradas.length} de {ordens.length} ordens.
                        </p>
                    </div>

                    <button
                        className="btn btn-outline-primary btn-sm"
                        onClick={carregarDados}
                        disabled={carregando}
                    >
                        <i className="bi bi-arrow-clockwise me-1"></i>
                        {carregando ? "Atualizando..." : "Atualizar"}
                    </button>
                </div>

                {carregando ? (
                    <p className="text-muted mb-0">Carregando ordens...</p>
                ) : ordensFiltradas.length === 0 ? (
                    <p className="text-muted mb-0">Nenhuma ordem encontrada.</p>
                ) : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Cliente</th>
                                    <th>Veículo</th>
                                    <th>Solicitado</th>
                                    <th>Status OS</th>
                                    <th>Orçamento</th>
                                    <th>Valor</th>
                                    <th>PDF</th>
                                    <th className="text-center">Ações</th>
                                    <th className="text-center">Avisar</th>
                                </tr>
                            </thead>

                            <tbody>
                                {ordensFiltradas.map((ordem) => {
                                    const cliente = buscarCliente(ordem);
                                    const veiculo = buscarVeiculo(ordem);

                                    return (
                                        <tr key={ordem.id}>
                                            <td>{ordem.id}</td>

                                            <td>
                                                <strong>{cliente?.nome || "-"}</strong>
                                                <div className="small text-muted">
                                                    {cliente?.telefone || ""}
                                                </div>
                                            </td>

                                            <td>
                                                <strong>{veiculo?.placa || "-"}</strong>
                                                <div className="small text-muted">
                                                    {veiculo?.modelo || ""}
                                                </div>
                                            </td>

                                            <td style={{ maxWidth: "260px" }}>
                                                {ordem.solicitado}
                                            </td>

                                            <td>
                                                <select
                                                    className={classeSelectStatus(ordem.status)}
                                                    value={ordem.status}
                                                    disabled={alterandoStatusId === ordem.id}
                                                    onChange={(e) =>
                                                        alterarStatusOrdem(ordem, e.target.value)
                                                    }
                                                >
                                                    <option value="ABERTA">Aberta</option>
                                                    <option value="EM_ANDAMENTO">Em andamento</option>
                                                    <option value="CONCLUIDA">Concluída</option>
                                                    <option value="CANCELADA">Cancelada</option>
                                                </select>
                                            </td>

                                            <td>
                                                <span
                                                    className={classeStatusOrcamento(
                                                        ordem.status_orcamento || "PENDENTE"
                                                    )}
                                                >
                                                    {traduzirStatusOrcamento(
                                                        ordem.status_orcamento || "PENDENTE"
                                                    )}
                                                </span>

                                                {ordem.data_resposta_orcamento && (
                                                    <div className="small text-muted mt-1">
                                                        Respondido em{" "}
                                                        {new Date(
                                                            ordem.data_resposta_orcamento
                                                        ).toLocaleDateString("pt-BR")}
                                                    </div>
                                                )}

                                                {ordem.observacao_cliente && (
                                                    <div className="small text-muted mt-1">
                                                        "{ordem.observacao_cliente}"
                                                    </div>
                                                )}
                                            </td>

                                            <td>{formatarValor(ordem.valor_total)}</td>

                                            <td>
                                                <div className="d-flex flex-column gap-2">
                                                    <button
                                                        className="btn btn-sm btn-outline-dark"
                                                        onClick={() => visualizarPdfOrdemServico(ordem.id)}
                                                    >

                                                        Visualizar
                                                    </button>

                                                    <button
                                                        className="btn btn-sm btn-outline-success"
                                                        onClick={() => enviarPdfOrdemServicoWhatsApp(ordem)}
                                                    >
                                                        <i className="bi bi-whatsapp me-1"></i>
                                                        Enviar
                                                    </button>
                                                </div>
                                            </td>

                                            <td className="text-center">
                                                <div className="d-flex justify-content-end flex-wrap gap-2">
                                                    <button
                                                        className="btn btn-sm btn-outline-primary"
                                                        onClick={() => abrirModalEditarOrdem(ordem)}
                                                    >
                                                        <i className="bi bi-pencil-square me-1"></i>
                                                        Editar
                                                    </button>

                                                    <button
                                                        className="btn btn-sm btn-outline-danger"
                                                        onClick={() => deletarOrdem(ordem.id)}
                                                    >
                                                        <i className="bi bi-trash me-1"></i>
                                                        Excluir
                                                    </button>
                                                </div>
                                            </td>

                                            <td className="text-start">
                                                <div>
                                                    {ordem.status === "CONCLUIDA" && (
                                                        <button
                                                            className="btn btn-sm btn-whatsapp"
                                                            onClick={() => enviarWhatsAppConclusao(ordem)}
                                                        >
                                                            <i className="bi bi-whatsapp me-1"></i>
                                                            Avisar
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {modalAberto && (
                <div className="modal-overlay">
                    <div className="modal-box">
                        <div className="modal-header-custom">
                            <div>
                                <h5>
                                    {ordemEditando
                                        ? "Editar ordem de serviço"
                                        : "Nova ordem de serviço"}
                                </h5>
                                <p>
                                    {ordemEditando
                                        ? "Atualize os dados da ordem de serviço."
                                        : "Preencha os dados para abrir uma nova ordem de serviço."}
                                </p>
                            </div>

                            <button className="modal-close" onClick={fecharModal}>
                                <i className="bi bi-x-lg"></i>
                            </button>
                        </div>

                        {erro && (
                            <div className="alert alert-danger" role="alert">
                                {erro}
                            </div>
                        )}

                        <form onSubmit={handleSubmit}>
                            <div className="row g-3 modal-form-area">
                                <div className="col-md-6">
                                    <label className="form-label">Cliente</label>
                                    <select
                                        name="cliente_id"
                                        className="form-select"
                                        value={form.cliente_id}
                                        onChange={handleChange}
                                    >
                                        <option value="">Selecione</option>
                                        {clientes.map((cliente) => (
                                            <option key={cliente.id} value={cliente.id}>
                                                {cliente.nome}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="col-md-6">
                                    <label className="form-label">Veículo</label>
                                    <select
                                        name="veiculo_id"
                                        className="form-select"
                                        value={form.veiculo_id}
                                        onChange={handleChange}
                                        disabled={!form.cliente_id}
                                    >
                                        <option value="">
                                            {form.cliente_id
                                                ? "Selecione"
                                                : "Selecione um cliente primeiro"}
                                        </option>

                                        {veiculosDoClienteSelecionado().map((veiculo) => (
                                            <option key={veiculo.id} value={veiculo.id}>
                                                {veiculo.placa} - {veiculo.modelo}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="col-md-12">
                                    <label className="form-label">Solicitado</label>
                                    <textarea
                                        name="solicitado"
                                        className="form-control"
                                        rows="3"
                                        value={form.solicitado}
                                        onChange={handleChange}
                                        placeholder="Descreva o problema informado pelo cliente"
                                    ></textarea>
                                </div>

                                <div className="col-md-12">
                                    <label className="form-label">Observações da oficina</label>
                                    <textarea
                                        name="observacoes"
                                        className="form-control"
                                        rows="3"
                                        value={form.observacoes}
                                        onChange={handleChange}
                                        placeholder="Observações internas ou diagnóstico inicial"
                                    ></textarea>
                                </div>

                                <div className="col-md-12">
                                    <label className="form-label">Conclusão</label>
                                    <textarea
                                        name="conclusao"
                                        className="form-control"
                                        rows="3"
                                        value={form.conclusao}
                                        onChange={handleChange}
                                        placeholder="Conclusão do serviço"
                                    ></textarea>
                                </div>

                                <div className="col-md-4">
                                    <label className="form-label">Status da OS</label>
                                    <select
                                        name="status"
                                        className="form-select"
                                        value={form.status}
                                        onChange={handleChange}
                                    >
                                        <option value="ABERTA">Aberta</option>
                                        <option value="EM_ANDAMENTO">Em andamento</option>
                                        <option value="CONCLUIDA">Concluída</option>
                                        <option value="CANCELADA">Cancelada</option>
                                    </select>
                                </div>

                                <div className="col-md-4">
                                    <label className="form-label">Status do orçamento</label>
                                    <select
                                        name="status_orcamento"
                                        className="form-select"
                                        value={form.status_orcamento}
                                        onChange={handleChange}
                                    >
                                        <option value="PENDENTE">Pendente</option>
                                        <option value="APROVADO">Aprovado</option>
                                        <option value="REPROVADO">Reprovado</option>
                                    </select>
                                </div>

                                <div className="col-md-4">
                                    <label className="form-label">Valor total</label>
                                    <input
                                        type="number"
                                        name="valor_total"
                                        className="form-control"
                                        value={form.valor_total}
                                        onChange={handleChange}
                                        placeholder="0,00"
                                        min="0"
                                        step="0.01"
                                    />
                                </div>

                                <div className="col-md-6">
                                    <label className="form-label">Data de conclusão</label>
                                    <input
                                        type="date"
                                        name="data_conclusao"
                                        className="form-control"
                                        value={form.data_conclusao}
                                        onChange={handleChange}
                                    />
                                </div>

                                <div className="col-md-12">
                                    <div className="os-vistoria-upload-card">
                                        <div className="os-vistoria-upload-header">
                                            <div>
                                                <h6>Fotos da vistoria</h6>
                                                <p>
                                                    Selecione imagens do veículo para vincular à ordem de serviço.
                                                    As fotos serão enviadas ao salvar a OS.
                                                </p>
                                            </div>

                                            <span>{fotosPendentes.length} selecionada(s)</span>
                                        </div>

                                        <label className="dropzone os-vistoria-dropzone">
                                            <i className="bi bi-images"></i>
                                            <strong>Selecionar fotos</strong>
                                            <small>JPG, PNG ou WEBP</small>

                                            <input
                                                key={fotoInputKey}
                                                type="file"
                                                accept="image/*"
                                                multiple
                                                onChange={handleSelecionarFotos}
                                                hidden
                                            />
                                        </label>

                                        {fotosPendentes.length > 0 && (
                                            <div className="os-vistoria-preview-grid">
                                                {fotosPendentes.map((foto, index) => (
                                                    <div className="os-vistoria-preview-card" key={`${foto.name}-${index}`}>
                                                        <img
                                                            src={URL.createObjectURL(foto)}
                                                            alt={`Foto selecionada ${index + 1}`}
                                                        />

                                                        <button
                                                            type="button"
                                                            className="os-vistoria-remove"
                                                            onClick={() => removerFotoPendente(index)}
                                                            title="Remover foto"
                                                        >
                                                            <i className="bi bi-x-lg"></i>
                                                        </button>

                                                        <div className="os-vistoria-preview-info">
                                                            <span>{foto.name}</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {ordemEditando && (
                                    <div className="col-md-12">
                                        <div className="os-vistoria-upload-card">
                                            <div className="os-vistoria-upload-header">
                                                <div>
                                                    <h6>Fotos já cadastradas</h6>
                                                    <p>Imagens vinculadas a esta ordem de serviço.</p>
                                                </div>

                                                <span>{fotosVistoria.length} foto(s)</span>
                                            </div>

                                            {carregandoFotos ? (
                                                <p className="text-muted mb-0">Carregando fotos...</p>
                                            ) : fotosVistoria.length === 0 ? (
                                                <div className="os-vistoria-empty">
                                                    Nenhuma foto cadastrada para esta ordem de serviço.
                                                </div>
                                            ) : (
                                                <div className="os-vistoria-preview-grid">
                                                    {fotosVistoria.map((foto) => (
                                                        <div className="os-vistoria-preview-card" key={foto.id}>
                                                            <a
                                                                href={montarUrlFoto(foto.caminho_arquivo)}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="os-vistoria-saved-link"
                                                            >
                                                                <img
                                                                    src={montarUrlFoto(foto.caminho_arquivo)}
                                                                    alt="Foto da vistoria"
                                                                />
                                                            </a>

                                                            <button
                                                                type="button"
                                                                className="os-vistoria-remove"
                                                                onClick={() => deletarFotoVistoria(foto.id)}
                                                                title="Excluir foto"
                                                            >
                                                                <i className="bi bi-trash"></i>
                                                            </button>

                                                            <div className="os-vistoria-preview-info">
                                                                <span>Foto #{foto.id}</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {ordemEditando && (
                                    <div className="col-md-12">
                                        <div className="alert alert-light border mb-0">
                                            <strong>Resposta do cliente:</strong>

                                            <div className="mt-1">
                                                Status:{" "}
                                                <span
                                                    className={classeStatusOrcamento(
                                                        form.status_orcamento || "PENDENTE"
                                                    )}
                                                >
                                                    {traduzirStatusOrcamento(
                                                        form.status_orcamento || "PENDENTE"
                                                    )}
                                                </span>
                                            </div>

                                            {form.data_resposta_orcamento && (
                                                <div className="small text-muted mt-2">
                                                    Respondido em{" "}
                                                    {new Date(
                                                        form.data_resposta_orcamento
                                                    ).toLocaleDateString("pt-BR")}
                                                </div>
                                            )}

                                            <div className="small text-muted mt-2">
                                                Observação:{" "}
                                                {form.observacao_cliente || "Nenhuma observação."}
                                            </div>

                                            <div className="d-flex flex-wrap gap-2 mt-3">
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-dark"
                                                    onClick={() =>
                                                        visualizarPdfOrdemServico(ordemEditando.id)
                                                    }
                                                >
                                                    <i className="bi bi-eye me-1"></i>
                                                    Visualizar PDF
                                                </button>

                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-success"
                                                    onClick={() =>
                                                        enviarPdfOrdemServicoWhatsApp(ordemEditando)
                                                    }
                                                >
                                                    <i className="bi bi-whatsapp me-1"></i>
                                                    Enviar PDF
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary"
                                    onClick={fecharModal}
                                >
                                    Cancelar
                                </button>

                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={salvando}
                                >
                                    {salvando
                                        ? "Salvando..."
                                        : ordemEditando
                                            ? "Salvar alterações"
                                            : "Cadastrar OS"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default OrdensServico;