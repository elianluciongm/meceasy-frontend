import MenuAcoesTabela from "../../components/MenuAcoesTabela";
import { useEffect, useState } from "react";
import api from "../../services/api";
import { useAtualizacaoTempoReal } from "../../services/adminRealtime";
import { useAuth } from "../../context/AuthContext";
import { confirmarExclusao } from "../../services/confirmacao";

function Servicos() {
    const { usuario } = useAuth();
    const podeGerenciar = ["ADMINISTRADOR", "GERENTE"].includes(usuario?.perfil);
    const [servicos, setServicos] = useState([]);
    const [filtro, setFiltro] = useState("");
    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");
    const [modalAberto, setModalAberto] = useState(false);
    const [editando, setEditando] = useState(null);
    const [form, setForm] = useState({ descricao: "", valor_base: "", tempo_estimado: "" });

    async function carregar() {
        try {
            setCarregando(true);
            setErro("");
            const response = await api.get("/servicos");
            setServicos(response.data || []);
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao carregar serviços.");
        } finally {
            setCarregando(false);
        }
    }

    useAtualizacaoTempoReal(["servicos"], carregar);

    useEffect(() => { carregar(); }, []);

    function novo() {
        setEditando(null);
        setForm({ descricao: "", valor_base: "", tempo_estimado: "" });
        setErro("");
        setModalAberto(true);
    }

    function editar(servico) {
        setEditando(servico);
        setForm({
            descricao: servico.descricao || "",
            valor_base: servico.valor_base ?? "",
            tempo_estimado: servico.tempo_estimado || "",
        });
        setErro("");
        setModalAberto(true);
    }

    function fechar() {
        setModalAberto(false);
        setEditando(null);
        setErro("");
    }

    async function salvar(e) {
        e.preventDefault();
        try {
            setSalvando(true);
            setErro("");
            const valor = Number(form.valor_base || 0);
            if (!form.descricao.trim()) return setErro("Descrição do serviço é obrigatória.");
            if (!Number.isFinite(valor) || valor < 0) return setErro("Informe um valor base válido.");

            const dados = { ...form, descricao: form.descricao.trim(), valor_base: valor };
            if (editando) await api.put(`/servicos/${editando.id}`, dados);
            else await api.post("/servicos", dados);

            setSucesso(editando ? "Serviço atualizado com sucesso." : "Serviço cadastrado com sucesso.");
            fechar();
            await carregar();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao salvar serviço.");
        } finally {
            setSalvando(false);
        }
    }

    async function excluir(id) {
        const confirmar = await confirmarExclusao({
            titulo: "Excluir serviço?",
            mensagem: "Confirme a exclusão deste serviço do catálogo.",
        });
        if (!confirmar) return;
        try {
            setErro("");
            await api.delete(`/servicos/${id}`);
            setSucesso("Serviço excluído com sucesso.");
            await carregar();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao excluir serviço.");
        }
    }

    function moeda(v) {
        return Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    }

    const filtrados = servicos.filter((s) =>
        `${s.descricao || ""} ${s.tempo_estimado || ""}`.toLowerCase().includes(filtro.toLowerCase())
    );

    return (
        <div>
            <div className="page-title d-flex justify-content-between align-items-center">
                <div>
                    <h1>Serviços</h1>
                    <p>Catálogo de serviços utilizado na composição dos orçamentos.</p>
                </div>
                {podeGerenciar && (
                    <button className="btn btn-primary" onClick={novo}>
                        <i className="bi bi-plus-lg me-2"></i>Novo serviço
                    </button>
                )}
            </div>

            {erro && !modalAberto && <div className="alert alert-danger">{erro}</div>}
            {sucesso && <div className="alert alert-success">{sucesso}</div>}
            {!podeGerenciar && (
                <div className="alert alert-info">Seu perfil pode consultar o catálogo. Cadastro, edição e exclusão ficam disponíveis para Administrador e Gerente.</div>
            )}

            <div className="metric-card mb-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div><h5 className="fw-bold mb-1">Filtros</h5><p className="text-muted mb-0">Busque pelo serviço ou pelo tempo estimado.</p></div>
                    <button className="btn btn-outline-secondary btn-sm" onClick={() => setFiltro("")}><i className="bi bi-x-circle me-1"></i>Limpar filtros</button>
                </div>
                <label className="form-label">Serviço</label>
                <input className="form-control" value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar por serviço ou tempo estimado" />
            </div>

            <div className="metric-card">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div><h5 className="fw-bold mb-1">Lista de serviços</h5><p className="text-muted mb-0">{filtrados.length} serviço(s).</p></div>
                    <button className="btn btn-outline-primary btn-sm" onClick={carregar} disabled={carregando}>Atualizar</button>
                </div>
                {carregando ? <p className="text-muted">Carregando...</p> : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle">
                            <thead><tr><th>ID</th><th>Descrição</th><th>Valor base</th><th>Tempo estimado</th>{podeGerenciar && <th className="text-end">Ações</th>}</tr></thead>
                            <tbody>
                                {filtrados.map((s) => (
                                    <tr key={s.id}>
                                        <td>{s.id}</td><td>{s.descricao}</td><td>{moeda(s.valor_base)}</td><td>{s.tempo_estimado || "-"}</td>
                                        {podeGerenciar && <td className="text-end"><MenuAcoesTabela identificacao={`serviço ${s.descricao}`} opcoes={[
                                            { rotulo: "Editar", icone: "bi-pencil-square", aoClicar: () => editar(s) },
                                            { rotulo: "Excluir", icone: "bi-trash", perigo: true, aoClicar: () => excluir(s.id) },
                                        ]} /></td>}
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
                        <div className="modal-header-custom"><div><h5>{editando ? "Editar serviço" : "Novo serviço"}</h5><p>Dados usados na composição das ordens de serviço.</p></div><button className="modal-close" onClick={fechar}><i className="bi bi-x-lg"></i></button></div>
                        {erro && <div className="alert alert-danger">{erro}</div>}
                        <form onSubmit={salvar}>
                            <div className="row g-3 modal-form-area">
                                <div className="col-12"><label className="form-label">Descrição</label><input className="form-control" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} /></div>
                                <div className="col-md-6"><label className="form-label">Valor base</label><input type="number" min="0" step="0.01" className="form-control" value={form.valor_base} onChange={(e) => setForm({ ...form, valor_base: e.target.value })} /></div>
                                <div className="col-md-6"><label className="form-label">Tempo estimado</label><input className="form-control" value={form.tempo_estimado} onChange={(e) => setForm({ ...form, tempo_estimado: e.target.value })} placeholder="Ex.: 2 horas" /></div>
                            </div>
                            <div className="modal-actions"><button type="button" className="btn btn-outline-secondary" onClick={fechar}>Cancelar</button><button type="submit" className="btn btn-primary" disabled={salvando}>{salvando ? "Salvando..." : "Salvar"}</button></div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Servicos;
