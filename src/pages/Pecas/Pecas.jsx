import { useEffect, useState } from "react";
import api from "../../services/api";

function Pecas() {
    const [pecas, setPecas] = useState([]);
    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");

    const [modalAberto, setModalAberto] = useState(false);
    const [pecaEditando, setPecaEditando] = useState(null);

    const [filtros, setFiltros] = useState({
        nome: "",
        estoque: "",
        quantidade_min: "",
        quantidade_max: "",
    });

    const [form, setForm] = useState({
        nome: "",
        quantidade: "",
    });

    async function carregarPecas() {
        try {
            setCarregando(true);
            setErro("");

            const response = await api.get("/pecas");
            setPecas(response.data);
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao carregar peças.");
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        carregarPecas();
    }, []);

    function limparFormulario() {
        setForm({
            nome: "",
            quantidade: "",
        });

        setPecaEditando(null);
    }

    function limparFiltros() {
        setFiltros({
            nome: "",
            estoque: "",
            quantidade_min: "",
            quantidade_max: "",
        });
    }

    function abrirModalNovaPeca() {
        limparFormulario();
        setErro("");
        setSucesso("");
        setModalAberto(true);
    }

    function abrirModalEditarPeca(peca) {
        setPecaEditando(peca);
        setErro("");
        setSucesso("");

        setForm({
            nome: peca.nome || "",
            quantidade: peca.quantidade ?? "",
        });

        setModalAberto(true);
    }

    function fecharModal() {
        setModalAberto(false);
        limparFormulario();
        setErro("");
    }

    function handleChange(e) {
        const { name, value } = e.target;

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

    async function handleSubmit(e) {
        e.preventDefault();

        try {
            setSalvando(true);
            setErro("");
            setSucesso("");

            if (!form.nome) {
                setErro("Nome da peça é obrigatório.");
                return;
            }

            if (Number(form.quantidade || 0) < 0) {
                setErro("A quantidade não pode ser negativa.");
                return;
            }

            const dados = {
                nome: form.nome,
                quantidade: Number(form.quantidade || 0),
            };

            if (pecaEditando) {
                await api.put(`/pecas/${pecaEditando.id}`, dados);
                setSucesso("Peça atualizada com sucesso.");
            } else {
                await api.post("/pecas", dados);
                setSucesso("Peça cadastrada com sucesso.");
            }

            fecharModal();
            carregarPecas();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao salvar peça.");
        } finally {
            setSalvando(false);
        }
    }

    async function deletarPeca(id) {
        const confirmar = window.confirm("Deseja realmente excluir esta peça?");

        if (!confirmar) return;

        try {
            setErro("");
            setSucesso("");

            await api.delete(`/pecas/${id}`);

            setSucesso("Peça excluída com sucesso.");
            carregarPecas();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao excluir peça.");
        }
    }

    function badgeEstoque(quantidade) {
        const qtd = Number(quantidade || 0);

        if (qtd <= 0) {
            return <span className="badge bg-danger text-white">Sem estoque</span>;
        }

        if (qtd <= 3) {
            return <span className="badge bg-warning text-white">Estoque baixo</span>;
        }

        return <span className="badge bg-success  text-white">Disponível</span>;
    }

    const pecasFiltradas = pecas.filter((peca) => {
        const nome = peca.nome?.toLowerCase() || "";
        const quantidade = Number(peca.quantidade || 0);

        const nomeConfere = nome.includes(filtros.nome.toLowerCase());

        const estoqueConfere =
            filtros.estoque === ""
                ? true
                : filtros.estoque === "disponivel"
                    ? quantidade > 0
                    : filtros.estoque === "sem_estoque"
                        ? quantidade <= 0
                        : filtros.estoque === "baixo"
                            ? quantidade > 0 && quantidade <= 3
                            : true;

        const quantidadeMinConfere =
            filtros.quantidade_min === ""
                ? true
                : quantidade >= Number(filtros.quantidade_min);

        const quantidadeMaxConfere =
            filtros.quantidade_max === ""
                ? true
                : quantidade <= Number(filtros.quantidade_max);

        return (
            nomeConfere &&
            estoqueConfere &&
            quantidadeMinConfere &&
            quantidadeMaxConfere
        );
    });

    return (
        <div>
            <div className="page-title d-flex justify-content-between align-items-center">
                <div>
                    <h1>Peças</h1>
                    <p>Controle simplificado do estoque de peças.</p>
                </div>

                <button className="btn btn-primary" onClick={abrirModalNovaPeca}>
                    <i className="bi bi-plus-lg me-2"></i>
                    Nova peça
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
                            Busque peças por nome, status do estoque ou quantidade.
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
                        <label className="form-label">Nome da peça</label>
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
                        <label className="form-label">Estoque</label>
                        <select
                            name="estoque"
                            className="form-select"
                            value={filtros.estoque}
                            onChange={handleFiltroChange}
                        >
                            <option value="">Todos</option>
                            <option value="disponivel">Disponível</option>
                            <option value="baixo">Estoque baixo</option>
                            <option value="sem_estoque">Sem estoque</option>
                        </select>
                    </div>

                    <div className="col-md-3">
                        <label className="form-label">Quantidade mínima</label>
                        <input
                            type="number"
                            name="quantidade_min"
                            className="form-control"
                            value={filtros.quantidade_min}
                            onChange={handleFiltroChange}
                            placeholder="Ex: 1"
                            min="0"
                        />
                    </div>

                    <div className="col-md-3">
                        <label className="form-label">Quantidade máxima</label>
                        <input
                            type="number"
                            name="quantidade_max"
                            className="form-control"
                            value={filtros.quantidade_max}
                            onChange={handleFiltroChange}
                            placeholder="Ex: 10"
                            min="0"
                        />
                    </div>
                </div>
            </div>

            <div className="metric-card">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <h5 className="fw-bold mb-1">Lista de peças</h5>
                        <p className="text-muted mb-0">
                            Exibindo {pecasFiltradas.length} de {pecas.length} peças.
                        </p>
                    </div>

                    <button
                        className="btn btn-outline-primary btn-sm"
                        onClick={carregarPecas}
                        disabled={carregando}
                    >
                        <i className="bi bi-arrow-clockwise me-1"></i>
                        {carregando ? "Atualizando..." : "Atualizar"}
                    </button>
                </div>

                {carregando ? (
                    <p className="text-muted mb-0">Carregando peças...</p>
                ) : pecasFiltradas.length === 0 ? (
                    <p className="text-muted mb-0">Nenhuma peça encontrada.</p>
                ) : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Nome</th>
                                    <th>Quantidade</th>
                                    <th>Status</th>
                                    <th className="text-end">Ações</th>
                                </tr>
                            </thead>

                            <tbody>
                                {pecasFiltradas.map((peca) => (
                                    <tr key={peca.id}>
                                        <td>{peca.id}</td>
                                        <td>{peca.nome}</td>
                                        <td>
                                            <strong>{peca.quantidade}</strong>
                                        </td>
                                        <td>{badgeEstoque(peca.quantidade)}</td>
                                        <td className="text-end">
                                            <button
                                                className="btn btn-sm btn-outline-primary me-2"
                                                onClick={() => abrirModalEditarPeca(peca)}
                                            >
                                                <i className="bi bi-pencil-square me-1"></i>
                                                Editar
                                            </button>

                                            <button
                                                className="btn btn-sm btn-outline-danger"
                                                onClick={() => deletarPeca(peca.id)}
                                            >
                                                <i className="bi bi-trash me-1"></i>
                                                Excluir
                                            </button>
                                        </td>
                                    </tr>
                                ))}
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
                                <h5>{pecaEditando ? "Editar peça" : "Nova peça"}</h5>
                                <p>
                                    {pecaEditando
                                        ? "Atualize as informações da peça no estoque."
                                        : "Preencha os dados para cadastrar uma nova peça."}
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
                                <div className="col-md-8">
                                    <label className="form-label">Nome da peça</label>
                                    <input
                                        type="text"
                                        name="nome"
                                        className="form-control"
                                        value={form.nome}
                                        onChange={handleChange}
                                        placeholder="Ex: Filtro de óleo"
                                    />
                                </div>

                                <div className="col-md-4">
                                    <label className="form-label">Quantidade</label>
                                    <input
                                        type="number"
                                        name="quantidade"
                                        className="form-control"
                                        value={form.quantidade}
                                        onChange={handleChange}
                                        placeholder="0"
                                        min="0"
                                    />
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
                                        : pecaEditando
                                            ? "Salvar alterações"
                                            : "Cadastrar peça"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Pecas;