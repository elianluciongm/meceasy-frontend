import { useEffect, useState } from "react";
import api from "../../services/api";
import { confirmarExclusao } from "../../services/confirmacao";

function VeiculoCliente() {
    const [vinculos, setVinculos] = useState([]);
    const [clientes, setClientes] = useState([]);
    const [veiculos, setVeiculos] = useState([]);

    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");

    const [vinculoEditando, setVinculoEditando] = useState(null);

    const [form, setForm] = useState({
        cliente_id: "",
        veiculo_id: "",
        data_inicio: "",
        data_fim: "",
    });

    async function carregarDados() {
        try {
            setCarregando(true);
            setErro("");

            const [vinculosResponse, clientesResponse, veiculosResponse] =
                await Promise.all([
                    api.get("/veiculo-cliente"),
                    api.get("/clientes"),
                    api.get("/veiculos"),
                ]);

            setVinculos(vinculosResponse.data);
            setClientes(clientesResponse.data);
            setVeiculos(veiculosResponse.data);
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao carregar dados.");
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        carregarDados();
    }, []);

    function limparFormulario() {
        setForm({
            cliente_id: "",
            veiculo_id: "",
            data_inicio: "",
            data_fim: "",
        });

        setVinculoEditando(null);
    }

    function handleChange(e) {
        const { name, value } = e.target;

        setForm({
            ...form,
            [name]: value,
        });
    }

    async function handleSubmit(e) {
        e.preventDefault();

        try {
            setSalvando(true);
            setErro("");
            setSucesso("");

            if (!form.cliente_id || !form.veiculo_id || !form.data_inicio) {
                setErro("Cliente, veículo e data de início são obrigatórios.");
                return;
            }

            const dados = {
                cliente_id: Number(form.cliente_id),
                veiculo_id: Number(form.veiculo_id),
                data_inicio: form.data_inicio,
                data_fim: form.data_fim || null,
            };

            if (vinculoEditando) {
                await api.put(`/veiculo-cliente/${vinculoEditando.id}`, dados);
                setSucesso("Vínculo atualizado com sucesso.");
            } else {
                await api.post("/veiculo-cliente", dados);
                setSucesso("Vínculo cadastrado com sucesso.");
            }

            limparFormulario();
            carregarDados();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao salvar vínculo.");
        } finally {
            setSalvando(false);
        }
    }

    function editarVinculo(vinculo) {
        setVinculoEditando(vinculo);

        setForm({
            cliente_id: vinculo.cliente_id || "",
            veiculo_id: vinculo.veiculo_id || "",
            data_inicio: vinculo.data_inicio || "",
            data_fim: vinculo.data_fim || "",
        });

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    async function deletarVinculo(id) {
        const confirmar = await confirmarExclusao({
            titulo: "Excluir vínculo?",
            mensagem: "Confirme a remoção deste vínculo entre cliente e veículo.",
        });

        if (!confirmar) return;

        try {
            setErro("");
            setSucesso("");

            await api.delete(`/veiculo-cliente/${id}`);

            setSucesso("Vínculo excluído com sucesso.");
            carregarDados();
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao excluir vínculo.");
        }
    }

    function formatarData(data) {
        if (!data) return "-";

        const [ano, mes, dia] = data.split("-");
        return `${dia}/${mes}/${ano}`;
    }

    return (
        <div>
            <div className="page-title">
                <h1>Vínculo Cliente x Veículo</h1>
                <p>Controle de quais veículos pertencem a cada cliente.</p>
            </div>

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

            <div className="row g-4">
                <div className="col-lg-4">
                    <div className="metric-card">
                        <h5 className="fw-bold mb-3">
                            {vinculoEditando ? "Editar vínculo" : "Novo vínculo"}
                        </h5>

                        <form onSubmit={handleSubmit}>
                            <div className="mb-3">
                                <label className="form-label">Cliente</label>
                                <select
                                    name="cliente_id"
                                    className="form-select"
                                    value={form.cliente_id}
                                    onChange={handleChange}
                                >
                                    <option value="">Selecione um cliente</option>

                                    {clientes.map((cliente) => (
                                        <option key={cliente.id} value={cliente.id}>
                                            {cliente.nome}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="mb-3">
                                <label className="form-label">Veículo</label>
                                <select
                                    name="veiculo_id"
                                    className="form-select"
                                    value={form.veiculo_id}
                                    onChange={handleChange}
                                >
                                    <option value="">Selecione um veículo</option>

                                    {veiculos.map((veiculo) => (
                                        <option key={veiculo.id} value={veiculo.id}>
                                            {veiculo.placa} - {veiculo.modelo}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="mb-3">
                                <label className="form-label">Data de início</label>
                                <input
                                    type="date"
                                    name="data_inicio"
                                    className="form-control"
                                    value={form.data_inicio}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="mb-3">
                                <label className="form-label">Data de fim</label>
                                <input
                                    type="date"
                                    name="data_fim"
                                    className="form-control"
                                    value={form.data_fim}
                                    onChange={handleChange}
                                />
                                <small className="text-muted">
                                    Deixe vazio se o veículo ainda pertence ao cliente.
                                </small>
                            </div>

                            <div className="d-flex gap-2">
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={salvando}
                                >
                                    {salvando
                                        ? "Salvando..."
                                        : vinculoEditando
                                            ? "Atualizar"
                                            : "Cadastrar"}
                                </button>

                                {vinculoEditando && (
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary"
                                        onClick={limparFormulario}
                                    >
                                        Cancelar
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>
                </div>

                <div className="col-lg-8">
                    <div className="metric-card">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <h5 className="fw-bold mb-0">Lista de vínculos</h5>

                            <button
                                className="btn btn-outline-primary btn-sm"
                                onClick={carregarDados}
                            >
                                <i className="bi bi-arrow-clockwise me-1"></i>
                                Atualizar
                            </button>
                        </div>

                        {carregando ? (
                            <p className="text-muted mb-0">Carregando vínculos...</p>
                        ) : vinculos.length === 0 ? (
                            <p className="text-muted mb-0">Nenhum vínculo cadastrado.</p>
                        ) : (
                            <div className="table-responsive">
                                <table className="table table-hover align-middle">
                                    <thead>
                                        <tr>
                                            <th>ID</th>
                                            <th>Cliente</th>
                                            <th>Veículo</th>
                                            <th>Início</th>
                                            <th>Fim</th>
                                            <th className="text-end">Ações</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {vinculos.map((vinculo) => (
                                            <tr key={vinculo.id}>
                                                <td>{vinculo.id}</td>
                                                <td>{vinculo.cliente?.nome || "-"}</td>
                                                <td>
                                                    {vinculo.veiculo
                                                        ? `${vinculo.veiculo.placa} - ${vinculo.veiculo.modelo}`
                                                        : "-"}
                                                </td>
                                                <td>{formatarData(vinculo.data_inicio)}</td>
                                                <td>{formatarData(vinculo.data_fim)}</td>
                                                <td className="text-end">
                                                    <button
                                                        className="btn btn-sm btn-outline-primary me-2"
                                                        onClick={() => editarVinculo(vinculo)}
                                                    >
                                                        Editar
                                                    </button>

                                                    <button
                                                        className="btn btn-sm btn-outline-danger"
                                                        onClick={() => deletarVinculo(vinculo.id)}
                                                    >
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
                </div>
            </div>
        </div>
    );
}

export default VeiculoCliente;