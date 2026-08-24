import { useEffect, useMemo, useState } from "react";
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

/* =========================================================
   FUNÇÕES AUXILIARES
========================================================= */

function garantirArray(valor) {
    if (Array.isArray(valor)) {
        return valor;
    }

    // Caso a API retorne:
    // { data: [...] }
    if (Array.isArray(valor?.data)) {
        return valor.data;
    }

    // Caso a API retorne:
    // { items: [...] }
    if (Array.isArray(valor?.items)) {
        return valor.items;
    }

    return [];
}

/*
 * Gera uma chave YYYY-MM-DD usando horário LOCAL.
 * Evita problemas causados pelo toISOString() / UTC.
 */
function formatarDataLocal(data) {
    if (!(data instanceof Date)) {
        return null;
    }

    if (Number.isNaN(data.getTime())) {
        return null;
    }

    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

/*
 * Converte diferentes formatos vindos da API
 * para YYYY-MM-DD sem quebrar o Dashboard.
 */
function obterChaveData(valor) {
    if (!valor) {
        return null;
    }

    /*
     * Exemplo com timezone:
     * 2026-08-11T23:50:00.000Z
     *
     * Nesse caso convertemos para horário local.
     */
    if (typeof valor === "string") {
        const possuiTimezone =
            valor.endsWith("Z") ||
            /[+-]\d{2}:\d{2}$/.test(valor);

        if (possuiTimezone) {
            const data = new Date(valor);

            if (Number.isNaN(data.getTime())) {
                return null;
            }

            return formatarDataLocal(data);
        }

        /*
         * Exemplo sem timezone:
         * 2026-08-11
         * 2026-08-11T15:30:00
         *
         * Preservamos o dia informado pelo backend.
         */
        const dataNoInicio = valor.match(/^(\d{4}-\d{2}-\d{2})/);

        if (dataNoInicio) {
            return dataNoInicio[1];
        }
    }

    const data = new Date(valor);

    if (Number.isNaN(data.getTime())) {
        return null;
    }

    return formatarDataLocal(data);
}

function pegarDataItem(item) {
    if (!item) {
        return null;
    }

    return (
        item.created_at ||
        item.createdAt ||
        item.data_criacao ||
        item.dataCriacao ||
        item.data_abertura ||
        item.dataAbertura ||
        item.created ||
        item.updated_at ||
        item.updatedAt ||
        null
    );
}

function normalizarStatus(status) {
    if (!status) {
        return "";
    }

    return String(status)
        .trim()
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[\s-]+/g, "_");
}

