import { useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import { formatarHorarioLog } from "../../services/horarioLog";

function Logs() {
    const [logs, setLogs] = useState([]);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState("");
    const [filtros, setFiltros] = useState({ categoria: "", usuario: "", acao: "", os: "" });

    async function carregar() {
        try {
            setCarregando(true);
            setErro("");
            const response = await api.get("/logs");
            setLogs(response.data || []);
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao carregar logs do sistema.");
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => { carregar(); }, []);

    const filtrados = useMemo(() => logs.filter((log) => {
        const usuario = `${log.usuario?.nome || ""} ${log.usuario?.perfil || ""}`.toLowerCase();
        const os = log.ordem_servico_id ? String(log.ordem_servico_id) : "";
        return (!filtros.categoria || log.categoria === filtros.categoria) &&
            usuario.includes(filtros.usuario.toLowerCase()) &&
            (log.acao || "").toLowerCase().includes(filtros.acao.toLowerCase()) &&
            os.includes(filtros.os.replace(/\D/g, ""));
    }), [logs, filtros]);

    function limparFiltros() {
        setFiltros({ categoria: "", usuario: "", acao: "", os: "" });
    }

    return (
        <div>
            <div className="page-title d-flex justify-content-between align-items-center">
                <div>
                    <h1>Logs</h1>
                    <p>Histórico geral de alterações em ordens de serviço e movimentações de estoque.</p>
                </div>
                <button className="btn btn-outline-primary" onClick={carregar} disabled={carregando}>
                    <i className="bi bi-arrow-clockwise"></i>{carregando ? "Atualizando..." : "Atualizar"}
                </button>
            </div>

            {erro && <div className="alert alert-danger">{erro}</div>}

            <div className="metric-card mb-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <h5 className="fw-bold mb-1">Filtros</h5>
                        <p className="text-muted mb-0">Localize ações por tipo, responsável, conteúdo ou número da OS.</p>
                    </div>
                    <button className="btn btn-outline-secondary btn-sm" onClick={limparFiltros}>
                        <i className="bi bi-x-circle me-1"></i>Limpar filtros
                    </button>
                </div>
                <div className="row g-3">
                    <div className="col-md-3">
                        <label className="form-label">Tipo</label>
                        <select className="form-select" value={filtros.categoria} onChange={(e) => setFiltros({ ...filtros, categoria: e.target.value })}>
                            <option value="">Todos</option>
                            <option value="ORDEM_SERVICO">Ordem de serviço</option>
                            <option value="ESTOQUE">Estoque</option>
                        </select>
                    </div>
                    <div className="col-md-3">
                        <label className="form-label">Responsável</label>
                        <input className="form-control" placeholder="Buscar por usuário" value={filtros.usuario} onChange={(e) => setFiltros({ ...filtros, usuario: e.target.value })} />
                    </div>
                    <div className="col-md-4">
                        <label className="form-label">Ação</label>
                        <input className="form-control" placeholder="Buscar no histórico" value={filtros.acao} onChange={(e) => setFiltros({ ...filtros, acao: e.target.value })} />
                    </div>
                    <div className="col-md-2">
                        <label className="form-label">OS</label>
                        <input className="form-control" placeholder="Ex.: 15" value={filtros.os} onChange={(e) => setFiltros({ ...filtros, os: e.target.value })} />
                    </div>
                </div>
            </div>

            <div className="metric-card">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <h5 className="fw-bold mb-1">Histórico do sistema</h5>
                        <p className="text-muted mb-0">Exibindo {filtrados.length} de {logs.length} registros · horário de Brasília.</p>
                    </div>
                </div>

                {carregando ? <p className="text-muted">Carregando...</p> : filtrados.length === 0 ? (
                    <p className="text-muted mb-0">Nenhum log encontrado.</p>
                ) : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle">
                            <thead><tr><th>Data</th><th>Tipo</th><th>Ação</th><th>OS</th><th>Responsável</th></tr></thead>
                            <tbody>
                                {filtrados.map((log) => (
                                    <tr key={log.id}>
                                        <td className="text-nowrap">{formatarHorarioLog(log.data_local || log.data)}</td>
                                        <td><span className={`badge ${log.categoria === "ESTOQUE" ? "bg-info text-dark" : "log-os-badge"}`}>{log.categoria === "ESTOQUE" ? "Estoque" : "OS"}</span></td>
                                        <td>{log.acao}</td>
                                        <td>{log.ordem_servico_id ? `#${log.ordem_servico_id}` : "-"}</td>
                                        <td>{log.usuario?.nome || "Cliente / sistema"}<div className="small text-muted">{log.usuario?.perfil || ""}</div></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

export default Logs;
