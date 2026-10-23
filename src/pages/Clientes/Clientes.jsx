import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import { useAtualizacaoTempoReal } from "../../services/adminRealtime";
import { useAuth } from "../../context/AuthContext";
import { confirmarExclusao, avisarErroOperacao } from "../../services/confirmacao";
import CamposVeiculo, { VEICULO_VAZIO } from "../../components/CamposVeiculo";
import { mascaraCpfCnpj, mascaraTelefone, somenteDigitos, combustivelLabel } from "../../services/mascarasCadastro";

function Clientes() {
    const { usuario } = useAuth();
    const navigate = useNavigate();
    const podeExcluir = ["ADMINISTRADOR", "GERENTE"].includes(usuario?.perfil);

    const [clientes, setClientes] = useState([]);
    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");

    const [modalAberto, setModalAberto] = useState(false);
    const [modalVisualizar, setModalVisualizar] = useState(false);
    const [clienteEditando, setClienteEditando] = useState(null);
    const [clienteVisualizando, setClienteVisualizando] = useState(null);
    const [veiculosCliente, setVeiculosCliente] = useState([]);
    const [ordensCliente, setOrdensCliente] = useState([]);
    const [carregandoDetalhes, setCarregandoDetalhes] = useState(false);
    const [erroDetalhes, setErroDetalhes] = useState("");

    const [filtros, setFiltros] = useState({
        nome: "",
        telefone: "",
        cpf_cnpj: "",
        email: "",
    });

    const [form, setForm] = useState({ nome: "", cpf_cnpj: "", email: "", telefone: "", endereco: "", sem_email: false });
    const [novosVeiculos, setNovosVeiculos] = useState([]);
    const [veiculosExistentes, setVeiculosExistentes] = useState([]);
    const [buscandoVeiculos, setBuscandoVeiculos] = useState(false);

    async function carregarClientes() {
        try {
            setCarregando(true);
            setErro("");

            const response = await api.get("/clientes");
            setClientes(response.data);
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao carregar clientes.");
        } finally {
            setCarregando(false);
        }
    }

    useAtualizacaoTempoReal(["clientes"], carregarClientes);

    useEffect(() => {
        carregarClientes();
    }, []);

    function limparFormulario() {
        setForm({ nome: "", cpf_cnpj: "", email: "", telefone: "", endereco: "", sem_email: false });
        setNovosVeiculos([]);
        setVeiculosExistentes([]);
        setClienteEditando(null);
    }

    function limparFiltros() {
        setFiltros({
            nome: "",
            telefone: "",
            cpf_cnpj: "",
            email: "",
        });
    }

    function abrirModalNovoCliente() {
        limparFormulario();
        setErro("");
        setSucesso("");
        setModalAberto(true);
    }

    async function abrirModalEditarCliente(cliente) {
        setClienteEditando(cliente);
        setErro("");
        setSucesso("");

        setForm({
            nome: cliente.nome || "",
            cpf_cnpj: cliente.cpf_cnpj || "",
            email: cliente.email || "",
            telefone: mascaraTelefone(cliente.telefone || ""),
            endereco: cliente.endereco || "",
            sem_email: Boolean(cliente.sem_email || !cliente.email),
        });
        setNovosVeiculos([]);
        setVeiculosExistentes([]);
        setModalAberto(true);
        setBuscandoVeiculos(true);
        try {
            const response = await api.get('/veiculo-cliente');
            setVeiculosExistentes((response.data || [])
                .filter(v => Number(v.cliente_id) === Number(cliente.id) && !v.data_fim && v.veiculo)
                .map(v => ({ ...v.veiculo, alterado: false })));
        } catch (err) {
            setErro(err.response?.data?.mensagem || 'Não foi possível carregar os veículos vinculados.');
        } finally { setBuscandoVeiculos(false); }
    }

    async function abrirVisualizarCliente(cliente) {
        setClienteVisualizando(cliente);
        setVeiculosCliente([]);
        setOrdensCliente([]);
        setErroDetalhes("");
        setModalVisualizar(true);
        setCarregandoDetalhes(true);

        const [vinculosResult, ordensResult] = await Promise.allSettled([
            api.get("/veiculo-cliente"),
            api.get("/ordens-servico"),
        ]);

        if (vinculosResult.status === "fulfilled") {
            setVeiculosCliente(
                (vinculosResult.value.data || [])
                    .filter((vinculo) => Number(vinculo.cliente_id) === Number(cliente.id))
                    .map((vinculo) => vinculo.veiculo)
                    .filter(Boolean)
            );
        }

        if (ordensResult.status === "fulfilled") {
            setOrdensCliente(
                (ordensResult.value.data || [])
                    .filter((ordem) => Number(ordem.cliente_id) === Number(cliente.id))
                    .sort((a, b) => Number(b.id) - Number(a.id))
            );
        }

        if (vinculosResult.status === "rejected" || ordensResult.status === "rejected") {
            setErroDetalhes("Alguns dados relacionados não puderam ser carregados.");
        }

        setCarregandoDetalhes(false);
    }

    function traduzirStatus(status) {
        return ({
            PENDENTE: "Pendente",
            ABERTA: "Aberta",
            EM_ANDAMENTO: "Em andamento",
            CONCLUIDA: "Concluída",
            ENCERRADA: "Encerrada",
            CANCELADA: "Cancelada",
        })[status] || status;
    }

    function fecharModal() {
        setModalAberto(false);
        limparFormulario();
        setErro("");
    }

    function handleChange(e) {
        const { name, value } = e.target;

        setForm(atual => ({ ...atual,
            [name]: name === 'cpf_cnpj' ? mascaraCpfCnpj(value) : name === 'telefone' ? mascaraTelefone(value) : value,
        }));
    }

    function handleFiltroChange(e) {
        const { name, value } = e.target;

        setFiltros({
            ...filtros,
            [name]: value,
        });
    }

    async function handleSubmit(e) {
        e.preventDefault();

        try {
            setSalvando(true);
            setErro("");
            setSucesso("");

            if (!form.nome.trim() || ![11,14].includes(somenteDigitos(form.cpf_cnpj).length) || ![10,11].includes(somenteDigitos(form.telefone).length)) {
                setErro('Preencha nome, CPF/CNPJ e telefone com DDD válidos.');
                return;
            }
            if (!form.sem_email && form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
                setErro('Informe um e-mail válido ou marque Cliente sem e-mail.'); return;
            }
            const payload = {
                ...form,
                email: form.sem_email ? null : form.email.trim() || null,
                sem_email: form.sem_email || !form.email.trim(),
                veiculos_novos: novosVeiculos,
                veiculos_editar: veiculosExistentes.filter(v => v.alterado).map(({ alterado, ...v }) => v),
            };
            if (clienteEditando) {
                await api.put(`/clientes/${clienteEditando.id}`, payload);
                setSucesso("Cliente atualizado com sucesso.");
            } else {
                await api.post("/clientes", payload);
                setSucesso("Cliente cadastrado com sucesso.");
            }

            fecharModal();
            carregarClientes();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao salvar cliente.");
        } finally {
            setSalvando(false);
        }
    }

    async function deletarCliente(id) {
        const confirmar = await confirmarExclusao({
            titulo: "Excluir cliente?",
            mensagem: "O cliente será removido se não possuir histórico que precise ser preservado.",
        });

        if (!confirmar) return;

        try {
            setErro("");
            setSucesso("");

            await api.delete(`/clientes/${id}`);

            setSucesso("Cliente excluído com sucesso.");
            carregarClientes();
        } catch (error) {
            await avisarErroOperacao({ titulo: "Não foi possível excluir cliente", mensagem: error.response?.data?.mensagem || "Erro ao excluir cliente." });
        }
    }

    function abrirOrdemVinculada(ordemId) {
        setModalVisualizar(false);
        navigate("/ordens-servico", { state: { abrirOsId: Number(ordemId) } });
    }

    const clientesFiltrados = clientes.filter((cliente) => {
        const nome = cliente.nome?.toLowerCase() || "";
        const telefone = somenteDigitos(cliente.telefone);
        const cpfCnpj = somenteDigitos(cliente.cpf_cnpj);
        const email = cliente.email?.toLowerCase() || "";

        return (
            nome.includes(filtros.nome.toLowerCase()) &&
            telefone.includes(somenteDigitos(filtros.telefone)) &&
            cpfCnpj.includes(somenteDigitos(filtros.cpf_cnpj)) &&
            email.includes(filtros.email.toLowerCase())
        );
    });

    return (
        <div>
            <div className="page-title d-flex justify-content-between align-items-center">
                <div>
                    <h1>Clientes</h1>
                    <p>Gerenciamento de clientes da oficina.</p>
                </div>

                <button className="btn btn-primary" onClick={abrirModalNovoCliente}>
                    <i className="bi bi-plus-lg me-2"></i>
                    Novo cliente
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
                            Busque clientes por nome, telefone, CPF/CNPJ ou e-mail.
                        </p>
                    </div>

                    <button className="btn btn-outline-secondary btn-sm" onClick={limparFiltros}>
                        <i className="bi bi-x-circle me-1"></i>
                        Limpar filtros
                    </button>
                </div>

                <div className="row g-3">
                    <div className="col-md-3">
                        <label className="form-label">Nome</label>
                        <input
                            type="text"
                            name="nome"
                            className="form-control"
                            value={filtros.nome}
                            onChange={handleFiltroChange}
                            placeholder="Buscar por nome"
                        />
                    </div>

                    <div className="col-md-3">
                        <label className="form-label">Telefone</label>
                        <input
                            type="text"
                            name="telefone"
                            className="form-control"
                            value={filtros.telefone}
                            onChange={handleFiltroChange}
                            placeholder="Buscar por telefone"
                        />
                    </div>

                    <div className="col-md-3">
                        <label className="form-label">CPF/CNPJ</label>
                        <input
                            type="text"
                            name="cpf_cnpj"
                            className="form-control"
                            value={filtros.cpf_cnpj}
                            onChange={handleFiltroChange}
                            placeholder="Buscar por CPF/CNPJ"
                        />
                    </div>

                    <div className="col-md-3">
                        <label className="form-label">E-mail</label>
                        <input
                            type="text"
                            name="email"
                            className="form-control"
                            value={filtros.email}
                            onChange={handleFiltroChange}
                            placeholder="Buscar por e-mail"
                        />
                    </div>
                </div>
            </div>

            <div className="metric-card">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <h5 className="fw-bold mb-1">Lista de clientes</h5>
                        <p className="text-muted mb-0">
                            Exibindo {clientesFiltrados.length} de {clientes.length} clientes.
                        </p>
                    </div>

                    <button
                        className="btn btn-outline-primary btn-sm"
                        onClick={carregarClientes}
                        disabled={carregando}
                    >
                        <i className="bi bi-arrow-clockwise me-1"></i>
                        {carregando ? "Atualizando..." : "Atualizar"}
                    </button>
                </div>

                {carregando ? (
                    <p className="text-muted mb-0">Carregando clientes...</p>
                ) : clientesFiltrados.length === 0 ? (
                    <p className="text-muted mb-0">Nenhum cliente encontrado.</p>
                ) : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Nome</th>
                                    <th>CPF/CNPJ</th>
                                    <th>E-mail</th>
                                    <th>Telefone</th>
                                    <th className="text-end">Ações</th>
                                </tr>
                            </thead>

                            <tbody>
                                {clientesFiltrados.map((cliente) => (
                                    <tr key={cliente.id}>
                                        <td>{cliente.id}</td>
                                        <td>{cliente.nome}</td>
                                        <td>{cliente.cpf_cnpj}</td>
                                        <td>{cliente.email || <span className="text-muted">Sem e-mail</span>}</td>
                                        <td>{cliente.telefone}</td>
                                        <td className="text-end">
                                            <button
                                                className="btn btn-sm btn-outline-secondary me-2"
                                                onClick={() => abrirVisualizarCliente(cliente)}
                                            >
                                                <i className="bi bi-eye me-1"></i>
                                                Visualizar
                                            </button>

                                            <button
                                                className="btn btn-sm btn-outline-primary me-2"
                                                onClick={() => abrirModalEditarCliente(cliente)}
                                            >
                                                <i className="bi bi-pencil-square me-1"></i>
                                                Editar
                                            </button>

                                            {podeExcluir && (
                                                <button
                                                    className="btn btn-sm btn-outline-danger"
                                                    onClick={() => deletarCliente(cliente.id)}
                                                >
                                                    <i className="bi bi-trash me-1"></i>
                                                    Excluir
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {modalVisualizar && clienteVisualizando && (
                <div className="modal-overlay">
                    <div className="modal-box modal-box-xl">
                        <div className="modal-header-custom">
                            <div>
                                <h5>Cliente #{clienteVisualizando.id}</h5>
                                <p>Dados do cadastro, veículos vinculados e ordens de serviço.</p>
                            </div>
                            <button className="modal-close" onClick={() => setModalVisualizar(false)}>
                                <i className="bi bi-x-lg"></i>
                            </button>
                        </div>

                        <div className="modal-form-area">
                            <div className="row g-3 mb-4">
                                <div className="col-md-6"><strong>Nome</strong><div>{clienteVisualizando.nome}</div></div>
                                <div className="col-md-6"><strong>CPF/CNPJ</strong><div>{clienteVisualizando.cpf_cnpj}</div></div>
                                <div className="col-md-6"><strong>Telefone</strong><div>{clienteVisualizando.telefone}</div></div>
                                <div className="col-md-6"><strong>E-mail</strong><div>{clienteVisualizando.email || 'Sem e-mail'}</div></div>
                                <div className="col-12"><strong>Endereço</strong><div>{clienteVisualizando.endereco || 'Não informado'}</div></div>
                            </div>

                            {erroDetalhes && <div className="alert alert-warning">{erroDetalhes}</div>}
                            {carregandoDetalhes ? (
                                <p className="text-muted">Carregando dados vinculados...</p>
                            ) : (
                                <>
                                    <hr />
                                    <h6 className="fw-bold">Veículos vinculados</h6>
                                    {veiculosCliente.length === 0 ? (
                                        <p className="text-muted small">Nenhum veículo vinculado.</p>
                                    ) : (
                                        <div className="table-responsive mb-4">
                                            <table className="table table-sm align-middle">
                                                <thead><tr><th>Placa</th><th>Marca</th><th>Modelo</th><th>Combustível</th><th>Observações</th></tr></thead>
                                                <tbody>
                                                    {veiculosCliente.map((veiculo) => (
                                                        <tr key={veiculo.id}>
                                                            <td>{veiculo.placa}</td>
                                                            <td>{veiculo.marca || '—'}</td>
                                                            <td>{veiculo.modelo}</td>
                                                            <td>{combustivelLabel(veiculo.combustivel)}</td>
                                                            <td>{veiculo.observacoes || "-"}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}

                                    <h6 className="fw-bold">Ordens de serviço</h6>
                                    {ordensCliente.length === 0 ? (
                                        <p className="text-muted small">Nenhuma ordem de serviço vinculada.</p>
                                    ) : (
                                        <div className="table-responsive">
                                            <table className="table table-sm align-middle">
                                                <thead><tr><th>OS</th><th>Veículo</th><th>Solicitação</th><th>Status</th><th className="text-end">Ação</th></tr></thead>
                                                <tbody>
                                                    {ordensCliente.map((ordem) => (
                                                        <tr key={ordem.id}>
                                                            <td>#{ordem.id}</td>
                                                            <td>{ordem.veiculo ? `${ordem.veiculo.placa} - ${ordem.veiculo.modelo}` : "-"}</td>
                                                            <td>{ordem.solicitado}</td>
                                                            <td>{traduzirStatus(ordem.status)}</td>
                                                            <td className="text-end">
                                                                <button
                                                                    className="btn btn-sm btn-outline-primary"
                                                                    onClick={() => abrirOrdemVinculada(ordem.id)}
                                                                >
                                                                    <i className="bi bi-box-arrow-up-right me-1"></i>
                                                                    Abrir OS
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="modal-actions">
                            <button className="btn btn-outline-secondary" onClick={() => setModalVisualizar(false)}>
                                Fechar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {modalAberto && (
                <div className="modal-overlay">
                    <div className="modal-box modal-box-xl">
                        <div className="modal-header-custom">
                            <div>
                                <h5>{clienteEditando ? "Editar cliente" : "Novo cliente"}</h5>
                                <p>
                                    {clienteEditando
                                        ? "Atualize as informações do cliente."
                                        : "Preencha os dados para cadastrar um novo cliente."}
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
                                <div className="col-md-12">
                                    <label className="form-label">Nome</label>
                                    <input
                                        type="text"
                                        name="nome"
                                        className="form-control"
                                        value={form.nome}
                                        onChange={handleChange}
                                        placeholder="Nome do cliente"
                                    />
                                </div>

                                <div className="col-md-6">
                                    <label className="form-label">CPF/CNPJ</label>
                                    <input
                                        type="text"
                                        name="cpf_cnpj"
                                        className="form-control"
                                        value={form.cpf_cnpj}
                                        onChange={handleChange}
                                        placeholder="000.000.000-00"
                                        inputMode="numeric"
                                        maxLength={18}
                                        required
                                    />
                                </div>

                                <div className="col-md-6">
                                    <label className="form-label">Telefone</label>
                                    <input
                                        type="text"
                                        name="telefone"
                                        className="form-control"
                                        value={form.telefone}
                                        onChange={handleChange}
                                        placeholder="(49) 99999-9999"
                                        inputMode="tel"
                                        maxLength={15}
                                        required
                                    />
                                </div>

                                <div className="col-12">
                                    <label className="form-label">Endereço</label>
                                    <input type="text" name="endereco" className="form-control" maxLength={255} value={form.endereco} onChange={handleChange} placeholder="Rua, número, bairro, cidade e CEP (opcional)" />
                                </div>
                                <div className="col-12">
                                    <label className="d-flex align-items-center gap-2">
                                        <input type="checkbox" checked={form.sem_email} onChange={e => setForm(atual => ({ ...atual, sem_email: e.target.checked, email: e.target.checked ? '' : atual.email }))}/>
                                        Cliente sem e-mail
                                    </label>
                                    {form.sem_email && <small className="text-muted d-block mt-1">O cliente poderá receber orçamento por WhatsApp, mas não poderá entrar no portal por código de e-mail até cadastrar um endereço eletrônico.</small>}
                                </div>
                                {!form.sem_email && <div className="col-md-12">
                                    <label className="form-label">E-mail (opcional)</label>
                                    <input
                                        type="email"
                                        name="email"
                                        className="form-control"
                                        value={form.email}
                                        onChange={handleChange}
                                        placeholder="email@exemplo.com"
                                    />
                                </div>}
                                <div className="col-12 mt-4">
                                    <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap mb-2">
                                        <div><strong>Veículos do cliente</strong><div className="text-muted small">Cadastre um veículo agora ou edite os que já estão vinculados.</div></div>
                                        <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setNovosVeiculos(lista => [...lista, { ...VEICULO_VAZIO }])}><i className="bi bi-plus-lg me-1"/>Adicionar veículo</button>
                                    </div>
                                    {buscandoVeiculos && <p className="text-muted">Carregando veículos...</p>}
                                    {veiculosExistentes.map((v, i) => <div className="cliente-veiculo-grupo" key={v.id}>
                                        <strong>Veículo cadastrado #{v.id}</strong>
                                        <CamposVeiculo prefixo={`cliente-existente-${v.id}`} valor={v} onChange={novo => setVeiculosExistentes(lista => lista.map((item, j) => i === j ? { ...novo, alterado: true } : item))}/>
                                    </div>)}
                                    {novosVeiculos.map((v, i) => <div className="cliente-veiculo-grupo" key={`novo-${i}`}>
                                        <div className="d-flex align-items-center justify-content-between mb-2"><strong>Novo veículo {i+1}</strong><button type="button" className="btn btn-outline-danger btn-sm" onClick={() => setNovosVeiculos(lista => lista.filter((_, j) => i !== j))}>Remover</button></div>
                                        <CamposVeiculo prefixo={`cliente-novo-${i}`} valor={v} onChange={novo => setNovosVeiculos(lista => lista.map((item, j) => j === i ? novo : item))}/>
                                    </div>)}
                                    {!veiculosExistentes.length && !novosVeiculos.length && <p className="text-muted small mb-0">Nenhum veículo adicionado. Você pode cadastrar o cliente sem veículo.</p>}
                                </div>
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
                                        : clienteEditando
                                            ? "Salvar alterações"
                                            : "Cadastrar cliente"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Clientes;