function gerarUltimosDias(quantidadeDias) {
    const dias = [];

    for (let i = quantidadeDias - 1; i >= 0; i--) {
        const data = new Date();

        /*
         * Meio-dia evita comportamentos estranhos
         * durante mudanças de horário/timezone.
         */
        data.setHours(12, 0, 0, 0);
        data.setDate(data.getDate() - i);

        dias.push({
            chave: formatarDataLocal(data),

            label: data.toLocaleDateString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
            }),
        });
    }

    return dias;
}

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

    /* =========================================================
       CARREGAMENTO
    ========================================================= */

    async function carregarDashboard() {
        try {
            setCarregando(true);
            setErro("");

            /*
             * Promise.allSettled:
             *
             * Se /pecas falhar, por exemplo,
             * as ordens continuam funcionando.
             *
             * Antes, com Promise.all, uma única API com erro
             * derrubava todos os dados do Dashboard.
             */

            const resultados = await Promise.allSettled([
                api.get("/clientes"),
                api.get("/veiculos"),
                api.get("/ordens-servico"),
                api.get("/pecas"),
            ]);

            const [
                clientesResultado,
                veiculosResultado,
                ordensResultado,
                pecasResultado,
            ] = resultados;

            const clientes =
                clientesResultado.status === "fulfilled"
                    ? garantirArray(clientesResultado.value.data)
                    : [];

            const veiculos =
                veiculosResultado.status === "fulfilled"
                    ? garantirArray(veiculosResultado.value.data)
                    : [];

            const ordens =
                ordensResultado.status === "fulfilled"
                    ? garantirArray(ordensResultado.value.data)
                    : [];

            const pecas =
                pecasResultado.status === "fulfilled"
                    ? garantirArray(pecasResultado.value.data)
                    : [];

            setDados({
                clientes,
                veiculos,
                ordens,
                pecas,
            });

            /* =================================================
               LOGS ÚTEIS
               Pode deixar por enquanto.
               Depois que estiver tudo certo, pode remover.
            ================================================= */

            console.log("DASHBOARD - CLIENTES:", clientes);
            console.log("DASHBOARD - VEÍCULOS:", veiculos);
            console.log("DASHBOARD - ORDENS:", ordens);
            console.log("DASHBOARD - PEÇAS:", pecas);

            console.log(
                "STATUS DAS ORDENS:",
                [...new Set(ordens.map((ordem) => ordem.status))]
            );

            if (ordens.length > 0) {
                console.log("EXEMPLO DE OS:", ordens[0]);
                console.log(
                    "DATA IDENTIFICADA DA OS:",
                    pegarDataItem(ordens[0])
                );
            }

            /*
             * Mostra erro somente das APIs realmente importantes
             * que falharam, sem impedir o resto do Dashboard.
             */

            const errosApi = [];

            if (clientesResultado.status === "rejected") {
                console.error(
                    "Erro /clientes:",
                    clientesResultado.reason
                );

                errosApi.push("clientes");
            }

            if (veiculosResultado.status === "rejected") {
                console.error(
                    "Erro /veiculos:",
                    veiculosResultado.reason
                );

                errosApi.push("veículos");
            }

            if (ordensResultado.status === "rejected") {
                console.error(
                    "Erro /ordens-servico:",
                    ordensResultado.reason
                );

                errosApi.push("ordens de serviço");
            }

            if (pecasResultado.status === "rejected") {
                console.error(
                    "Erro /pecas:",
                    pecasResultado.reason
                );

                errosApi.push("peças");
            }

            if (errosApi.length > 0) {
                setErro(
                    `Não foi possível carregar: ${errosApi.join(", ")}.`
                );
            }
        } catch (error) {
            console.error("Erro geral do Dashboard:", error);

            setErro(
                error?.response?.data?.mensagem ||
                "Erro ao carregar informações do dashboard."
            );
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        carregarDashboard();
    }, []);

    /* =========================================================
       MÉTRICAS
    ========================================================= */

    const totalClientes = dados.clientes.length;
    const totalVeiculos = dados.veiculos.length;
    const totalPecas = dados.pecas.length;

    const ordensAbertas = dados.ordens.filter((ordem) => {
        return normalizarStatus(ordem.status) === "ABERTA";
    }).length;

    /* =========================================================
       DIAS DO PERÍODO
    ========================================================= */

    const ultimosDias = useMemo(() => {
        return gerarUltimosDias(periodo);
    }, [periodo]);

    /*
     * Set torna a procura mais segura e rápida.
     */
    const chavesPeriodo = useMemo(() => {
        return new Set(
            ultimosDias.map((dia) => dia.chave)
        );
    }, [ultimosDias]);

    /* =========================================================
       FILTRAGEM
    ========================================================= */

    function filtrarPorPeriodo(lista) {
        if (!Array.isArray(lista)) {
            return [];
        }

        return lista.filter((item) => {
            const dataItem = pegarDataItem(item);

            if (!dataItem) {
                return false;
            }

            const chave = obterChaveData(dataItem);

            if (!chave) {
                return false;
            }

            return chavesPeriodo.has(chave);
        });
    }

    function contarPorDia(lista, dias) {
        if (!Array.isArray(lista)) {
            return dias.map(() => 0);
        }

        const contagem = {};

        /*
         * Em vez de filtrar a lista inteira para cada dia,
         * fazemos uma única passagem.
         */
        lista.forEach((item) => {
            const dataItem = pegarDataItem(item);

            if (!dataItem) {
                return;
            }

            const chave = obterChaveData(dataItem);

            if (!chave) {
                return;
            }

            contagem[chave] = (contagem[chave] || 0) + 1;
        });

        return dias.map((dia) => {
            return contagem[dia.chave] || 0;
        });
    }

    const ordensFiltradas = filtrarPorPeriodo(dados.ordens);
    const clientesFiltrados = filtrarPorPeriodo(dados.clientes);
    const veiculosFiltrados = filtrarPorPeriodo(dados.veiculos);

    /* =========================================================
       STATUS DAS ORDENS
    ========================================================= */

    const ordensAbertasFiltradas = ordensFiltradas.filter((ordem) => {
        const status = normalizarStatus(ordem.status);

        return status === "ABERTA";
    }).length;

    const ordensEmAndamentoFiltradas = ordensFiltradas.filter((ordem) => {
        const status = normalizarStatus(ordem.status);

        return (
            status === "EM_ANDAMENTO" ||
            status === "ANDAMENTO"
        );
    }).length;

    const ordensFinalizadasFiltradas = ordensFiltradas.filter((ordem) => {
        const status = normalizarStatus(ordem.status);

        return (
            status === "CONCLUIDA" ||
            status === "CONCLUIDO" ||
            status === "FINALIZADA" ||
            status === "FINALIZADO"
        );
    }).length;

    const ordensCanceladasFiltradas = ordensFiltradas.filter((ordem) => {
        const status = normalizarStatus(ordem.status);

        return (
            status === "CANCELADA" ||
            status === "CANCELADO"
        );
    }).length;

    /* =========================================================
       CRESCIMENTO POR DIA
    ========================================================= */

    const labelsDias = ultimosDias.map((dia) => dia.label);

    const clientesPorDia = contarPorDia(
        clientesFiltrados,
        ultimosDias
    );

    const veiculosPorDia = contarPorDia(
        veiculosFiltrados,
        ultimosDias
    );

    /* =========================================================
       GRÁFICO ORDENS
    ========================================================= */

    const graficoOrdens = {
        labels: [
            "Aberta",
            "Em andamento",
            "Finalizada",
            "Cancelada",
        ],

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

    /* =========================================================
       GRÁFICO CRESCIMENTO
    ========================================================= */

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

    /* =========================================================
       OPÇÕES DOS GRÁFICOS
    ========================================================= */

    const opcoesGrafico = {
        responsive: true,
        maintainAspectRatio: false,

        animation: {
            duration: 500,
        },

        plugins: {
            legend: {
                position: "bottom",
            },

            tooltip: {
                enabled: true,
            },
        },

        scales: {
            y: {
                beginAtZero: true,

                ticks: {
                    precision: 0,

                    stepSize: 1,
                },
            },
        },
    };

    /* =========================================================
       JSX
    ========================================================= */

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
                    <i
                        className={`bi bi-arrow-clockwise me-1 ${carregando ? "d-inline-block" : ""
                            }`}
                    ></i>

                    {carregando
                        ? "Atualizando..."
                        : "Atualizar"}
                </button>
            </div>

            {erro && (
                <div
                    className="alert alert-warning"
                    role="alert"
                >
                    {erro}
                </div>
            )}

            {/* =========================
                CARDS
            ========================== */}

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

            {/* =========================
                FILTROS
            ========================== */}

            <div className="metric-card mt-3">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                    <div>
                        <h5 className="fw-bold mb-1">
                            Filtros dos gráficos
                        </h5>

                        <p className="text-muted mb-0">
                            Selecione o período desejado.
                        </p>
                    </div>

                    <div
                        className="btn-group"
                        role="group"
                    >
                        <button
                            type="button"
                            className={`btn ${periodo === 7
                                    ? "btn-primary"
                                    : "btn-outline-primary"
                                }`}
                            onClick={() =>
                                setPeriodo(7)
                            }
                        >
                            7 dias
                        </button>

                        <button
                            type="button"
                            className={`btn ${periodo === 14
                                    ? "btn-primary"
                                    : "btn-outline-primary"
                                }`}
                            onClick={() =>
                                setPeriodo(14)
                            }
                        >
                            14 dias
                        </button>

                        <button
                            type="button"
                            className={`btn ${periodo === 30
                                    ? "btn-primary"
                                    : "btn-outline-primary"
                                }`}
                            onClick={() =>
                                setPeriodo(30)
                            }
                        >
                            30 dias
                        </button>
                    </div>
                </div>
            </div>

            {/* =========================
                GRÁFICOS
            ========================== */}

            <div className="row g-4 mt-0">
                {/* ORDENS */}

                <div className="col-lg-6">
                    <div className="metric-card">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <div>
                                <h5 className="fw-bold mb-1">
                                    Volume de Ordens de Serviço
                                </h5>

                                <p className="text-muted mb-0 small">
                                    Dados dos últimos{" "}
                                    {periodo} dias.
                                </p>
                            </div>
                        </div>

                        <div
                            style={{
                                position: "relative",
                                width: "100%",
                                height: "320px",
                            }}
                        >
                            <Bar
                                key={`ordens-${periodo}`}
                                data={graficoOrdens}
                                options={opcoesGrafico}
                            />
                        </div>
                    </div>
                </div>

                {/* CRESCIMENTO */}

                <div className="col-lg-6">
                    <div className="metric-card">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <div>
                                <h5 className="fw-bold mb-1">
                                    Crescimento de cadastros
                                </h5>

                                <p className="text-muted mb-0 small">
                                    Clientes e veículos
                                    cadastrados nos últimos{" "}
                                    {periodo} dias.
                                </p>
                            </div>
                        </div>

                        <div
                            style={{
                                position: "relative",
                                width: "100%",
                                height: "320px",
                            }}
                        >
                            <Line
                                key={`crescimento-${periodo}`}
                                data={
                                    graficoCrescimento
                                }
                                options={opcoesGrafico}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Dashboard;