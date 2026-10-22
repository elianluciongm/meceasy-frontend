import { useEffect, useState } from "react";
import api from "../../services/api";
import { useAtualizacaoTempoReal } from "../../services/adminRealtime";
import { confirmarExclusao, avisarErroOperacao } from "../../services/confirmacao";

function Usuarios() {
    const [usuarios, setUsuarios] = useState([]);
    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");

    const [modalAberto, setModalAberto] = useState(false);
    const [usuarioEditando, setUsuarioEditando] = useState(null);

    const [filtros, setFiltros] = useState({
        nome: "",
        usuario: "",
        perfil: "",
    });

    const [form, setForm] = useState({
        nome: "",
        usuario: "",
        senha: "",
        perfil: "MECANICO",
    });

    async function carregarUsuarios() {
        try {
            setCarregando(true);
            setErro("");

            const response = await api.get("/usuarios");
            setUsuarios(response.data);
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao carregar usuários.");
        } finally {
            setCarregando(false);
        }
    }

    useAtualizacaoTempoReal(["usuarios"], carregarUsuarios);

    useEffect(() => {
        carregarUsuarios();
    }, []);

    function limparFormulario() {
        setForm({
            nome: "",
            usuario: "",
            senha: "",
            perfil: "MECANICO",
        });

        setUsuarioEditando(null);
    }

    function limparFiltros() {
        setFiltros({
            nome: "",
            usuario: "",
            perfil: "",
        });
    }

    function abrirModalNovoUsuario() {
        limparFormulario();
        setErro("");
        setSucesso("");
        setModalAberto(true);
    }

    function abrirModalEditarUsuario(usuario) {
        setUsuarioEditando(usuario);
        setErro("");
        setSucesso("");

        setForm({
            nome: usuario.nome || "",
            usuario: usuario.usuario || "",
            senha: "",
            perfil: usuario.perfil || "MECANICO",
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

            if (!form.nome || !form.usuario || !form.perfil) {
                setErro("Nome, usuário e perfil são obrigatórios.");
                return;
            }

            if (!usuarioEditando && !form.senha) {
                setErro("Senha é obrigatória para cadastrar um novo usuário.");
                return;
            }

            const dados = {
                nome: form.nome,
                usuario: form.usuario,
                perfil: form.perfil,
            };

            if (form.senha) {
                dados.senha = form.senha;
            }

            if (usuarioEditando) {
                await api.put(`/usuarios/${usuarioEditando.id}`, dados);
                setSucesso("Usuário atualizado com sucesso.");
            } else {
                await api.post("/usuarios", dados);
                setSucesso("Usuário cadastrado com sucesso.");
            }

            fecharModal();
            carregarUsuarios();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao salvar usuário.");
        } finally {
            setSalvando(false);
        }
    }

    async function deletarUsuario(id) {
        const confirmar = await confirmarExclusao({
            titulo: "Excluir usuário?",
            mensagem: "Confirme a exclusão deste usuário do sistema.",
        });

        if (!confirmar) return;

        try {
            setErro("");
            setSucesso("");

            await api.delete(`/usuarios/${id}`);

            setSucesso("Usuário excluído com sucesso.");
            carregarUsuarios();
        } catch (error) {
            await avisarErroOperacao({ titulo: "Não foi possível excluir usuário", mensagem: error.response?.data?.mensagem || "Erro ao excluir usuário." });
        }
    }

    function badgePerfil(perfil) {
        if (perfil === "ADMINISTRADOR") {
            return <span className="badge bg-primary text-white">Administrador</span>;
        }

        if (perfil === "GERENTE") {
            return <span className="badge bg-info text-dark">Gerente</span>;
        }

        return <span className="badge bg-secondary text-white">Mecânico</span>;
    }

    const usuariosFiltrados = usuarios.filter((usuarioItem) => {
        const nome = usuarioItem.nome?.toLowerCase() || "";
        const loginUsuario = usuarioItem.usuario?.toLowerCase() || "";
        const perfil = usuarioItem.perfil?.toLowerCase() || "";

        return (
            nome.includes(filtros.nome.toLowerCase()) &&
            loginUsuario.includes(filtros.usuario.toLowerCase()) &&
            perfil.includes(filtros.perfil.toLowerCase())
        );
    });

    return (
        <div>
            <div className="page-title d-flex justify-content-between align-items-center">
                <div>
                    <h1>Usuários</h1>
                    <p>Gerenciamento de usuários internos do sistema.</p>
                </div>

                <button className="btn btn-primary" onClick={abrirModalNovoUsuario}>
                    <i className="bi bi-plus-lg me-2"></i>
                    Novo usuário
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
                            Busque usuários por nome, login ou perfil.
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
                    <div className="col-md-4">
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

                    <div className="col-md-4">
                        <label className="form-label">Usuário</label>
                        <input
                            type="text"
                            name="usuario"
                            className="form-control"
                            value={filtros.usuario}
                            onChange={handleFiltroChange}
                            placeholder="Buscar por login"
                        />
                    </div>

                    <div className="col-md-4">
                        <label className="form-label">Perfil</label>
                        <select
                            name="perfil"
                            className="form-select"
                            value={filtros.perfil}
                            onChange={handleFiltroChange}
                        >
                            <option value="">Todos</option>
                            <option value="ADMINISTRADOR">Administrador</option>
                            <option value="GERENTE">Gerente</option>
                            <option value="MECANICO">Mecânico</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="metric-card">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <h5 className="fw-bold mb-1">Lista de usuários</h5>
                        <p className="text-muted mb-0">
                            Exibindo {usuariosFiltrados.length} de {usuarios.length} usuários.
                        </p>
                    </div>

                    <button
                        className="btn btn-outline-primary btn-sm"
                        onClick={carregarUsuarios}
                        disabled={carregando}
                    >
                        <i className="bi bi-arrow-clockwise me-1"></i>
                        {carregando ? "Atualizando..." : "Atualizar"}
                    </button>
                </div>

                {carregando ? (
                    <p className="text-muted mb-0">Carregando usuários...</p>
                ) : usuariosFiltrados.length === 0 ? (
                    <p className="text-muted mb-0">Nenhum usuário encontrado.</p>
                ) : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Nome</th>
                                    <th>Usuário</th>
                                    <th>Perfil</th>
                                    <th className="text-end">Ações</th>
                                </tr>
                            </thead>

                            <tbody>
                                {usuariosFiltrados.map((usuarioItem) => (
                                    <tr key={usuarioItem.id}>
                                        <td>{usuarioItem.id}</td>
                                        <td>{usuarioItem.nome}</td>
                                        <td>{usuarioItem.usuario}</td>
                                        <td>{badgePerfil(usuarioItem.perfil)}</td>
                                        <td className="text-end">
                                            <button
                                                className="btn btn-sm btn-outline-primary me-2"
                                                onClick={() => abrirModalEditarUsuario(usuarioItem)}
                                            >
                                                <i className="bi bi-pencil-square me-1"></i>
                                                Editar
                                            </button>

                                            <button
                                                className="btn btn-sm btn-outline-danger"
                                                onClick={() => deletarUsuario(usuarioItem.id)}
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
                                <h5>{usuarioEditando ? "Editar usuário" : "Novo usuário"}</h5>
                                <p>
                                    {usuarioEditando
                                        ? "Atualize as informações do usuário interno."
                                        : "Preencha os dados para cadastrar um novo usuário."}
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
                                        placeholder="Nome do usuário"
                                    />
                                </div>

                                <div className="col-md-6">
                                    <label className="form-label">Usuário</label>
                                    <input
                                        type="text"
                                        name="usuario"
                                        className="form-control"
                                        value={form.usuario}
                                        onChange={handleChange}
                                        placeholder="Ex: mecanico01"
                                    />
                                </div>

                                <div className="col-md-6">
                                    <label className="form-label">Perfil</label>
                                    <select
                                        name="perfil"
                                        className="form-select"
                                        value={form.perfil}
                                        onChange={handleChange}
                                    >
                                        <option value="ADMINISTRADOR">Administrador</option>
                                        <option value="GERENTE">Gerente</option>
                                        <option value="MECANICO">Mecânico</option>
                                    </select>
                                </div>

                                <div className="col-md-12">
                                    <label className="form-label">
                                        Senha{" "}
                                        {usuarioEditando && (
                                            <small className="text-muted">
                                                (opcional, deixe em branco para manter a senha atual)
                                            </small>
                                        )}
                                    </label>
                                    <input
                                        type="password"
                                        name="senha"
                                        className="form-control"
                                        value={form.senha}
                                        onChange={handleChange}
                                        placeholder={
                                            usuarioEditando
                                                ? "Deixe em branco para manter a senha"
                                                : "Digite a senha"
                                        }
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
                                        : usuarioEditando
                                            ? "Salvar alterações"
                                            : "Cadastrar usuário"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Usuarios;