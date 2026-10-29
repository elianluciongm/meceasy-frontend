import MenuAcoesTabela from "../../components/MenuAcoesTabela";
import { lerQuantidade, mostrarQuantidade } from "../../services/quantidades";
import { useEffect, useState } from "react";
import api from "../../services/api";
import { formatarHorarioLog } from "../../services/horarioLog";
import { useAtualizacaoTempoReal } from "../../services/adminRealtime";
import { useAuth } from "../../context/AuthContext";
import { confirmarExclusao, avisarErroOperacao } from "../../services/confirmacao";

function Pecas() {
    const { usuario } = useAuth();
    const podeGerenciar = ["ADMINISTRADOR", "GERENTE"].includes(usuario?.perfil);
    const podeMovimentar = ["ADMINISTRADOR", "GERENTE", "MECANICO"].includes(usuario?.perfil);

    const [pecas, setPecas] = useState([]);
    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");
    const [filtros, setFiltros] = useState({ nome: "", estoque: "" });

    const [modalAberto, setModalAberto] = useState(false);
    const [pecaEditando, setPecaEditando] = useState(null);
    const [form, setForm] = useState({ nome: "", quantidade: "" });

    const [modalMovimento, setModalMovimento] = useState(false);
    const [pecaMovimento, setPecaMovimento] = useState(null);
    const [movimento, setMovimento] = useState({ tipo: "ENTRADA", quantidade: "" });

    const [modalHistorico, setModalHistorico] = useState(false);
    const [pecaHistorico, setPecaHistorico] = useState(null);
    const [historico, setHistorico] = useState([]);
    const [carregandoHistorico, setCarregandoHistorico] = useState(false);

    async function carregarPecas() {
        try {
            setCarregando(true);
            setErro("");
            const response = await api.get("/pecas");
            setPecas(response.data || []);
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao carregar peças.");
        } finally {
            setCarregando(false);
        }
    }

    useAtualizacaoTempoReal(["pecas", "ordens-servico"], carregarPecas);

    useEffect(() => { carregarPecas(); }, []);

    function abrirNova() {
        setPecaEditando(null);
        setForm({ nome: "", quantidade: "" });
        setErro("");
        setModalAberto(true);
    }

    function abrirEditar(peca) {
        setPecaEditando(peca);
        setForm({ nome: peca.nome || "", quantidade: peca.quantidade == null ? "" : mostrarQuantidade(peca.quantidade) });
        setErro("");
        setModalAberto(true);
    }

    function fecharCadastro() {
        setModalAberto(false);
        setPecaEditando(null);
        setErro("");
    }

    async function salvarPeca(e) {
        e.preventDefault();
        try {
            setSalvando(true);
            setErro("");
            setSucesso("");
            if (!form.nome.trim()) return setErro("Nome da peça é obrigatório.");

            if (pecaEditando) {
                await api.put(`/pecas/${pecaEditando.id}`, { nome: form.nome.trim() });
                setSucesso("Peça atualizada com sucesso.");
            } else {
                const qtd = lerQuantidade(form.quantidade || "0", true);
                if (!Number.isFinite(qtd)) return setErro("Informe uma quantidade válida, com até 3 casas decimais.");
                await api.post("/pecas", { nome: form.nome.trim(), quantidade: qtd });
                setSucesso("Peça cadastrada com sucesso.");
            }

            fecharCadastro();
            await carregarPecas();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao salvar peça.");
        } finally {
            setSalvando(false);
        }
    }

    async function excluirPeca(id) {
        const peca = pecas.find(item => Number(item.id) === Number(id));
        if (peca && Number(peca.quantidade) > 0) {
            setSucesso("");
            await avisarErroOperacao({
                titulo: "Peça com estoque",
                mensagem: `A peça “${peca.nome}” ainda tem ${mostrarQuantidade(peca.quantidade)} unidade(s) no estoque. Registre a saída de todas as unidades antes de excluir.`,
            });
            return;
        }
        const confirmar = await confirmarExclusao({
            titulo: "Remover peça do cadastro?",
            mensagem: "A peça deixará de aparecer no estoque, mas suas entradas e saídas continuarão no Histórico do sistema.",
            confirmarTexto: "Remover da lista",
        });
        if (!confirmar) return;
        try {
            setErro("");
            await api.delete(`/pecas/${id}`);
            setSucesso("Peça removida da lista. O histórico foi preservado.");
            await carregarPecas();
        } catch (error) {
            await avisarErroOperacao({ titulo: "Não foi possível excluir peça", mensagem: error.response?.data?.mensagem || "Erro ao excluir peça." });
        }
    }

    function abrirMovimentacao(peca) {
        setPecaMovimento(peca);
        setMovimento({ tipo: "ENTRADA", quantidade: "" });
        setErro("");
        setModalMovimento(true);
    }

    async function salvarMovimentacao(e) {
        e.preventDefault();
        try {
            setSalvando(true);
            setErro("");
            const qtd = lerQuantidade(movimento.quantidade);
            if (!Number.isFinite(qtd)) return setErro("Informe uma quantidade maior que zero, com até 3 casas decimais.");

            await api.post(`/pecas/${pecaMovimento.id}/movimentacoes`, {
                tipo: movimento.tipo,
                quantidade: qtd,
            });
            setSucesso(`${movimento.tipo === "ENTRADA" ? "Entrada" : "Saída"} de estoque registrada com sucesso.`);
            setModalMovimento(false);
            setPecaMovimento(null);
            await carregarPecas();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao registrar movimentação.");
        } finally {
            setSalvando(false);
        }
    }

    async function abrirHistorico(peca) {
        try {
            setPecaHistorico(peca);
            setModalHistorico(true);
            setCarregandoHistorico(true);
            setErro("");
            const response = await api.get(`/pecas/${peca.id}/movimentacoes`);
            setHistorico(response.data || []);
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao carregar movimentações.");
        } finally {
            setCarregandoHistorico(false);
        }
    }

    function badgeEstoque(quantidade) {
        const qtd = Number(quantidade || 0);
        if (qtd <= 0) return <span className="badge bg-danger text-white">Sem estoque</span>;
        if (qtd <= 3) return <span className="badge bg-warning text-dark">Estoque baixo</span>;
        return <span className="badge bg-success text-white">Disponível</span>;
    }

    const filtradas = pecas.filter((peca) => {
        const qtd = Number(peca.quantidade || 0);
        const nomeOk = (peca.nome || "").toLowerCase().includes(filtros.nome.toLowerCase());
        const estoqueOk = !filtros.estoque ||
            (filtros.estoque === "disponivel" && qtd > 3) ||
            (filtros.estoque === "baixo" && qtd > 0 && qtd <= 3) ||
            (filtros.estoque === "sem" && qtd <= 0);
        return nomeOk && estoqueOk;
    });

    return (
        <div>
            <div className="page-title d-flex justify-content-between align-items-center">
                <div><h1>Peças / Estoque</h1><p>Controle simplificado com registro de entradas e saídas.</p></div>
                {podeGerenciar && <button className="btn btn-primary" onClick={abrirNova}><i className="bi bi-plus-lg me-2"></i>Nova peça</button>}
            </div>

            {erro && !modalAberto && !modalMovimento && !modalHistorico && <div className="alert alert-danger">{erro}</div>}
            {sucesso && <div className="alert alert-success">{sucesso}</div>}

            <div className="metric-card mb-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <div><h5 className="fw-bold mb-1">Filtros</h5><p className="text-muted mb-0">Busque pelo nome da peça ou pela situação do estoque.</p></div>
                    <button className="btn btn-outline-secondary btn-sm" onClick={() => setFiltros({ nome: "", estoque: "" })}><i className="bi bi-x-circle me-1"></i>Limpar filtros</button>
                </div>
                <div className="row g-3">
                    <div className="col-md-8"><label className="form-label">Peça</label><input className="form-control" value={filtros.nome} onChange={(e) => setFiltros({ ...filtros, nome: e.target.value })} placeholder="Buscar por peça" /></div>
                    <div className="col-md-4"><label className="form-label">Estoque</label><select className="form-select" value={filtros.estoque} onChange={(e) => setFiltros({ ...filtros, estoque: e.target.value })}><option value="">Todos</option><option value="disponivel">Disponível</option><option value="baixo">Baixo</option><option value="sem">Sem estoque</option></select></div>
                </div>
            </div>

            <div className="metric-card">
                <div className="d-flex justify-content-between align-items-center mb-3"><div><h5 className="fw-bold mb-1">Lista de peças</h5><p className="text-muted mb-0">Exibindo {filtradas.length} de {pecas.length} peças.</p></div><button className="btn btn-outline-primary btn-sm" onClick={carregarPecas} disabled={carregando}>Atualizar</button></div>
                {carregando ? <p className="text-muted">Carregando...</p> : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle">
                            <thead><tr><th>ID</th><th>Peça</th><th>Quantidade</th><th>Situação</th><th className="text-end">Ações</th></tr></thead>
                            <tbody>
                                {filtradas.map((peca) => (
                                    <tr key={peca.id}>
                                        <td>{peca.id}</td><td>{peca.nome}</td><td>{mostrarQuantidade(peca.quantidade)}</td><td>{badgeEstoque(peca.quantidade)}</td>
                                        <td className="text-end">
                                            <div className="d-inline-flex align-items-center gap-2">
                                                {podeMovimentar && <button className="btn btn-sm btn-success" onClick={() => abrirMovimentacao(peca)}><i className="bi bi-arrow-left-right me-1" />Movimentar</button>}
                                                <button className="btn btn-sm btn-outline-secondary" onClick={() => abrirHistorico(peca)}><i className="bi bi-clock-history me-1" />Histórico</button>
                                                {podeGerenciar && <MenuAcoesTabela identificacao={`peça ${peca.nome}`} opcoes={[
                                                    { rotulo: "Editar", icone: "bi-pencil-square", aoClicar: () => abrirEditar(peca) },
                                                    { rotulo: "Excluir", icone: "bi-trash", perigo: true, aoClicar: () => excluirPeca(peca.id) },
                                                ]} />}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {modalAberto && (
                <div className="modal-overlay"><div className="modal-box"><div className="modal-header-custom"><div><h5>{pecaEditando ? "Editar peça" : "Nova peça"}</h5><p>{pecaEditando ? "A quantidade é alterada somente por movimentações de estoque." : "Cadastre a peça e seu estoque inicial."}</p></div><button className="modal-close" onClick={fecharCadastro}><i className="bi bi-x-lg"></i></button></div>{erro && <div className="alert alert-danger">{erro}</div>}<form onSubmit={salvarPeca}><div className="row g-3 modal-form-area"><div className="col-md-8"><label className="form-label">Nome</label><input className="form-control" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></div><div className="col-md-4"><label className="form-label">{pecaEditando ? "Estoque atual" : "Quantidade inicial"}</label><input type="text" inputMode="decimal" className="form-control" placeholder="Ex.: 10,5" value={form.quantidade} disabled={!!pecaEditando} onChange={(e) => setForm({ ...form, quantidade: e.target.value })} /></div></div><div className="modal-actions"><button type="button" className="btn btn-outline-secondary" onClick={fecharCadastro}>Cancelar</button><button className="btn btn-primary" disabled={salvando}>{salvando ? "Salvando..." : "Salvar"}</button></div></form></div></div>
            )}

            {modalMovimento && (
                <div className="modal-overlay"><div className="modal-box"><div className="modal-header-custom"><div><h5>Movimentar estoque</h5><p>{pecaMovimento?.nome} — estoque atual: {pecaMovimento ? mostrarQuantidade(pecaMovimento.quantidade) : "-"}</p></div><button className="modal-close" onClick={() => { setModalMovimento(false); setErro(""); }}><i className="bi bi-x-lg"></i></button></div>{erro && <div className="alert alert-danger">{erro}</div>}<form onSubmit={salvarMovimentacao}><div className="row g-3 modal-form-area"><div className="col-md-6"><label className="form-label">Tipo</label><select className="form-select" value={movimento.tipo} onChange={(e) => setMovimento({ ...movimento, tipo: e.target.value })}><option value="ENTRADA">Entrada</option><option value="SAIDA">Saída</option></select></div><div className="col-md-6"><label className="form-label">Quantidade</label><input type="text" inputMode="decimal" className="form-control" placeholder="Ex.: 0,5" value={movimento.quantidade} onChange={(e) => setMovimento({ ...movimento, quantidade: e.target.value })} /></div></div><div className="modal-actions"><button type="button" className="btn btn-outline-secondary" onClick={() => setModalMovimento(false)}>Cancelar</button><button className="btn btn-primary" disabled={salvando}>Registrar</button></div></form></div></div>
            )}

            {modalHistorico && (
                <div className="modal-overlay"><div className="modal-box modal-box-lg"><div className="modal-header-custom"><div><h5>Movimentações — {pecaHistorico?.nome}</h5><p>Entradas e saídas registradas no estoque.</p></div><button className="modal-close" onClick={() => setModalHistorico(false)}><i className="bi bi-x-lg"></i></button></div><div className="modal-form-area">{carregandoHistorico ? <p>Carregando...</p> : historico.length === 0 ? <p className="text-muted">Nenhuma movimentação registrada.</p> : <div className="table-responsive"><table className="table table-sm align-middle"><thead><tr><th>Data</th><th>Tipo</th><th>Qtd.</th><th>OS</th><th>Usuário</th></tr></thead><tbody>{historico.map((m) => <tr key={m.id}><td>{formatarHorarioLog(m.data_local || m.data)}</td><td><span className={`badge ${m.tipo === "ENTRADA" ? "bg-success" : "bg-danger"}`}>{m.tipo}</span></td><td>{mostrarQuantidade(m.quantidade)}</td><td>{m.ordem_servico_id ? `#${m.ordem_servico_id}` : "-"}</td><td>{m.usuario?.nome || "-"}</td></tr>)}</tbody></table></div>}</div><div className="modal-actions"><button className="btn btn-outline-secondary" onClick={() => setModalHistorico(false)}>Fechar</button></div></div></div>
            )}
        </div>
    );
}

export default Pecas;
