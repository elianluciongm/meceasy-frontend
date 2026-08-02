import { useEffect, useState } from "react";
import api from "../../services/api";


import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    Tooltip,
    Legend,
} from "chart.js";

import { Bar, Line } from "react-chartjs-2";

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    PointElement,
    LineElement,
    Tooltip,
    Legend
);

function Dashboard() {
    const [dados, setDados] = useState({
        clientes: [],
        veiculos: [],
        ordens: [],
        pecas: [],
    });

    const [periodo, setPeriodo] = useState(30);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState("");

    async function carregarDashboard() {
        try {
            setCarregando(true);
            setErro("");

            const [clientesResponse, veiculosResponse, ordensResponse, pecasResponse] =
                await Promise.all([
                    api.get("/clientes"),
                    api.get("/veiculos"),
                    api.get("/ordens-servico"),
                    api.get("/pecas"),
                ]);

            setDados({
                clientes: clientesResponse.data,
                veiculos: veiculosResponse.data,
                ordens: ordensResponse.data,
                pecas: pecasResponse.data,
            });
        } catch (error) {
            setErro(
                error.response?.data?.mensagem ||
                "Erro ao carregar informações do dashboard."
            );
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        carregarDashboard();
    }, []);

    const totalClientes = dados.clientes.length;
    const totalVeiculos = dados.veiculos.length;
    const totalPecas = dados.pecas.length;

    const ordensAbertas = dados.ordens.filter(
        (ordem) => ordem.status === "ABERTA"
    ).length;

    function pegarDataItem(item) {
        return item.created_at || item.data_criacao || item.updated_at;
    }

    function gerarUltimosDias(quantidadeDias) {
        const dias = [];

        for (let i = quantidadeDias - 1; i >= 0; i--) {
            const data = new Date();
            data.setDate(data.getDate() - i);

            const chave = data.toISOString().split("T")[0];

            const label = data.toLocaleDateString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
            });

            dias.push({
                chave,
                label,
            });
        }

        return dias;
    }

    function filtrarPorPeriodo(lista) {
        const hoje = new Date();
        const dataLimite = new Date();

        dataLimite.setDate(hoje.getDate() - periodo + 1);
        dataLimite.setHours(0, 0, 0, 0);

        return lista.filter((item) => {
            const dataItem = pegarDataItem(item);

            if (!dataItem) return false;

            const data = new Date(dataItem);

            return data >= dataLimite && data <= hoje;
        });
    }

    function contarPorDia(lista, dias) {
        return dias.map((dia) => {
            return lista.filter((item) => {
                const dataItem = pegarDataItem(item);

                if (!dataItem) return false;

                const dataFormatada = new Date(dataItem).toISOString().split("T")[0];

                return dataFormatada === dia.chave;
            }).length;
        });
    }

    const ordensFiltradas = filtrarPorPeriodo(dados.ordens);
    const clientesFiltrados = filtrarPorPeriodo(dados.clientes);
    const veiculosFiltrados = filtrarPorPeriodo(dados.veiculos);

    const ordensAbertasFiltradas = ordensFiltradas.filter(
        (ordem) => ordem.status === "ABERTA"
    ).length;

    const ordensEmAndamentoFiltradas = ordensFiltradas.filter(
        (ordem) => ordem.status === "EM_ANDAMENTO"
    ).length;

    const ordensFinalizadasFiltradas = ordensFiltradas.filter(
        (ordem) => ordem.status === "CONCLUIDA" || ordem.status === "FINALIZADA"
    ).length;

    const ordensCanceladasFiltradas = ordensFiltradas.filter(
        (ordem) => ordem.status === "CANCELADA"
    ).length;

    const ultimosDias = gerarUltimosDias(periodo);

    const labelsDias = ultimosDias.map((dia) => dia.label);

    const clientesPorDia = contarPorDia(clientesFiltrados, ultimosDias);
    const veiculosPorDia = contarPorDia(veiculosFiltrados, ultimosDias);

    const graficoOrdens = {
        labels: ["Aberta", "Em andamento", "Finalizada", "Cancelada"],
        datasets: [
            {
                label: "Ordens de Serviço",
                data: [
                    ordensAbertasFiltradas,
                    ordensEmAndamentoFiltradas,
                    ordensFinalizadasFiltradas,
                    ordensCanceladasFiltradas,
                ],
                backgroundColor: [
                    "rgba(25, 135, 84, 0.75)",
                    "rgba(255, 193, 7, 0.75)",
                    "rgba(13, 110, 253, 0.75)",
                    "rgba(220, 53, 69, 0.75)",
                ],
                borderColor: [
                    "rgba(25, 135, 84, 1)",
                    "rgba(255, 193, 7, 1)",
                    "rgba(13, 110, 253, 1)",
                    "rgba(220, 53, 69, 1)",
                ],
                borderWidth: 1,
                borderRadius: 8,
            },
        ],
    };

    const graficoCrescimento = {
        labels: labelsDias,
        datasets: [
            {
                label: "Clientes cadastrados",
                data: clientesPorDia,
                borderColor: "rgba(13, 110, 253, 1)",
                backgroundColor: "rgba(13, 110, 253, 0.15)",
                tension: 0.35,
                fill: false,
                pointRadius: 3,
                pointHoverRadius: 5,
            },
            {
                label: "Veículos cadastrados",
                data: veiculosPorDia,
                borderColor: "rgba(25, 135, 84, 1)",
                backgroundColor: "rgba(25, 135, 84, 0.15)",
                tension: 0.35,
                fill: false,
                pointRadius: 3,
                pointHoverRadius: 5,
            },
        ],
    };

    const opcoesGrafico = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: "bottom",
            },
        },
        scales: {
            y: {
                beginAtZero: true,
                ticks: {
                    precision: 0,
                },
            },
        },
    };

    return (
        <div>
            <div className="page-title d-flex justify-content-between align-items-center">
                <div>
                    <h1>Dashboard</h1>
                    <p>Visão geral da oficina.</p>
                </div>

                <button
                    className="btn btn-outline-primary"
                    onClick={carregarDashboard}
                    disabled={carregando}
                >
                    <i className="bi bi-arrow-clockwise me-1"></i>
                    {carregando ? "Atualizando..." : "Atualizar"}
                </button>
            </div>

            {erro && (
                <div className="alert alert-danger" role="alert">
                    {erro}
                </div>
            )}

            <div className="row g-4">
                <div className="col-md-6 col-xl-3">
                    <div className="metric-card">
                        <div className="d-flex justify-content-between align-items-center">
                            <div>
                                <span>Clientes</span>
                                <h3>{totalClientes}</h3>
                            </div>

                            <div className="metric-icon">
                                <i className="bi bi-people"></i>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="col-md-6 col-xl-3">
                    <div className="metric-card">
                        <div className="d-flex justify-content-between align-items-center">
                            <div>
                                <span>Veículos</span>
                                <h3>{totalVeiculos}</h3>
                            </div>

                            <div className="metric-icon">
                                <i className="bi bi-car-front"></i>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="col-md-6 col-xl-3">
                    <div className="metric-card">
                        <div className="d-flex justify-content-between align-items-center">
                            <div>
                                <span>Ordens abertas</span>
                                <h3>{ordensAbertas}</h3>
                            </div>

                            <div className="metric-icon">
                                <i className="bi bi-clipboard-check"></i>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="col-md-6 col-xl-3">
                    <div className="metric-card">
                        <div className="d-flex justify-content-between align-items-center">
                            <div>
                                <span>Peças</span>
                                <h3>{totalPecas}</h3>
                            </div>

                            <div className="metric-icon">
                                <i className="bi bi-box-seam"></i>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="metric-card mt-3">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                    <div>
                        <h5 className="fw-bold mb-1">Filtros dos gráficos</h5>
                        <p className="text-muted mb-0">
                        
                        </p>
                    </div>

                    <div className="btn-group">
                        <button
                            className={`btn ${periodo === 7 ? "btn-primary" : "btn-outline-primary"
                                }`}
                            onClick={() => setPeriodo(7)}
                        >
                            7 dias
                        </button>

                        <button
                            className={`btn ${periodo === 14 ? "btn-primary" : "btn-outline-primary"
                                }`}
                            onClick={() => setPeriodo(14)}
                        >
                            14 dias
                        </button>

                        <button
                            className={`btn ${periodo === 30 ? "btn-primary" : "btn-outline-primary"
                                }`}
                            onClick={() => setPeriodo(30)}
                        >
                            30 dias
                        </button>
                    </div>
                </div>
            </div>

            <div className="row g-4 mt-0">
                <div className="col-lg-6">
                    <div className="metric-card">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <div>
                                <h5 className="fw-bold mb-1">Volume de Ordens de Serviço</h5>
                                <p className="text-muted mb-0 small">
                                    Dados dos últimos {periodo} dias.
                                </p>
                            </div>
                        </div>

                        <div style={{ height: "320px" }}>
                            <Bar data={graficoOrdens} options={opcoesGrafico} />
                        </div>
                    </div>
                </div>

                <div className="col-lg-6">
                    <div className="metric-card">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <div>
                                <h5 className="fw-bold mb-1">Crescimento de cadastros</h5>
                                <p className="text-muted mb-0 small">
                                    Clientes e veículos cadastrados nos últimos {periodo} dias.
                                </p>
                            </div>
                        </div>

                        <div style={{ height: "320px" }}>
                            <Line data={graficoCrescimento} options={opcoesGrafico} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Dashboard;