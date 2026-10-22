import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import { useAtualizacaoTempoReal } from "../../services/adminRealtime";
import { useAuth } from "../../context/AuthContext";
import { confirmarExclusao, avisarErroOperacao } from "../../services/confirmacao";

function Veiculos() {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const podeExcluir = ["ADMINISTRADOR", "GERENTE"].includes(usuario?.perfil);

  const [veiculos, setVeiculos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [vinculos, setVinculos] = useState([]);

  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const [modalAberto, setModalAberto] = useState(false);
  const [modalVisualizar, setModalVisualizar] = useState(false);
  const [veiculoEditando, setVeiculoEditando] = useState(null);
  const [veiculoVisualizando, setVeiculoVisualizando] = useState(null);
  const [ordensVeiculo, setOrdensVeiculo] = useState([]);
  const [carregandoOrdens, setCarregandoOrdens] = useState(false);
  const [erroDetalhes, setErroDetalhes] = useState("");

  const [filtros, setFiltros] = useState({
    cliente: "",
    placa: "",
    modelo: "",
    observacoes: "",
  });

  const [form, setForm] = useState({
    cliente_id: "",
    placa: "",
    modelo: "",
    observacoes: "",
  });

  async function carregarDados() {
    try {
      setCarregando(true);
      setErro("");

      const [veiculosResponse, clientesResponse, vinculosResponse] =
        await Promise.all([
          api.get("/veiculos"),
          api.get("/clientes"),
          api.get("/veiculo-cliente"),
        ]);

      setVeiculos(veiculosResponse.data);
      setClientes(clientesResponse.data);
      setVinculos(vinculosResponse.data);
    } catch (error) {
      setErro(error.response?.data?.mensagem || "Erro ao carregar dados.");
    } finally {
      setCarregando(false);
    }
  }

  useAtualizacaoTempoReal(["veiculos", "vinculos", "clientes"], carregarDados);

  useEffect(() => {
    carregarDados();
  }, []);

  function limparFormulario() {
    setForm({
      cliente_id: "",
      placa: "",
      modelo: "",
      observacoes: "",
    });

    setVeiculoEditando(null);
  }

  function limparFiltros() {
    setFiltros({
      cliente: "",
      placa: "",
      modelo: "",
      observacoes: "",
    });
  }

  function abrirModalNovoVeiculo() {
    limparFormulario();
    setErro("");
    setSucesso("");
    setModalAberto(true);
  }

  function buscarVinculoAtivo(veiculoId) {
    return vinculos.find((vinculo) => Number(vinculo.veiculo_id) === Number(veiculoId) && !vinculo.data_fim);
  }

  function buscarClienteDoVeiculo(veiculoId) {
    const vinculo = buscarVinculoAtivo(veiculoId);
    if (!vinculo) return null;
    return vinculo.cliente || clientes.find((cliente) => Number(cliente.id) === Number(vinculo.cliente_id));
  }

  function abrirModalEditarVeiculo(veiculo) {
    const vinculo = buscarVinculoAtivo(veiculo.id);

    setVeiculoEditando(veiculo);
    setErro("");
    setSucesso("");

    setForm({
      cliente_id: vinculo?.cliente_id || "",
      placa: veiculo.placa || "",
      modelo: veiculo.modelo || "",
      observacoes: veiculo.observacoes || "",
    });

    setModalAberto(true);
  }

  async function abrirVisualizarVeiculo(veiculo) {
    setVeiculoVisualizando(veiculo);
    setOrdensVeiculo([]);
    setErroDetalhes("");
    setModalVisualizar(true);
    setCarregandoOrdens(true);

    try {
      const response = await api.get("/ordens-servico");
      setOrdensVeiculo(
        (response.data || [])
          .filter((ordem) => Number(ordem.veiculo_id) === Number(veiculo.id))
          .sort((a, b) => Number(b.id) - Number(a.id))
      );
    } catch (error) {
      setErroDetalhes(error.response?.data?.mensagem || "Não foi possível carregar as ordens de serviço deste veículo.");
    } finally {
      setCarregandoOrdens(false);
    }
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

  function pegarIdVeiculoCriado(response) {
    const data = response.data;

    return (
      data?.id ||
      data?.veiculo?.id ||
      data?.novoVeiculo?.id ||
      data?.veiculo_cadastrado?.id ||
      data?.veiculoCriado?.id
    );
  }

  async function salvarVinculoClienteVeiculo(veiculoId) {
    // O backend encerra o vínculo antigo e cria o novo na mesma transação (RF06).
    await api.put(`/veiculo-cliente/transferir/${veiculoId}`, {
      cliente_id: Number(form.cliente_id),
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setSalvando(true);
      setErro("");
      setSucesso("");

      if (!form.cliente_id || !form.placa || !form.modelo) {
        setErro("Cliente, placa e modelo são obrigatórios.");
        return;
      }

      const dadosVeiculo = {
        placa: form.placa,
        modelo: form.modelo,
        observacoes: form.observacoes || null,
      };

      if (veiculoEditando) {
        await api.put(`/veiculos/${veiculoEditando.id}`, dadosVeiculo);

        await salvarVinculoClienteVeiculo(veiculoEditando.id);

        setSucesso("Veículo atualizado com sucesso.");
      } else {
        const response = await api.post("/veiculos", dadosVeiculo);

        const veiculoId = pegarIdVeiculoCriado(response);

        if (!veiculoId) {
          setErro("Veículo cadastrado, mas não foi possível identificar o ID para criar o vínculo.");
          return;
        }

        await salvarVinculoClienteVeiculo(veiculoId);

        setSucesso("Veículo cadastrado e vinculado ao cliente com sucesso.");
      }

      fecharModal();
      carregarDados();
    } catch (error) {
      setErro(error.response?.data?.mensagem || "Erro ao salvar veículo.");
    } finally {
      setSalvando(false);
    }
  }

  async function deletarVeiculo(id) {
    const confirmar = await confirmarExclusao({
      titulo: "Excluir veículo?",
      mensagem: "O veículo será removido se não possuir histórico que precise ser preservado.",
    });

    if (!confirmar) return;

    try {
      setErro("");
      setSucesso("");

      // O backend valida as OS e remove os vínculos na mesma transação.
      await api.delete(`/veiculos/${id}`);

      setSucesso("Veículo excluído com sucesso.");
      carregarDados();
    } catch (error) {
      await avisarErroOperacao({ titulo: "Não foi possível excluir veículo", mensagem: error.response?.data?.mensagem || "Erro ao excluir veículo." });
    }
  }

  function abrirOrdemVinculada(ordemId) {
    setModalVisualizar(false);
    navigate("/ordens-servico", { state: { abrirOsId: Number(ordemId) } });
  }

  const veiculosFiltrados = veiculos.filter((veiculo) => {
    const cliente = buscarClienteDoVeiculo(veiculo.id);

    const nomeCliente = cliente?.nome?.toLowerCase() || "";
    const placa = veiculo.placa?.toLowerCase() || "";
    const modelo = veiculo.modelo?.toLowerCase() || "";
    const observacoes = veiculo.observacoes?.toLowerCase() || "";

    return (
      nomeCliente.includes(filtros.cliente.toLowerCase()) &&
      placa.includes(filtros.placa.toLowerCase()) &&
      modelo.includes(filtros.modelo.toLowerCase()) &&
      observacoes.includes(filtros.observacoes.toLowerCase())
    );
  });

  return (
    <div>
      <div className="page-title d-flex justify-content-between align-items-center">
        <div>
          <h1>Veículos</h1>
          <p>Cadastro e controle de veículos vinculados aos clientes.</p>
        </div>

        <button className="btn btn-primary" onClick={abrirModalNovoVeiculo}>
          <i className="bi bi-plus-lg me-2"></i>
          Novo veículo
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
              Busque veículos por cliente, placa, modelo ou observações.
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
            <label className="form-label">Placa</label>
            <input
              type="text"
              name="placa"
              className="form-control"
              value={filtros.placa}
              onChange={handleFiltroChange}
              placeholder="Buscar por placa"
            />
          </div>

          <div className="col-md-3">
            <label className="form-label">Modelo</label>
            <input
              type="text"
              name="modelo"
              className="form-control"
              value={filtros.modelo}
              onChange={handleFiltroChange}
              placeholder="Buscar por modelo"
            />
          </div>

          <div className="col-md-3">
            <label className="form-label">Observações</label>
            <input
              type="text"
              name="observacoes"
              className="form-control"
              value={filtros.observacoes}
              onChange={handleFiltroChange}
              placeholder="Buscar em observações"
            />
          </div>
        </div>
      </div>

      <div className="metric-card">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h5 className="fw-bold mb-1">Lista de veículos</h5>
            <p className="text-muted mb-0">
              Exibindo {veiculosFiltrados.length} de {veiculos.length} veículos.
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
          <p className="text-muted mb-0">Carregando veículos...</p>
        ) : veiculosFiltrados.length === 0 ? (
          <p className="text-muted mb-0">Nenhum veículo encontrado.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Cliente</th>
                  <th>Placa</th>
                  <th>Modelo</th>
                  <th>Observações</th>
                  <th className="text-end">Ações</th>
                </tr>
              </thead>

              <tbody>
                {veiculosFiltrados.map((veiculo) => {
                  const cliente = buscarClienteDoVeiculo(veiculo.id);

                  return (
                    <tr key={veiculo.id}>
                      <td>{veiculo.id}</td>
                      <td>{cliente?.nome || "-"}</td>
                      <td>{veiculo.placa}</td>
                      <td>{veiculo.modelo}</td>
                      <td>{veiculo.observacoes || "-"}</td>
                      <td className="text-end">
                        <button
                          className="btn btn-sm btn-outline-secondary me-2"
                          onClick={() => abrirVisualizarVeiculo(veiculo)}
                        >
                          <i className="bi bi-eye me-1"></i>
                          Visualizar
                        </button>

                        <button
                          className="btn btn-sm btn-outline-primary me-2"
                          onClick={() => abrirModalEditarVeiculo(veiculo)}
                        >
                          <i className="bi bi-pencil-square me-1"></i>
                          Editar
                        </button>

                        {podeExcluir && (
                          <button
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => deletarVeiculo(veiculo.id)}
                          >
                            <i className="bi bi-trash me-1"></i>
                            Excluir
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalVisualizar && veiculoVisualizando && (
        <div className="modal-overlay">
          <div className="modal-box modal-box-xl">
            <div className="modal-header-custom">
              <div>
                <h5>Veículo #{veiculoVisualizando.id}</h5>
                <p>Dados do veículo, cliente vinculado e histórico de ordens de serviço.</p>
              </div>
              <button className="modal-close" onClick={() => setModalVisualizar(false)}>
                <i className="bi bi-x-lg"></i>
              </button>
            </div>

            <div className="modal-form-area">
              <div className="row g-3 mb-4">
                <div className="col-md-6"><strong>Cliente</strong><div>{buscarClienteDoVeiculo(veiculoVisualizando.id)?.nome || "-"}</div></div>
                <div className="col-md-6"><strong>Placa</strong><div>{veiculoVisualizando.placa}</div></div>
                <div className="col-md-6"><strong>Modelo</strong><div>{veiculoVisualizando.modelo}</div></div>
                <div className="col-md-6"><strong>Observações</strong><div>{veiculoVisualizando.observacoes || "-"}</div></div>
              </div>

              <hr />
              <h6 className="fw-bold">Histórico de posse</h6>
              <div className="table-responsive mb-3">
                <table className="table table-sm align-middle">
                  <thead><tr><th>Cliente</th><th>Início</th><th>Fim</th></tr></thead>
                  <tbody>
                    {vinculos.filter((v) => Number(v.veiculo_id) === Number(veiculoVisualizando.id)).length === 0 ? (
                      <tr><td colSpan={3}>Nenhum vínculo cadastrado.</td></tr>
                    ) : vinculos
                      .filter((v) => Number(v.veiculo_id) === Number(veiculoVisualizando.id))
                      .sort((a, b) => Number(b.id) - Number(a.id))
                      .map((v) => (
                        <tr key={v.id}>
                          <td>{v.cliente?.nome || clientes.find((c) => Number(c.id) === Number(v.cliente_id))?.nome || "-"}</td>
                          <td>{v.data_inicio || "-"}</td>
                          <td>{v.data_fim || "Atual"}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              <hr />
              <h6 className="fw-bold">Ordens de serviço vinculadas</h6>
              {erroDetalhes && <div className="alert alert-warning">{erroDetalhes}</div>}
              {carregandoOrdens ? (
                <p className="text-muted">Carregando ordens de serviço...</p>
              ) : ordensVeiculo.length === 0 ? (
                <p className="text-muted small">Nenhuma ordem de serviço vinculada.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm align-middle">
                    <thead><tr><th>OS</th><th>Cliente</th><th>Solicitação</th><th>Status</th><th className="text-end">Ação</th></tr></thead>
                    <tbody>
                      {ordensVeiculo.map((ordem) => (
                        <tr key={ordem.id}>
                          <td>#{ordem.id}</td>
                          <td>{ordem.cliente?.nome || "-"}</td>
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
            </div>

            <div className="modal-actions">
              <button className="btn btn-outline-secondary" onClick={() => setModalVisualizar(false)}>Fechar</button>
            </div>
          </div>
        </div>
      )}

      {modalAberto && (
        <div className="modal-overlay">
          <div className="modal-box">
            <div className="modal-header-custom">
              <div>
                <h5>{veiculoEditando ? "Editar veículo" : "Novo veículo"}</h5>
                <p>
                  {veiculoEditando
                    ? "Atualize as informações do veículo e do cliente vinculado."
                    : "Selecione o cliente e preencha os dados do veículo."}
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
                  <label className="form-label">Cliente responsável</label>
                  <select
                    name="cliente_id"
                    className="form-select"
                    value={form.cliente_id}
                    onChange={handleChange}
                  >
                    <option value="">Selecione um cliente</option>

                    {clientes.map((cliente) => (
                      <option key={cliente.id} value={cliente.id}>
                        {cliente.nome} - {cliente.cpf_cnpj}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label">Placa</label>
                  <input
                    type="text"
                    name="placa"
                    className="form-control"
                    value={form.placa}
                    onChange={handleChange}
                    placeholder="ABC1D23"
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Modelo</label>
                  <input
                    type="text"
                    name="modelo"
                    className="form-control"
                    value={form.modelo}
                    onChange={handleChange}
                    placeholder="Fiat Palio 1.4 Flex"
                  />
                </div>

                <div className="col-md-12">
                  <label className="form-label">Observações</label>
                  <textarea
                    name="observacoes"
                    className="form-control"
                    rows="4"
                    value={form.observacoes}
                    onChange={handleChange}
                    placeholder="Observações gerais sobre o veículo"
                  ></textarea>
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
                    : veiculoEditando
                    ? "Salvar alterações"
                    : "Cadastrar veículo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Veiculos;