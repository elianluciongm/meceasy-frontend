import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../services/api";
import { normalizarTelefoneWhatsApp, montarLinkWhatsApp } from "../../services/whatsapp";
import { useAtualizacaoTempoReal } from "../../services/adminRealtime";
import { useAuth } from "../../context/AuthContext";
import { confirmarExclusao, avisarErroOperacao } from "../../services/confirmacao";
import DetalhesOrdemServico from "./DetalhesOrdemServico";
import EditorOrcamento from "./EditorOrcamento";
import PreviewFotosPendentes from "./PreviewFotosPendentes";
import { lerQuantidade, mostrarQuantidade } from "../../services/quantidades";
import { incluirPecaNoOrcamento } from "./pecasOrcamento";
import NotificacoesOrcamento from "../../components/NotificacoesOrcamento";
import { formatarCampoDataHora, itensOrcamentoAlterados } from "./datasOs";
import { formatarDataHoraOficina, formatarDataCurtaOficina } from "../../services/horarioOficina";
import { mascaraCpfCnpj, mascaraTelefone, mascaraPlaca, COMBUSTIVEIS, somenteDigitos } from "../../services/mascarasCadastro";

const FORM_INICIAL = {
    cliente_id: "",
    veiculo_id: "",
    solicitado: "",
    km_entrada: "",
    data_criacao: "",
    data_conclusao: "",
    nova_observacao: "",
    conclusao: "",
    status: "PENDENTE",
    motivo_cancelamento: "",
};

const PECA_INICIAL = { tipo: "ESTOQUE", peca_id: "", descricao_manual: "", quantidade: "1", valor_unitario: "" };
const SERVICO_INICIAL = { tipo: "CATALOGO", servico_id: "", descricao_manual: "", valor_servico: "" };

function OrdensServico() {
    const { usuario } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const podeExcluir = ["ADMINISTRADOR", "GERENTE"].includes(usuario?.perfil);

    const [ordens, setOrdens] = useState([]);
    const [clientes, setClientes] = useState([]);
    const [veiculos, setVeiculos] = useState([]);
    const [vinculos, setVinculos] = useState([]);
    const [pecas, setPecas] = useState([]);
    const [servicos, setServicos] = useState([]);
    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [salvandoRapido, setSalvandoRapido] = useState(false);
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");
    const [compartilhandoPdf, setCompartilhandoPdf] = useState(false);
    const [linkWhatsAppManual, setLinkWhatsAppManual] = useState("");

    const [modalAberto, setModalAberto] = useState(false);
    const [modalVisualizar, setModalVisualizar] = useState(false);
    const [abaEdicao, setAbaEdicao] = useState("entrada");
    const [abaVisualizacao, setAbaVisualizacao] = useState("resumo");
    const [retornarParaVisualizacao, setRetornarParaVisualizacao] = useState(false);
    const [filtroRapido, setFiltroRapido] = useState("ANDAMENTO");
    const [buscaGeral, setBuscaGeral] = useState("");
    const [ordenacaoLista, setOrdenacaoLista] = useState("MAIS_RECENTES");
    const [limiteVisivel, setLimiteVisivel] = useState(12);
    const [menuOsAberto, setMenuOsAberto] = useState(null);
    const [aprovandoManual, setAprovandoManual] = useState(false);
    const [gerandoLinkOrcamento, setGerandoLinkOrcamento] = useState(false);
    const [ordemEditando, setOrdemEditando] = useState(null);
    const [ordemVisualizando, setOrdemVisualizando] = useState(null);
    const [form, setForm] = useState(FORM_INICIAL);
    // Não reenviar horários persistidos ao salvar ou registrar entrega.
    // Uma correção exige uma ação explícita do usuário.
    const [corrigirInicio, setCorrigirInicio] = useState(false);
    const [corrigirConclusao, setCorrigirConclusao] = useState(false);

    const [itensPeca, setItensPeca] = useState([]);
    const [itensServico, setItensServico] = useState([]);
    const [itemPecaForm, setItemPecaForm] = useState(PECA_INICIAL);
    const [itemServicoForm, setItemServicoForm] = useState(SERVICO_INICIAL);

    const [mostrarNovoCliente, setMostrarNovoCliente] = useState(false);
    const [novoCliente, setNovoCliente] = useState({ nome: "", cpf_cnpj: "", email: "", telefone: "", endereco: "", sem_email: false });
    const [mostrarNovoVeiculo, setMostrarNovoVeiculo] = useState(false);
    const [novoVeiculo, setNovoVeiculo] = useState({ placa: "", marca: "", modelo: "", combustivel: "", observacoes: "" });

    const [fotosPendentes, setFotosPendentes] = useState([]);
    const [fotoInputKey, setFotoInputKey] = useState(Date.now());
    const [fotosVistoria, setFotosVistoria] = useState([]);
    const [carregandoFotos, setCarregandoFotos] = useState(false);

    const [filtros, setFiltros] = useState({ cliente: "", veiculo: "", etapa: "", status_orcamento: "", solicitado: "" });

    async function carregarDados() {
        try {
            setCarregando(true);
            setErro("");
            const resultados = await Promise.all([
                api.get("/ordens-servico"), api.get("/clientes"), api.get("/veiculos"),
                api.get("/veiculo-cliente"), api.get("/pecas"), api.get("/servicos"),
            ]);
            setOrdens(resultados[0].data || []);
            setClientes(resultados[1].data || []);
            setVeiculos(resultados[2].data || []);
            setVinculos(resultados[3].data || []);
            setPecas(resultados[4].data || []);
            setServicos(resultados[5].data || []);
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Erro ao carregar dados das ordens de serviço.");
        } finally { setCarregando(false); }
    }

    async function atualizarCatalogos() {
        try {
            const [pecasResponse, servicosResponse] = await Promise.all([api.get("/pecas"), api.get("/servicos")]);
            setPecas(pecasResponse.data || []);
            setServicos(servicosResponse.data || []);
            setSucesso("Catálogos de peças e serviços atualizados.");
        } catch (error) { setErro(error.response?.data?.mensagem || "Erro ao atualizar catálogos."); }
    }

    useAtualizacaoTempoReal(["ordens-servico", "clientes", "veiculos", "vinculos", "pecas", "servicos"], carregarDados);

    useEffect(() => { carregarDados(); }, []);

    // Pesquisa e filtros sempre começam pela primeira página; não usamos rolagem lateral.
    useEffect(() => { setLimiteVisivel(12); setMenuOsAberto(null); }, [buscaGeral, filtros, filtroRapido]);
    useEffect(() => {
        if (menuOsAberto === null) return undefined;
        const fecharMenu = (evento) => {
            if (evento.type === "keydown" && evento.key !== "Escape") return;
            if (evento.type === "pointerdown" && evento.target.closest?.(".os-compact-more")) return;
            setMenuOsAberto(null);
        };
        document.addEventListener("pointerdown", fecharMenu);
        document.addEventListener("keydown", fecharMenu);
        return () => {
            document.removeEventListener("pointerdown", fecharMenu);
            document.removeEventListener("keydown", fecharMenu);
        };
    }, [menuOsAberto]);

    // Impede que o scroll do mouse/touch movimente a lista de trás enquanto a OS está aberta.
    useEffect(() => {
        if (!modalAberto && !modalVisualizar) return undefined;
        const anteriorBody = document.body.style.overflow;
        const anteriorHtml = document.documentElement.style.overflow;
        document.body.style.overflow = "hidden";
        document.documentElement.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = anteriorBody;
            document.documentElement.style.overflow = anteriorHtml;
        };
    }, [modalAberto, modalVisualizar]);

    useEffect(() => {
        const osId = Number(location.state?.abrirOsId);
        if (!osId || carregando || ordens.length === 0) return;

        const ordem = ordens.find((item) => Number(item.id) === osId);
        if (ordem) {
            abrirVisualizar(ordem);
        } else {
            setErro("A ordem de serviço vinculada não foi encontrada.");
        }

        navigate(location.pathname, { replace: true, state: null });
    }, [location.state?.abrirOsId, location.pathname, carregando, ordens, navigate]);

    function limparFormulario() {
        setCorrigirInicio(false);
        setCorrigirConclusao(false);
        setForm({ ...FORM_INICIAL, data_criacao: formatarCampoDataHora() });
        setItensPeca([]);
        setItensServico([]);
        setItemPecaForm(PECA_INICIAL);
        setItemServicoForm(SERVICO_INICIAL);
        setFotosPendentes([]);
        setFotosVistoria([]);
        setFotoInputKey(Date.now());
        setOrdemEditando(null);
        setMostrarNovoCliente(false);
        setMostrarNovoVeiculo(false);
        setNovoCliente({ nome: "", cpf_cnpj: "", email: "", telefone: "", endereco: "", sem_email: false });
        setNovoVeiculo({ placa: "", marca: "", modelo: "", combustivel: "", observacoes: "" });
    }

    function abrirNova() {
        setRetornarParaVisualizacao(false);
        setAbaEdicao("entrada");
        limparFormulario();
        setErro(""); setSucesso(""); setModalAberto(true);
    }

    async function abrirEditar(ordem, abaInicial = "entrada") {
        setCorrigirInicio(false);
        setCorrigirConclusao(false);
        setAbaEdicao(abaInicial === "vistoria" ? "entrada" : abaInicial);
        setOrdemEditando(ordem);
        setErro(""); setSucesso("");
        setForm({
            cliente_id: String(ordem.cliente_id || ""),
            veiculo_id: String(ordem.veiculo_id || ""),
            solicitado: ordem.solicitado || "",
            km_entrada: ordem.km_entrada ?? "",
            data_criacao: formatarCampoDataHora(ordem.data_criacao || ordem.created_at),
            data_conclusao: formatarCampoDataHora(ordem.data_conclusao),
            nova_observacao: "",
            conclusao: ordem.conclusao || "",
            status: ordem.status || "PENDENTE",
            motivo_cancelamento: ordem.motivo_cancelamento || "",
        });
        setItensPeca((ordem.pecas_os || []).map((i) => {
            const nome = i.peca?.nome || "";
            const manual = nome.startsWith("[Compra direta] ");
            return {
                id: i.id,
                peca_id: i.peca_id,
                descricao_manual: manual ? nome.replace("[Compra direta] ", "") : "",
                manual,
                quantidade: Number(i.quantidade),
                valor_unitario: Number(i.valor_unitario),
                peca: i.peca,
            };
        }));
        setItensServico((ordem.servicos_os || []).map((i) => {
            const descricao = i.servico?.descricao || "";
            const manual = descricao.startsWith("[Avulso] ");
            return {
                id: i.id,
                servico_id: i.servico_id,
                descricao_manual: manual ? descricao.replace("[Avulso] ", "") : "",
                manual,
                valor_servico: Number(i.valor_servico),
                servico: i.servico,
            };
        }));
        setFotosPendentes([]);
        setFotosVistoria([]);
        setFotoInputKey(Date.now());
        setModalAberto(true);
        await carregarFotosVistoria(ordem.id);
    }

    async function abrirVisualizar(ordem) {
        setAbaVisualizacao("resumo");
        setRetornarParaVisualizacao(false);
        setOrdemVisualizando(ordem);
        setFotosVistoria([]);
        setModalVisualizar(true);
        setErro("");
        setLinkWhatsAppManual("");
        await carregarFotosVistoria(ordem.id);
    }

    function fecharModal() {
        setRetornarParaVisualizacao(false);
        setModalAberto(false);
        limparFormulario();
        setErro("");
    }

    function handleChange(e) {
        const { name, value } = e.target;
        if (name === "cliente_id") {
            setForm((atual) => ({ ...atual, cliente_id: value, veiculo_id: "" }));
            setMostrarNovoVeiculo(false);
        } else setForm((atual) => ({ ...atual, [name]: value }));
    }

    function buscarCliente(ordem) {
        return ordem.cliente || clientes.find((c) => Number(c.id) === Number(ordem.cliente_id));
    }

    function buscarVeiculo(ordem) {
        return ordem.veiculo || veiculos.find((v) => Number(v.id) === Number(ordem.veiculo_id));
    }

    function veiculosDoClienteSelecionado() {
        if (!form.cliente_id) return [];
        const ids = vinculos
            .filter((v) => Number(v.cliente_id) === Number(form.cliente_id) && !v.data_fim)
            .map((v) => Number(v.veiculo_id));
        if (form.veiculo_id) ids.push(Number(form.veiculo_id));
        return veiculos.filter((v) => ids.includes(Number(v.id)));
    }

    function moeda(valor) {
        return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    }

    const valorTotalForm = useMemo(() => {
        const totalPecas = itensPeca.reduce((s, i) => s + Number(i.quantidade || 0) * Number(i.valor_unitario || 0), 0);
        const totalServicos = itensServico.reduce((s, i) => s + Number(i.valor_servico || 0), 0);
        return totalPecas + totalServicos;
    }, [itensPeca, itensServico]);

    const orcamentoAlterado = useMemo(() => itensOrcamentoAlterados(ordemEditando, itensPeca, itensServico), [ordemEditando, itensPeca, itensServico]);
    const podeEnviarOrcamento = ["PENDENTE", "ABERTA", "EM_ANDAMENTO"].includes(form.status) &&
        (!ordemEditando || (ordemEditando.status_orcamento === "PENDENTE" || orcamentoAlterado));

    function traduzirOrcamento(ordem) {
        if (ordem.status === "EM_ANDAMENTO" && ordem.status_orcamento === "PENDENTE") return "Complemento aguardando cliente";
        if (ordem.status === "EM_ANDAMENTO" && ordem.status_orcamento === "REPROVADO") return "Complemento recusado — revisar";
        // O orçamento já foi aprovado, mas a ação útil agora é a etapa do ATENDIMENTO.
        if (ordem.status === "ENCERRADA") return "Atendimento encerrado";
        if (ordem.status === "CONCLUIDA") return "Serviço finalizado";
        if (ordem.status === "CANCELADA") return "Atendimento cancelado";
        return ({ PENDENTE: "Aguardando cliente", APROVADO: "Autorizado", REPROVADO: "Recusado" })[ordem.status_orcamento] || "Aguardando cliente";
    }

    function classeOrcamento(ordem) {
        if (["ENCERRADA", "CONCLUIDA"].includes(ordem.status)) return "os-budget-state os-budget-state-finished";
        if (ordem.status === "CANCELADA" || ordem.status_orcamento === "REPROVADO") return "os-budget-state os-budget-state-rejected";
        return ordem.status_orcamento === "APROVADO" ? "os-budget-state os-budget-state-approved" : "os-budget-state os-budget-state-pending";
    }

    function obterEtapa(ordem) {
        if (ordem.status === "CANCELADA") return { chave: "CANCELADA", titulo: "Cancelada", classe: "os-stage-cancelada", grupo: "FINALIZADA" };
        if (ordem.status === "ENCERRADA") return { chave: "ENCERRADA", titulo: "Encerrada / entregue", classe: "os-stage-encerrada", grupo: "FINALIZADA" };
        if (ordem.status === "CONCLUIDA") return { chave: "CONCLUIDA", titulo: "Serviço concluído", classe: "os-stage-concluida", grupo: "CONCLUIDA" };
        if (ordem.status === "EM_ANDAMENTO" && ordem.status_orcamento === "PENDENTE") return { chave: "AGUARDANDO_APROVACAO", titulo: "Em andamento · novo orçamento pendente", classe: "os-stage-pendente", grupo: "ATIVA" };
        if (ordem.status === "EM_ANDAMENTO" && ordem.status_orcamento === "REPROVADO") return { chave: "REVISAR_ORCAMENTO", titulo: "Em andamento · complemento recusado", classe: "os-stage-cancelada", grupo: "ATIVA" };
        if (ordem.status === "EM_ANDAMENTO") return { chave: "EM_ANDAMENTO", titulo: "Em andamento", classe: "os-stage-andamento", grupo: "ATIVA" };
        if ((ordem.status_orcamento || "PENDENTE") === "REPROVADO") return { chave: "CANCELADA", titulo: "Orçamento reprovado", classe: "os-stage-cancelada", grupo: "FINALIZADA" };
        return { chave: "AGUARDANDO_APROVACAO", titulo: "Em andamento · orçamento pendente", classe: "os-stage-andamento", grupo: "ATIVA" };
    }

    function situacaoDaLista(ordem) {
        if (ordem.status === "ENCERRADA") return { texto: "Entregue", icone: "bi-box-seam", classe: "os-stage-encerrada" };
        if (ordem.status === "CANCELADA") return { texto: "Cancelada", icone: "bi-x-circle", classe: "os-stage-cancelada" };
        if (ordem.status === "CONCLUIDA") return { texto: "Concluída", icone: "bi-check-circle", classe: "os-stage-concluida" };
        if (ordem.status === "EM_ANDAMENTO") return { texto: "Em andamento", icone: "bi-tools", classe: "os-stage-andamento" };
        // A OS permanece aberta/em andamento, independentemente de já ter orçamento.
        return { texto: "Em andamento", icone: "bi-tools", classe: "os-stage-andamento" };
    }

    function detalheHorarioLista(ordem) {
        // ENCERRADA não possui data de entrega própria no modelo: exibir apenas a
        // conclusão real, nunca fazer parecer que o veículo foi entregue nesse instante.
        if (["CONCLUIDA", "ENCERRADA"].includes(ordem.status) && ordem.data_conclusao) {
            return `Finalizado em ${formatarDataHoraOficina(ordem.data_conclusao)}`;
        }
        if (ordem.status === "CANCELADA") return "Atendimento cancelado";
        return ordem.data_criacao ? `Iniciado em ${formatarDataHoraOficina(ordem.data_criacao)}` : "Início não informado";
    }

    function situacaoOrcamentoLista(ordem) {
        if (ordem.status_orcamento === "APROVADO") return { texto: "Orçamento aprovado", icone: "bi-check-circle", classe: "os-budget-state-approved" };
        if (ordem.status_orcamento === "REPROVADO") return { texto: "Orçamento recusado", icone: "bi-x-circle", classe: "os-budget-state-rejected" };
        if (ordem.status === "EM_ANDAMENTO") return { texto: "Novo orçamento pendente", icone: "bi-clock-history", classe: "os-budget-state-pending" };
        const possuiItens = (ordem.pecas_os?.length || 0) + (ordem.servicos_os?.length || 0) > 0;
        return { texto: possuiItens ? "Aguardando aprovação" : "Orçamento a montar", icone: possuiItens ? "bi-clock-history" : "bi-receipt", classe: "os-budget-state-pending" };
    }

    function adicionarPeca() {
        const manual = itemPecaForm.tipo === "MANUAL";
        const descricao = String(itemPecaForm.descricao_manual || "").trim();
        const pecaId = Number(itemPecaForm.peca_id);
        const peca = pecas.find(p => Number(p.id) === pecaId);
        if (manual && !descricao) return setErro("Descreva a peça comprada/adicionada manualmente.");
        if (!manual && !peca) return setErro("Selecione uma peça do estoque.");

        // O estoque listado já teve as quantidades persistidas desta OS abatidas.
        // Repor virtualmente a reserva anterior impede rejeitar uma soma válida.
        const reservadaNestaOs = manual ? 0 : (ordemEditando?.pecas_os || [])
            .filter(item => Number(item.peca_id) === pecaId)
            .reduce((total, item) => total + Number(item.quantidade), 0);
        const resultado = incluirPecaNoOrcamento({
            itens: itensPeca,
            novaPeca: {
                manual, peca_id: manual ? null : pecaId, descricao_manual: manual ? descricao : "",
                quantidade: itemPecaForm.quantidade, valor_unitario: itemPecaForm.valor_unitario,
                ...(manual ? {} : { peca }),
            },
            estoqueDisponivel: manual ? null : peca.quantidade,
            quantidadeJaReservada: reservadaNestaOs,
        });
        if (resultado.erro) return setErro(resultado.erro);
        setItensPeca(resultado.itens);
        setItemPecaForm(PECA_INICIAL);
        setErro("");
        setSucesso(resultado.somado ? `Quantidade somada à peça: ${mostrarQuantidade(resultado.quantidadeTotal)} no total.` : "");
    }

    function adicionarServico() {
        if (itemServicoForm.tipo === "MANUAL") {
            const descricao = itemServicoForm.descricao_manual.trim();
            const valor = Number(itemServicoForm.valor_servico);
            if (!descricao) return setErro("Descreva o serviço realizado manualmente.");
            if (!Number.isFinite(valor) || valor < 0) return setErro("Informe um valor válido para o serviço.");
            if (itensServico.some((i) => i.manual && (i.descricao_manual || "").toLowerCase() === descricao.toLowerCase())) return setErro("Este serviço manual já foi adicionado à OS.");
            setItensServico((atual) => [...atual, { manual: true, servico_id: null, descricao_manual: descricao, valor_servico: valor }]);
        } else {
            const servicoId = Number(itemServicoForm.servico_id);
            const servico = servicos.find((s) => Number(s.id) === servicoId);
            if (!servico) return setErro("Selecione um serviço do catálogo.");
            const valor = Number(itemServicoForm.valor_servico === "" ? servico.valor_base : itemServicoForm.valor_servico);
            if (!Number.isFinite(valor) || valor < 0) return setErro("Informe um valor de serviço válido.");
            if (itensServico.some((i) => !i.manual && Number(i.servico_id) === servicoId)) return setErro("Este serviço já foi adicionado à OS.");
            setItensServico((atual) => [...atual, { manual: false, servico_id: servicoId, descricao_manual: "", valor_servico: valor, servico }]);
        }
        setItemServicoForm(SERVICO_INICIAL);
        setErro("");
    }

    function selecionarServico(id) {
        const servico = servicos.find((s) => Number(s.id) === Number(id));
        setItemServicoForm((atual) => ({ ...atual, servico_id: id, valor_servico: servico ? String(servico.valor_base ?? "") : "" }));
    }

    async function cadastrarClienteRapido() {
        try {
            setSalvandoRapido(true); setErro("");
            if (!novoCliente.nome.trim() || ![11,14].includes(somenteDigitos(novoCliente.cpf_cnpj).length) || ![10,11].includes(somenteDigitos(novoCliente.telefone).length)) return setErro("Informe nome, CPF/CNPJ e telefone com DDD válidos.");
            const response = await api.post("/clientes", novoCliente);
            const cliente = response.data?.cliente;
            if (!cliente?.id) throw new Error("Cliente criado, mas a API não retornou o cadastro.");
            setClientes((atual) => [...atual, cliente]);
            setForm((atual) => ({ ...atual, cliente_id: String(cliente.id), veiculo_id: "" }));
            setMostrarNovoCliente(false);
            setNovoCliente({ nome: "", cpf_cnpj: "", email: "", telefone: "", endereco: "", sem_email: false });
            setSucesso("Cliente cadastrado dentro da OS. Agora cadastre ou selecione o veículo.");
        } catch (error) { setErro(error.response?.data?.mensagem || error.message || "Erro ao cadastrar cliente."); }
        finally { setSalvandoRapido(false); }
    }

    async function cadastrarVeiculoRapido() {
        try {
            setSalvandoRapido(true); setErro("");
            if (!form.cliente_id) return setErro("Selecione ou cadastre o cliente antes do veículo.");
            if (!novoVeiculo.placa.trim() || !novoVeiculo.modelo.trim()) return setErro("Placa e modelo são obrigatórios.");
            const response = await api.post("/veiculos", { ...novoVeiculo, placa: mascaraPlaca(novoVeiculo.placa) });
            const veiculo = response.data?.veiculo;
            if (!veiculo?.id) throw new Error("Veículo criado, mas a API não retornou o cadastro.");
            const vinculoResponse = await api.post("/veiculo-cliente", { cliente_id: Number(form.cliente_id), veiculo_id: Number(veiculo.id), data_inicio: new Date().toISOString().split("T")[0], data_fim: null });
            setVeiculos((atual) => [...atual, veiculo]);
            setVinculos((atual) => [...atual, { ...(vinculoResponse.data?.vinculo || {}), cliente_id: Number(form.cliente_id), veiculo_id: Number(veiculo.id), veiculo }]);
            setForm((atual) => ({ ...atual, veiculo_id: String(veiculo.id) }));
            setMostrarNovoVeiculo(false);
            setNovoVeiculo({ placa: "", marca: "", modelo: "", combustivel: "", observacoes: "" });
            setSucesso("Veículo cadastrado e selecionado na OS.");
        } catch (error) { setErro(error.response?.data?.mensagem || error.message || "Erro ao cadastrar veículo."); }
        finally { setSalvandoRapido(false); }
    }

    function dispositivoMovel() {
        return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
    }

    function exibirMensagemNaAba(aba, titulo, mensagem) {
        if (!aba || aba.closed) return;
        try {
            // Texto puro: não inserir nome do cliente, telefone nem HTML não confiável na aba.
            aba.document.title = titulo;
            aba.document.body.style.cssText = "font: 16px system-ui, sans-serif; padding: 32px; line-height: 1.6";
            aba.document.body.textContent = mensagem;
        } catch { /* A aba pode já ter sido fechada ou bloqueada pelo navegador. */ }
    }

    async function visualizarPdf(id) {
        // PDF em aba própria, sem substituir uma conversa do WhatsApp.
        const aba = window.open("about:blank", "_blank");
        try {
            const resposta = await api.get(`/pdf/ordem-servico/${id}`, { responseType: "blob" });
            const url = URL.createObjectURL(new Blob([resposta.data], { type: "application/pdf" }));
            if (aba) aba.location.replace(url);
            else {
                const link = document.createElement("a");
                link.href = url; link.download = `ordem-servico-${id}.pdf`;
                document.body.appendChild(link); link.click(); link.remove();
                setSucesso("O navegador bloqueou a nova aba; o PDF foi disponibilizado para download.");
            }
            window.setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
        } catch (error) {
            aba?.close();
            setErro(error.response?.data?.mensagem || "Não foi possível abrir o PDF da ordem de serviço.");
        }
    }

    async function enviarPdfWhatsApp(ordem) {
        if (compartilhandoPdf) return;
        const cliente = buscarCliente(ordem);
        const veiculo = buscarVeiculo(ordem);
        const telefone = normalizarTelefoneWhatsApp(cliente?.telefone);
        if (!telefone) {
            setErro("O telefone do cliente é inválido para o WhatsApp. Cadastre o número com DDD, por exemplo: 54 99999-9999.");
            return;
        }

        // Abrir a aba ainda no clique evita o bloqueio de popups após o await da API.
        // Se a API falhar, a aba permanece aberta com uma explicação, em vez de piscar e desaparecer.
        const aba = window.open("", "meceasy_whatsapp");
        exibirMensagemNaAba(aba, "Preparando envio — MecEasy", "Preparando o link seguro do PDF. O WhatsApp será aberto automaticamente quando estiver pronto...");
        setCompartilhandoPdf(true);
        setErro("");
        setSucesso("");
        setLinkWhatsAppManual("");
        try {
            const resposta = await api.post(`/pdf/ordem-servico/${ordem.id}/compartilhar`);
            const url = resposta.data?.url;
            if (typeof url !== "string" || !url.startsWith("https://")) {
                throw new Error("A API não retornou um link HTTPS válido para o documento.");
            }
            const intro = ordem.status === "ENCERRADA"
                ? "Seu serviço foi encerrado e o veículo está pronto para retirada."
                : "Segue o documento atualizado da sua ordem de serviço.";
            const mensagem = `Olá, ${cliente?.nome || "cliente"}! ${intro}\n\nVeículo: ${veiculo ? `${veiculo.placa} - ${veiculo.modelo}` : "informado"}.\n\n📄 Consulte ou baixe seu PDF pelo link seguro (válido por 30 dias):\n${url}\n\nObrigado por confiar na nossa oficina!`;
            const whatsapp = montarLinkWhatsApp(telefone, mensagem, { mobile: dispositivoMovel() });
            setLinkWhatsAppManual(whatsapp); // Alternativa explícita se Opera/Chrome bloquear o redirecionamento.
            if (aba && !aba.closed) {
                aba.location.href = whatsapp;
                setSucesso("O WhatsApp foi aberto. Confira o contato e confirme o envio da mensagem.");
            } else {
                setSucesso("PDF preparado! O navegador bloqueou a nova aba. Use o botão 'Abrir WhatsApp' abaixo.");
            }
        } catch (error) {
            const status = error.response?.status;
            const detalhe = error.response?.data?.mensagem || error.message || "Falha desconhecida.";
            const aviso = `Não foi possível preparar o compartilhamento do PDF${status ? ` (HTTP ${status})` : ""}: ${detalhe}`;
            setErro(aviso);
            exibirMensagemNaAba(aba, "Falha ao preparar envio — MecEasy", "Não foi possível gerar o link do PDF. Volte à janela do MecEasy e leia a mensagem de erro exibida na ordem de serviço. Nenhuma mensagem foi enviada.");
        } finally {
            setCompartilhandoPdf(false);
        }
    }

    async function solicitarAprovacaoWhatsApp(ordem, janelaPreparada = null) {
        if (gerandoLinkOrcamento) return;
        const cliente = buscarCliente(ordem);
        const telefone = normalizarTelefoneWhatsApp(cliente?.telefone);
        if (!telefone) {
            janelaPreparada?.close();
            return setErro("Cadastre um telefone com DDD para enviar o orçamento pelo WhatsApp.");
        }
        // Ao salvar e enviar, a janela foi aberta no clique antes do salvamento assíncrono.
        const aba = janelaPreparada || window.open("", "meceasy_whatsapp");
        exibirMensagemNaAba(aba, "Preparando orçamento — MecEasy", "Gerando o link seguro do orçamento. Aguarde...");
        try {
            setGerandoLinkOrcamento(true);
            setErro(""); setLinkWhatsAppManual("");
            const { data } = await api.post(`/ordens-servico/${ordem.id}/link-orcamento`);
            if (!data?.token) throw new Error("O servidor não retornou o link de aprovação.");
            // O token vai no fragmento (#), nunca no caminho, query ou logs do site.
            const url = `${window.location.origin}/o#${data.token}`;
            const veiculo = buscarVeiculo(ordem);
            const mensagem = `Olá, ${cliente?.nome || "cliente"}!\nOrçamento da OS #${ordem.id}${veiculo?.placa ? ` • ${veiculo.placa}` : ""}\nTotal: ${moeda(data.valor_total)}\n\nAprove ou recuse aqui (sem login):\n${url}`;
            const link = montarLinkWhatsApp(telefone, mensagem, { mobile: dispositivoMovel() });
            setLinkWhatsAppManual(link);
            if (aba && !aba.closed) {
                aba.location.href = link;
                setSucesso("WhatsApp preparado. Confira o destinatário e envie a mensagem.");
            } else setSucesso("Link preparado. Use 'Abrir WhatsApp' na visualização da OS.");
        } catch (error) {
            setErro(error.response?.data?.mensagem || error.message || "Não foi possível gerar o link do orçamento.");
            exibirMensagemNaAba(aba, "Não foi possível preparar o orçamento", "Volte à janela do MecEasy para conferir o erro. Nenhuma mensagem foi enviada.");
        } finally { setGerandoLinkOrcamento(false); }
    }

    async function registrarAprovacaoManual(dados) {
        if (!ordemVisualizando || aprovandoManual) return false;
        try {
            setAprovandoManual(true);
            setErro("");
            const response = await api.post(`/ordens-servico/${ordemVisualizando.id}/aprovar-manualmente`, dados);
            const atualizada = response.data?.ordem_servico;
            if (!atualizada) throw new Error("A aprovação foi registrada, mas não foi possível atualizar os detalhes. Reabra a OS.");
            setOrdemVisualizando(atualizada);
            setSucesso("Orçamento aprovado manualmente. Serviço em andamento.");
            await carregarDados();
            return true;
        } catch (error) {
            setErro(error.response?.data?.mensagem || error.message || "Falha ao registrar aprovação manual.");
            return false;
        } finally {
            setAprovandoManual(false);
        }
    }

    function avisarConclusao(ordem) {
        const cliente = buscarCliente(ordem);
        const veiculo = buscarVeiculo(ordem);
        const telefone = normalizarTelefoneWhatsApp(cliente?.telefone);
        if (!telefone) return setErro("O telefone do cliente é inválido para o WhatsApp. Cadastre-o com DDD.");
        const mensagem = `Olá, ${cliente?.nome || "cliente"}! Seu veículo ${veiculo ? `${veiculo.placa} - ${veiculo.modelo}` : ""} está com o serviço concluído e pronto para retirada.`;
        const whatsapp = montarLinkWhatsApp(telefone, mensagem, { mobile: dispositivoMovel() });
        setLinkWhatsAppManual("");
        setErro("");
        const aba = window.open(whatsapp, "meceasy_whatsapp");
        if (!aba) {
            setLinkWhatsAppManual(whatsapp);
            setErro("O navegador bloqueou o WhatsApp. Use o link de abertura manual abaixo.");
        }
    }

    function handleSelecionarFotos(e) {
        const arquivos = Array.from(e.target.files || []);
        const tipos = ["image/jpeg", "image/png", "image/webp"];
        if (arquivos.some((f) => !tipos.includes(f.type) || f.size > 15 * 1024 * 1024)) {
            setErro("Utilize fotos JPG, PNG ou WebP com até 15 MB cada.");
            setFotoInputKey(Date.now());
            return;
        }
        // Envia original inalterado para evidência; backend gera a versão WebP para visualização.
        setFotosPendentes((atual) => [...atual, ...arquivos.map((file) => ({ file, tamanhoOriginal: file.size }))]);
        setFotoInputKey(Date.now());
    }

    function removerFotoPendente(index) {
        setFotosPendentes((atual) => atual.filter((_, posicao) => posicao !== index));
    }

    async function enviarFotosDaOrdem(ordemId) {
        for (const item of fotosPendentes) {
            const data = new FormData();
            data.append("ordem_servico_id", ordemId);
            data.append("foto", item.file);
            await api.post("/fotos-vistoria", data, { headers: { "Content-Type": "multipart/form-data" } });
        }
    }

    function montarUrlFoto(caminho) {
        return caminho?.startsWith("http") ? caminho : `${api.defaults.baseURL || "https://api.meceasy.com.br"}${caminho || ""}`;
    }

    async function carregarFotosVistoria(ordemId) {
        try {
            setCarregandoFotos(true);
            const response = await api.get(`/fotos-vistoria/ordem-servico/${ordemId}`);
            setFotosVistoria(response.data || []);
        } catch (error) { setErro(error.response?.data?.mensagem || "Erro ao carregar fotos da vistoria."); }
        finally { setCarregandoFotos(false); }
    }

    function definirStatus(novoStatus) {
        if (novoStatus === "CONCLUIDA" && (!ordemEditando || corrigirInicio) && form.data_criacao > formatarCampoDataHora()) {
            setErro("O início da OS está no futuro. Ajuste a data e hora na etapa Entrada antes de concluir.");
            return;
        }
        setErro("");
        setForm((atual) => ({ ...atual, status: novoStatus,
            data_conclusao: novoStatus === "CONCLUIDA" && !atual.data_conclusao ? formatarCampoDataHora() : atual.data_conclusao,
            motivo_cancelamento: novoStatus === "CANCELADA" ? atual.motivo_cancelamento : "",
        }));
    }

    async function handleSubmit(e) {
        e.preventDefault();
        if (salvando) return;
        // A ação vem do botão pressionado; o envio nunca acontece ao salvar normalmente.
        const enviarOrcamento = e.nativeEvent?.submitter?.value === "enviar_orcamento";
        setErro(""); setSucesso("");
        if (!form.cliente_id || !form.veiculo_id || !form.solicitado.trim() || !form.data_criacao) return setErro("Preencha cliente, veículo, data e hora de início e solicitação na etapa Entrada.");
        if (form.km_entrada !== "" && (!/^\d{1,7}$/.test(String(form.km_entrada)) || Number(form.km_entrada) > 9999999)) return setErro("Informe a quilometragem de entrada em km, sem casas decimais.");
        if (form.status === "CANCELADA" && !form.motivo_cancelamento.trim()) return setErro("Informe o motivo do cancelamento.");
        if (enviarOrcamento && (itensPeca.length + itensServico.length) === 0) return setErro("Adicione pelo menos uma peça ou serviço antes de enviar o orçamento.");
        if (enviarOrcamento && !podeEnviarOrcamento) return setErro("Altere os itens do orçamento antes de solicitar nova aprovação.");
        if (form.status === "CONCLUIDA" && (ordemEditando?.status_orcamento !== "APROVADO" || orcamentoAlterado)) return setErro("Não é possível concluir: o orçamento atual precisa ser aprovado pelo cliente.");
        const agoraOficina = formatarCampoDataHora();
        const validandoInicio = !ordemEditando || corrigirInicio;
        const concluindoAgora = form.status === "CONCLUIDA" && ordemEditando?.status !== "CONCLUIDA";
        const validandoConclusao = concluindoAgora || (corrigirConclusao && form.status === "CONCLUIDA");
        // Horários antigos podem ter sido convertidos erroneamente em edições anteriores.
        // Não interpretá-los nem reenviá-los quando o usuário não pediu uma correção.
        if (validandoInicio && form.data_criacao > agoraOficina) return setErro("A data e hora de início estão no futuro. Corrija o início da OS antes de salvar.");
        if (validandoConclusao && !form.data_conclusao) {
            setAbaEdicao("conclusao");
            return setErro("Informe a data e hora de conclusão do serviço.");
        }
        if (validandoConclusao && form.data_conclusao > agoraOficina) {
            setAbaEdicao("conclusao");
            return setErro("A data e hora de conclusão não podem estar no futuro.");
        }
        if (validandoConclusao && validandoInicio && form.data_conclusao < form.data_criacao) {
            setAbaEdicao("conclusao");
            return setErro("A conclusão é anterior ao início da OS. Confira os horários.");
        }
        if (enviarOrcamento && !normalizarTelefoneWhatsApp(clientes.find(c => Number(c.id) === Number(form.cliente_id))?.telefone)) return setErro("Para enviar, informe um WhatsApp com DDD no cadastro do cliente.");

        // O navegador exige uma ação direta do usuário para abrir o WhatsApp.
        const janelaPreparada = enviarOrcamento ? window.open("", "meceasy_whatsapp") : null;
        if (janelaPreparada) exibirMensagemNaAba(janelaPreparada, "Salvando orçamento — MecEasy", "Salvando os itens da OS para preparar o WhatsApp...");
        try {
            setSalvando(true);
            const dados = {
                cliente_id: Number(form.cliente_id),
                veiculo_id: Number(form.veiculo_id),
                solicitado: form.solicitado.trim(),
                km_entrada: form.km_entrada === "" ? null : Number(form.km_entrada),
                ...(!ordemEditando || corrigirInicio ? { data_criacao: form.data_criacao } : {}),
                ...(ordemEditando && corrigirInicio ? { corrigir_data_criacao: true } : {}),
                ...(validandoConclusao ? { data_conclusao: form.data_conclusao } : {}),
                ...(ordemEditando && corrigirConclusao && form.status === "CONCLUIDA" ? { corrigir_data_conclusao: true } : {}),
                nova_observacao: form.nova_observacao.trim() || undefined,
                conclusao: form.conclusao.trim() || null,
                status: ordemEditando ? form.status : "PENDENTE",
                motivo_cancelamento: form.status === "CANCELADA" ? form.motivo_cancelamento.trim() : null,
                pecas: itensPeca.map((i) => ({ id: i.id, manual: !!i.manual, peca_id: i.peca_id ? Number(i.peca_id) : null, descricao_manual: i.manual ? i.descricao_manual : null, quantidade: lerQuantidade(i.quantidade), valor_unitario: Number(i.valor_unitario) })),
                servicos: itensServico.map((i) => ({ id: i.id, manual: !!i.manual, servico_id: i.servico_id ? Number(i.servico_id) : null, descricao_manual: i.manual ? i.descricao_manual : null, valor_servico: Number(i.valor_servico) })),
            };

            let ordemId;
            let ordemSalva;
            if (ordemEditando) {
                const response = await api.put(`/ordens-servico/${ordemEditando.id}`, dados);
                ordemSalva = response.data?.ordem_servico;
                ordemId = ordemSalva?.id || ordemEditando.id;
            } else {
                const response = await api.post("/ordens-servico", dados);
                ordemSalva = response.data?.ordem_servico;
                ordemId = ordemSalva?.id;
            }

            let avisoFotos = "";
            if (fotosPendentes.length && ordemId) {
                try { await enviarFotosDaOrdem(ordemId); }
                catch { avisoFotos = " A OS foi salva, mas uma ou mais fotos não puderam ser enviadas; abra a OS novamente para reenviar."; }
            }

            const eraEdicao = !!ordemEditando;
            const reabrir = (retornarParaVisualizacao && eraEdicao) || enviarOrcamento;
            const abaParaVoltar = enviarOrcamento ? "orcamento" : abaEdicao === "entrada" ? "resumo" : abaEdicao;
            setModalAberto(false);
            limparFormulario();
            setRetornarParaVisualizacao(false);
            setSucesso((eraEdicao ? "Ordem de serviço atualizada com sucesso." : "Ordem de serviço criada com sucesso.") + avisoFotos);
            await carregarDados();
            if (reabrir && ordemSalva) {
                setAbaVisualizacao(abaParaVoltar);
                setOrdemVisualizando(ordemSalva);
                setModalVisualizar(true);
                // Se o envio foi escolhido, a OS já foi salva e a visualização mostrará o resultado.
                if (enviarOrcamento) {
                    await solicitarAprovacaoWhatsApp(ordemSalva, janelaPreparada);
                }
                await carregarFotosVistoria(ordemId);
            } else if (enviarOrcamento) {
                janelaPreparada?.close();
                setErro("A OS foi salva, mas não foi possível abrir os detalhes. Abra a ordem para enviar o orçamento.");
            }
        } catch (error) {
            janelaPreparada?.close();
            setErro(error.response?.data?.mensagem || error.message || "Erro ao salvar ordem de serviço.");
        }
        finally { setSalvando(false); }
    }

    async function deletarOrdem(id) {
        const confirmar = await confirmarExclusao({
            titulo: "Excluir ordem de serviço?",
            mensagem: "A OS pendente será excluída e as peças reservadas retornarão ao estoque.",
        });
        if (!confirmar) return;
        try { await api.delete(`/ordens-servico/${id}`); setSucesso("OS excluída e estoque restaurado."); await carregarDados(); }
        catch (error) { await avisarErroOperacao({ titulo: "Não foi possível excluir os", mensagem: error.response?.data?.mensagem || "Erro ao excluir OS." }); }
    }

    // Só existe orçamento aguardando aprovação quando já há itens montados.
    // OS recém-criada sem orçamento continua apenas no filtro Em andamento.
    function orcamentoAguardandoAprovacao(ordem) {
        return !["CONCLUIDA", "ENCERRADA", "CANCELADA"].includes(ordem.status) &&
            (ordem.status_orcamento || "PENDENTE") === "PENDENTE" &&
            (ordem.pecas_os?.length || 0) + (ordem.servicos_os?.length || 0) > 0;
    }

    const resumoLista = useMemo(() => ({
        TODAS: ordens.length,
        AGUARDANDO: ordens.filter(orcamentoAguardandoAprovacao).length,
        ANDAMENTO: ordens.filter((o) => !["CONCLUIDA", "ENCERRADA", "CANCELADA"].includes(o.status)).length,
        CONCLUIDAS: ordens.filter((o) => o.status === "CONCLUIDA").length,
        FINALIZADAS: ordens.filter((o) => ["ENCERRADA", "CANCELADA"].includes(o.status)).length,
    }), [ordens]);

    const ordensFiltradas = useMemo(() => ordens.filter((ordem) => {
        const cliente = buscarCliente(ordem); const veiculo = buscarVeiculo(ordem); const etapa = obterEtapa(ordem);
        const textoBusca = [ordem.id, cliente?.nome, veiculo?.placa, veiculo?.modelo, ordem.solicitado]
            .filter(Boolean).join(" ").toLocaleLowerCase("pt-BR");
        const correspondeRapido = filtroRapido === "TODAS" ||
            (filtroRapido === "AGUARDANDO" && orcamentoAguardandoAprovacao(ordem)) ||
            (filtroRapido === "ANDAMENTO" && !["CONCLUIDA", "ENCERRADA", "CANCELADA"].includes(ordem.status)) ||
            (filtroRapido === "CONCLUIDAS" && ordem.status === "CONCLUIDA") ||
            (filtroRapido === "FINALIZADAS" && ["ENCERRADA", "CANCELADA"].includes(ordem.status));
        return correspondeRapido && textoBusca.includes(buscaGeral.trim().toLocaleLowerCase("pt-BR")) &&
            (cliente?.nome || "").toLowerCase().includes(filtros.cliente.toLowerCase()) &&
            `${veiculo?.placa || ""} ${veiculo?.modelo || ""}`.toLowerCase().includes(filtros.veiculo.toLowerCase()) &&
            (!filtros.etapa || etapa.chave === filtros.etapa) &&
            (!filtros.status_orcamento || (ordem.status_orcamento || "PENDENTE") === filtros.status_orcamento) &&
            (ordem.solicitado || "").toLowerCase().includes(filtros.solicitado.toLowerCase());
    }), [ordens, clientes, veiculos, filtros, filtroRapido, buscaGeral]);

    // Ordenar pela data de início realmente exibida, sem reordenar implicitamente por status.
    const ordensOrdenadas = useMemo(() => [...ordensFiltradas].sort((a, b) => {
        if (ordenacaoLista === "VALOR_MAIOR") return Number(b.valor_total || 0) - Number(a.valor_total || 0);
        if (ordenacaoLista === "VALOR_MENOR") return Number(a.valor_total || 0) - Number(b.valor_total || 0);
        // A ordenação corresponde à data de início mostrada na primeira coluna.
        const inicioA = Date.parse(a.data_criacao || a.created_at || "") || 0;
        const inicioB = Date.parse(b.data_criacao || b.created_at || "") || 0;
        return ordenacaoLista === "MAIS_ANTIGAS" ? inicioA - inicioB || Number(a.id) - Number(b.id) : inicioB - inicioA || Number(b.id) - Number(a.id);
    }), [ordensFiltradas, ordenacaoLista]);

    function renderLista(lista, mensagemVazia) {
        if (!lista.length) return <div className="os-list-empty"><i className="bi bi-search" /><strong>{mensagemVazia}</strong><p>Tente buscar por outro nome, placa ou limpar os filtros.</p></div>;
        const exibidas = lista.slice(0, limiteVisivel);
        const restantes = lista.length - exibidas.length;
        return <>
            <div className="os-compact-header os-ux-grid" aria-hidden="true">
                <span>OS</span><span>Cliente e veículo</span><span>Solicitação</span>
                <span>Situação do serviço</span><span>Status do orçamento</span>
                <span>Valor</span><span className="os-compact-header-acoes">Ações</span>
            </div>
            <div className="os-compact-list" role="list" aria-label="Lista de ordens de serviço">
                {exibidas.map((ordem) => {
                    const cliente = buscarCliente(ordem);
                    const veiculo = buscarVeiculo(ordem);
                    const etapa = obterEtapa(ordem);
                    const situacao = situacaoDaLista(ordem);
                    const orcamento = situacaoOrcamentoLista(ordem);
                    const editavel = !["ENCERRADA", "CANCELADA"].includes(ordem.status);
                    const temItensOrcamento = (ordem.pecas_os?.length || 0) + (ordem.servicos_os?.length || 0) > 0;
                    const emAndamentoAprovada = ordem.status === "EM_ANDAMENTO" && ordem.status_orcamento === "APROVADO";
                    let textoAcao = "Ver detalhes";
                    let iconeAcao = "bi-eye";
                    let classeAcao = "btn-outline-primary";
                    let executarAcao = () => abrirVisualizar(ordem);
                    if (etapa.chave === "REVISAR_ORCAMENTO") {
                        textoAcao = "Revisar orçamento";
                        iconeAcao = "bi-pencil-square";
                        classeAcao = "btn-warning";
                        executarAcao = () => { setRetornarParaVisualizacao(false); abrirEditar(ordem, "orcamento"); };
                    } else if (etapa.chave === "AGUARDANDO_APROVACAO") {
                        textoAcao = temItensOrcamento ? "Enviar orçamento" : "Montar orçamento";
                        iconeAcao = temItensOrcamento ? "bi-send" : "bi-plus-circle";
                        classeAcao = "btn-primary";
                        executarAcao = temItensOrcamento ? () => solicitarAprovacaoWhatsApp(ordem) : () => { setRetornarParaVisualizacao(false); abrirEditar(ordem, "orcamento"); };
                    } else if (emAndamentoAprovada) {
                        textoAcao = "Continuar serviço";
                        iconeAcao = "bi-play-fill";
                        classeAcao = "btn-primary";
                        executarAcao = () => { setRetornarParaVisualizacao(false); abrirEditar(ordem, "andamento"); };
                    }
                    const menuAberto = menuOsAberto === ordem.id;
                    return <article role="listitem" className="os-compact-item os-ux-grid" key={ordem.id} aria-label={`OS #${ordem.id} de ${cliente?.nome || "cliente não identificado"}`}>
                        <div className="os-compact-oscol">
                            <button type="button" className="os-ux-os-link" onClick={() => abrirVisualizar(ordem)}>OS #{ordem.id}</button>
                            <span className="os-compact-date">{ordem.data_criacao ? formatarDataCurtaOficina(ordem.data_criacao) : "Sem data"}</span>
                        </div>
                        <div className="os-compact-clientecol">
                            <div className="os-compact-info-line"><i className="bi bi-person-fill" aria-hidden="true" /><strong className="os-compact-cliente" title={cliente?.nome || ""}>{cliente?.nome || "Cliente não encontrado"}</strong></div>
                            <div className="os-compact-info-line os-compact-veiculo"><i className="bi bi-car-front-fill" aria-hidden="true" /><span title={veiculo?.modelo || "Veículo"}>{veiculo?.modelo || "Veículo"}</span>{veiculo?.placa && <span className="os-placa-pill">{veiculo.placa}</span>}</div>
                        </div>
                        <div className="os-compact-solicitacaocol">
                            <div className="os-compact-info-line os-compact-solicitacao" title={ordem.solicitado || "Sem solicitação informada"}><i className="bi bi-card-text" aria-hidden="true" /><span>{ordem.solicitado || "Sem solicitação informada"}</span></div>
                        </div>
                        <div className="os-compact-situacao os-ux-servico">
                            <span className={`os-stage-badge ${situacao.classe}`}><i className={`bi ${situacao.icone}`} aria-hidden="true" />{situacao.texto}</span>
                            <span className="os-ux-subtexto" title={detalheHorarioLista(ordem)}><i className="bi bi-clock" aria-hidden="true" />{detalheHorarioLista(ordem)}</span>
                        </div>
                        <div className="os-ux-orcamento">
                            <span className={`os-budget-state ${orcamento.classe}`}><i className={`bi ${orcamento.icone}`} aria-hidden="true" />{orcamento.texto}</span>
                            <span className="os-ux-subtexto">{ordem.status_orcamento === "PENDENTE" ? (temItensOrcamento ? "Pendente de autorização" : "Ainda sem itens") : ordem.status_orcamento === "APROVADO" ? "Autorizado pelo cliente" : ordem.status_orcamento === "REPROVADO" ? "Necessita revisão" : "Status do orçamento"}</span>
                        </div>
                        <div className="os-compact-valor"><strong>{moeda(ordem.valor_total)}</strong></div>
                        <div className="os-compact-controles">
                            <button type="button" className={`btn ${classeAcao} os-compact-action`} disabled={gerandoLinkOrcamento && etapa.chave === "AGUARDANDO_APROVACAO" && temItensOrcamento} onClick={executarAcao}><i className={`bi ${iconeAcao}`} aria-hidden="true" />{textoAcao}</button>
                            <div className="os-compact-more">
                                <button type="button" className="btn btn-outline-secondary os-compact-more-trigger" aria-expanded={menuAberto} aria-haspopup="true" aria-label={`Mais opções da OS #${ordem.id}`} onClick={() => setMenuOsAberto(menuAberto ? null : ordem.id)}><i className="bi bi-three-dots-vertical" aria-hidden="true" /></button>
                                {menuAberto && <div className="os-compact-menu" role="group" aria-label={`Outras ações da OS #${ordem.id}`}>
                                    <button type="button" onClick={() => { setMenuOsAberto(null); abrirVisualizar(ordem); }}><i className="bi bi-eye" aria-hidden="true" /> Ver detalhes</button>
                                    {editavel && <button type="button" onClick={() => { setMenuOsAberto(null); setRetornarParaVisualizacao(false); abrirEditar(ordem, etapa.chave === "AGUARDANDO_APROVACAO" || etapa.chave === "REVISAR_ORCAMENTO" ? "orcamento" : "entrada"); }}><i className="bi bi-pencil-square" aria-hidden="true" /> Editar OS</button>}
                                    {emAndamentoAprovada && <button type="button" onClick={() => { setMenuOsAberto(null); setRetornarParaVisualizacao(false); abrirEditar(ordem, "orcamento"); }}><i className="bi bi-plus-circle" aria-hidden="true" /> Orçamento adicional</button>}
                                    {ordem.status === "CONCLUIDA" && <button type="button" onClick={() => { setMenuOsAberto(null); setRetornarParaVisualizacao(false); abrirEditar(ordem, "conclusao"); }}><i className="bi bi-truck" aria-hidden="true" /> Registrar entrega</button>}
                                    {ordem.status === "CONCLUIDA" && <button type="button" onClick={() => { setMenuOsAberto(null); avisarConclusao(ordem); }}><i className="bi bi-whatsapp" aria-hidden="true" /> Avisar cliente</button>}
                                    {podeExcluir && ["PENDENTE", "ABERTA"].includes(ordem.status) && <button type="button" className="os-compact-delete" onClick={() => { setMenuOsAberto(null); deletarOrdem(ordem.id); }}><i className="bi bi-trash" aria-hidden="true" /> Excluir OS</button>}
                                </div>}
                            </div>
                        </div>
                    </article>;
                })}
            </div>
            {restantes > 0 && <div className="os-compact-pagination"><span>Mostrando {exibidas.length} de {lista.length} ordens</span><button type="button" className="btn btn-outline-primary" onClick={() => setLimiteVisivel((limite) => limite + 12)}>Mostrar mais {Math.min(restantes, 12)} ordens <i className="bi bi-chevron-down ms-1" aria-hidden="true" /></button></div>}
        </>;
    }

    return (
        <div>
            <div className="page-title d-flex justify-content-between align-items-center">
                <div><h1>Ordens de Serviço</h1><p>Acompanhe claramente orçamento, execução, conclusão e histórico de cada atendimento.</p></div>
                <div className="meceasy-cabecalho-acoes"><NotificacoesOrcamento /><button className="btn btn-primary" onClick={abrirNova}><i className="bi bi-plus-lg me-2"></i>Nova ordem</button></div>
            </div>
            {erro && !modalAberto && !modalVisualizar && <div className="alert alert-danger" role="alert">{erro}</div>}
            {linkWhatsAppManual && !modalVisualizar && <div className="alert alert-info" role="status"><button type="button" onClick={() => window.open(linkWhatsAppManual, "meceasy_whatsapp")} className="btn btn-sm btn-success"><i className="bi bi-whatsapp me-1"></i>Abrir WhatsApp</button></div>}
            {sucesso && <div className="alert alert-success">{sucesso}</div>}

            <div className="os-list-overview" role="group" aria-label="Filtrar por situação da ordem">
                {[
                    { id: "TODAS", titulo: "Todas", icone: "bi-list-ul", descricao: "Total de ordens de serviço" },
                    { id: "ANDAMENTO", titulo: "Em andamento", icone: "bi-tools", descricao: "Todas as OS abertas" },
                    { id: "AGUARDANDO", titulo: "Aguardando aprovação", icone: "bi-hourglass-split", descricao: "Orçamentos pendentes" },
                    { id: "CONCLUIDAS", titulo: "Concluídas", icone: "bi-check-circle", descricao: "Serviços finalizados" },
                    { id: "FINALIZADAS", titulo: "Entregues / canceladas", icone: "bi-archive", descricao: "Atendimentos encerrados" },
                ].map((f) => <button type="button" key={f.id} className={`os-list-counter ${filtroRapido === f.id ? "ativo" : ""}`} aria-pressed={filtroRapido === f.id} onClick={() => { setFiltroRapido(f.id); setFiltros((atual) => ({ ...atual, etapa: "" })); }}>
                    <span className="os-list-counter-title"><i className={`bi ${f.icone}`} aria-hidden="true" /><span>{f.titulo}</span></span>
                    <strong>{resumoLista[f.id]}</strong>
                    <small>{f.descricao}</small>
                </button>)}
            </div>

            <div className="metric-card os-list-panel">
                <div className="os-list-search-row">
                    <label className="os-list-search">
                        <i className="bi bi-search" />
                        <input type="search" className="form-control" value={buscaGeral} onChange={(e) => setBuscaGeral(e.target.value)} placeholder="Buscar OS, cliente, placa ou solicitação..." aria-label="Buscar ordens de serviço" />
                    </label>
                    <details className="os-list-advanced">
                        <summary><i className="bi bi-sliders me-1" />Filtros detalhados</summary>
                        <div className="row g-3 mt-1">
                            <div className="col-md-3"><label className="form-label">Cliente</label><input className="form-control" value={filtros.cliente} onChange={(e) => setFiltros({ ...filtros, cliente: e.target.value })} /></div>
                            <div className="col-md-3"><label className="form-label">Veículo</label><input className="form-control" value={filtros.veiculo} onChange={(e) => setFiltros({ ...filtros, veiculo: e.target.value })} /></div>
                            <div className="col-md-2"><label className="form-label">Situação</label><select className="form-select" value={filtros.etapa} onChange={(e) => setFiltros({ ...filtros, etapa: e.target.value })}><option value="">Todas</option><option value="AGUARDANDO_APROVACAO">Aguardando aprovação</option><option value="EM_ANDAMENTO">Em andamento</option><option value="CONCLUIDA">Concluída</option><option value="ENCERRADA">Encerrada</option><option value="CANCELADA">Cancelada</option></select></div>
                            <div className="col-md-2"><label className="form-label">Orçamento</label><select className="form-select" value={filtros.status_orcamento} onChange={(e) => setFiltros({ ...filtros, status_orcamento: e.target.value })}><option value="">Todos</option><option value="PENDENTE">Aguardando</option><option value="APROVADO">Aprovado</option><option value="REPROVADO">Reprovado</option></select></div>
                            <div className="col-md-2"><label className="form-label">Solicitação</label><input className="form-control" value={filtros.solicitado} onChange={(e) => setFiltros({ ...filtros, solicitado: e.target.value })} /></div>
                        </div>
                        <div className="os-list-filters-actions">
                            <button className="btn btn-outline-secondary btn-sm" type="button" onClick={() => { setFiltros({ cliente: "", veiculo: "", etapa: "", status_orcamento: "", solicitado: "" }); setFiltroRapido("ANDAMENTO"); setBuscaGeral(""); }}>Limpar filtros</button>
                            <button type="button" className="btn btn-outline-primary btn-sm" onClick={carregarDados} disabled={carregando}><i className="bi bi-arrow-clockwise me-1" />{carregando ? "Atualizando..." : "Atualizar"}</button>
                        </div>
                    </details>
                    <label className="os-list-sort">
                        <span><i className="bi bi-arrow-down-up" aria-hidden="true" /> Ordenar por:</span>
                        <select className="form-select" value={ordenacaoLista} onChange={(e) => setOrdenacaoLista(e.target.value)} aria-label="Ordenação da lista de ordens de serviço">
                            <option value="MAIS_RECENTES">Mais recentes</option><option value="MAIS_ANTIGAS">Mais antigas</option>
                            <option value="VALOR_MAIOR">Maior valor</option><option value="VALOR_MENOR">Menor valor</option>
                        </select>
                    </label>
                </div>
            </div>

            <div className="metric-card os-list-panel os-ux-results">
                <div className="os-list-meta">
                    <div className="os-list-meta-count">{ordensFiltradas.length} {ordensFiltradas.length === 1 ? "ordem de serviço" : "ordens de serviço"}</div>
                </div>

                {carregando ? <p className="text-muted mt-4">Carregando ordens...</p> : renderLista(ordensOrdenadas, "Nenhuma OS encontrada com estes filtros.")}
            </div>

            {modalVisualizar && ordemVisualizando && <DetalhesOrdemServico
                key={`${ordemVisualizando.id}-${abaVisualizacao}`}
                abaInicial={abaVisualizacao}
                ordem={ordemVisualizando}
                cliente={buscarCliente(ordemVisualizando)}
                veiculo={buscarVeiculo(ordemVisualizando)}
                fotos={fotosVistoria}
                carregandoFotos={carregandoFotos}
                montarUrlFoto={montarUrlFoto}
                moeda={moeda}
                erro={erro}
                sucesso={sucesso}
                compartilhandoPdf={compartilhandoPdf}
                linkWhatsAppManual={linkWhatsAppManual}
                aprovandoManual={aprovandoManual}
                gerandoLinkOrcamento={gerandoLinkOrcamento}
                onFechar={() => { setModalVisualizar(false); setOrdemVisualizando(null); setErro(""); }}
                onEditar={(aba = "entrada") => { setRetornarParaVisualizacao(true); setModalVisualizar(false); abrirEditar(ordemVisualizando, aba); }}
                onPdf={() => visualizarPdf(ordemVisualizando.id)}
                onEnviarPdf={() => enviarPdfWhatsApp(ordemVisualizando)}
                onSolicitarAprovacao={() => solicitarAprovacaoWhatsApp(ordemVisualizando)}
                onAprovarManual={registrarAprovacaoManual}
            />}

            {modalAberto && (
                <div className="modal-overlay"><div className="modal-box modal-box-xl">
                    <div className="modal-header-custom"><div><h5>{ordemEditando ? `Editar OS #${ordemEditando.id}` : "Nova ordem de serviço"}</h5><p>{({ entrada: "Registre o cliente, o veículo e a vistoria de chegada.", orcamento: "Adicione peças e mão de obra; salve e envie ao cliente em um só passo.", andamento: "Registre diagnósticos e observações apenas para a oficina.", conclusao: "Prepare a conclusão e atualize a situação do serviço." })[abaEdicao]}</p></div><button className="modal-close" onClick={fecharModal}><i className="bi bi-x-lg"></i></button></div>
                    {erro && <div className="alert alert-danger">{erro}</div>}
                    <form onSubmit={handleSubmit}>
                        <nav className="os-edit-tabs" aria-label="Etapas do cadastro da ordem">
                            {[
                                { id: "entrada", titulo: "1. Entrada", icon: "bi-car-front" },
                                { id: "orcamento", titulo: "2. Orçamento", icon: "bi-receipt" },
                                { id: "andamento", titulo: "3. Em andamento", icon: "bi-tools" },
                                { id: "conclusao", titulo: "4. Conclusão", icon: "bi-check-circle" },
                            ].map((item) => <button type="button" key={item.id} className={abaEdicao === item.id ? "os-edit-tab ativo" : "os-edit-tab"} onClick={() => setAbaEdicao(item.id)}><i className={`bi ${item.icon}`} /> {item.titulo}</button>)}
                        </nav>
                        <div className="row g-3 modal-form-area os-edit-form-area">
                            {abaEdicao === "entrada" && <>
                            <div className="col-12"><div className="os-subsection-title"><div><h6>Cliente e veículo</h6><p>Cadastre sem sair da OS quando o cliente ou veículo ainda não existir.</p></div></div></div>
                            <div className="col-md-6">
                                <label className="form-label">Cliente *</label>
                                <div className="input-action-row"><select name="cliente_id" className="form-select" value={form.cliente_id} onChange={handleChange}><option value="">Selecione um cliente</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome} - {c.cpf_cnpj}</option>)}</select><button type="button" className="btn btn-outline-primary" onClick={() => setMostrarNovoCliente(!mostrarNovoCliente)}><i className="bi bi-person-plus"></i>Novo</button></div>
                            </div>
                            <div className="col-md-6">
                                <label className="form-label">Veículo *</label>
                                <div className="input-action-row"><select name="veiculo_id" className="form-select" value={form.veiculo_id} onChange={handleChange} disabled={!form.cliente_id}><option value="">{form.cliente_id ? "Selecione um veículo" : "Selecione o cliente primeiro"}</option>{veiculosDoClienteSelecionado().map((v) => <option key={v.id} value={v.id}>{v.placa} - {v.modelo}</option>)}</select><button type="button" className="btn btn-outline-primary" disabled={!form.cliente_id} onClick={() => setMostrarNovoVeiculo(!mostrarNovoVeiculo)}><i className="bi bi-car-front"></i>Novo</button></div>
                            </div>

                            {mostrarNovoCliente && <div className="col-12"><div className="quick-create-panel"><div className="quick-create-header"><strong>Cadastrar cliente sem sair da OS</strong><span>Ao salvar, o cliente já fica selecionado.</span></div><div className="row g-2"><div className="col-md-3"><input className="form-control" placeholder="Nome" value={novoCliente.nome} onChange={(e) => setNovoCliente({ ...novoCliente, nome: e.target.value })} /></div><div className="col-md-3"><input className="form-control" placeholder="CPF/CNPJ" value={novoCliente.cpf_cnpj} onChange={(e) => setNovoCliente({ ...novoCliente, cpf_cnpj: mascaraCpfCnpj(e.target.value) })} /></div><div className="col-md-3"><input className="form-control" placeholder="Telefone" value={novoCliente.telefone} onChange={(e) => setNovoCliente({ ...novoCliente, telefone: mascaraTelefone(e.target.value) })} /></div><div className="col-md-3"><input type="email" className="form-control" placeholder="E-mail (opcional)" disabled={novoCliente.sem_email} value={novoCliente.email} onChange={(e) => setNovoCliente({ ...novoCliente, email: e.target.value })} /></div><div className="col-md-8"><input type="text" className="form-control" placeholder="Endereço (opcional)" maxLength={255} value={novoCliente.endereco} onChange={(e) => setNovoCliente({ ...novoCliente, endereco: e.target.value })}/></div><div className="col-md-4 d-flex align-items-center"><label className="d-flex gap-2 align-items-center"><input type="checkbox" checked={novoCliente.sem_email} onChange={e => setNovoCliente({ ...novoCliente, sem_email: e.target.checked, email: e.target.checked ? '' : novoCliente.email })}/>Cliente sem e-mail</label></div><div className="col-12 text-end"><button type="button" className="btn btn-primary btn-sm" onClick={cadastrarClienteRapido} disabled={salvandoRapido}>Salvar novo cliente</button></div></div></div></div>}
                            {mostrarNovoVeiculo && form.cliente_id && <div className="col-12"><div className="quick-create-panel"><div className="quick-create-header"><strong>Cadastrar veículo para o cliente selecionado</strong><span>O vínculo é criado automaticamente.</span></div><div className="row g-2"><div className="col-md-3"><input className="form-control" placeholder="Placa" value={novoVeiculo.placa} onChange={(e) => setNovoVeiculo({ ...novoVeiculo, placa: mascaraPlaca(e.target.value) })} /></div><div className="col-md-3"><input className="form-control" placeholder="Marca" value={novoVeiculo.marca} onChange={(e) => setNovoVeiculo({ ...novoVeiculo, marca: e.target.value })} /></div><div className="col-md-3"><input className="form-control" placeholder="Modelo" value={novoVeiculo.modelo} onChange={(e) => setNovoVeiculo({ ...novoVeiculo, modelo: e.target.value })} /></div><div className="col-md-3"><select className="form-select" aria-label="Combustível" value={novoVeiculo.combustivel} onChange={(e) => setNovoVeiculo({ ...novoVeiculo, combustivel: e.target.value })}><option value="">Combustível</option>{COMBUSTIVEIS.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></div><div className="col-12"><input className="form-control" placeholder="Observações do veículo" value={novoVeiculo.observacoes} onChange={(e) => setNovoVeiculo({ ...novoVeiculo, observacoes: e.target.value })} /></div><div className="col-12 text-end"><button type="button" className="btn btn-primary btn-sm" onClick={cadastrarVeiculoRapido} disabled={salvandoRapido}>Salvar novo veículo</button></div></div></div></div>}

                            <div className="col-12"><div className="os-subsection-title"><div><h6>Chegada do veículo</h6><p>Registre o motivo que o cliente informou e, se desejar, as fotos da vistoria.</p></div></div></div>
                            <div className="col-md-6">
                                <label className="form-label" htmlFor="os-data-inicio">Data e hora de início *</label>
                                <input id="os-data-inicio" name="data_criacao" type="datetime-local" className="form-control" value={form.data_criacao} onChange={handleChange} disabled={!!ordemEditando && !corrigirInicio} required />
                                {ordemEditando ? <div className="form-text">Horário registrado e preservado ao salvar.
                                    {!corrigirInicio ? <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={() => setCorrigirInicio(true)}>Corrigir horário de início</button> : <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={() => { setCorrigirInicio(false); setForm((atual) => ({ ...atual, data_criacao: formatarCampoDataHora(ordemEditando.data_criacao || ordemEditando.created_at) })); }}>Cancelar correção</button>}
                                </div> : <div className="form-text">Horário da oficina (Brasília). Pode ser anterior, mas não futuro.</div>}
                            </div>
            <div className="col-md-6">
                <label className="form-label" htmlFor="os-km-entrada">Quilometragem na entrada (km)</label>
                <input id="os-km-entrada" name="km_entrada" type="number" min="0" max="9999999" step="1" inputMode="numeric" className="form-control" placeholder="Ex.: 85420" value={form.km_entrada} onChange={handleChange} />
                <div className="form-text">Registrada nesta OS. {veiculos.find(v => Number(v.id) === Number(form.veiculo_id))?.ultima_km_entrada != null ? `Última OS registrada: ${Number(veiculos.find(v => Number(v.id) === Number(form.veiculo_id)).ultima_km_entrada).toLocaleString("pt-BR")} km.` : "Nenhuma quilometragem anterior cadastrada."}</div>
            </div>
            <div className="col-12"><label className="form-label">Solicitação do cliente *</label><textarea name="solicitado" className="form-control" rows="3" value={form.solicitado} onChange={handleChange} placeholder="O que o cliente relatou sobre o veículo?" /></div>

                            <div className="col-12"><hr /><div className="os-subsection-title"><div><h6>Vistoria de chegada</h6><p>Etapa opcional: tire fotos assim que o veículo chegar, antes de iniciar o serviço. As imagens ajudam a documentar riscos e avarias que já existiam.</p></div></div></div>
                            <div className="col-12"><div className="alert alert-info mb-3"><i className="bi bi-shield-check me-2"></i><strong>Registro permanente:</strong> depois que uma foto da vistoria é salva, ela não pode ser excluída ou substituída. Novas fotos podem ser adicionadas para complementar o registro.</div></div>
                            {(!ordemEditando || (["PENDENTE", "ABERTA"].includes(ordemEditando.status) && ordemEditando.status_orcamento === "PENDENTE")) ? <div className="col-12"><label className="form-label">Adicionar imagens</label><input key={fotoInputKey} type="file" accept="image/jpeg,image/png,image/webp" multiple className="form-control" onChange={handleSelecionarFotos} />{fotosPendentes.length > 0 && <div className="small text-muted mt-2">{fotosPendentes.length} nova(s) foto(s) pronta(s) ({(fotosPendentes.reduce((total, item) => total + item.file.size, 0) / 1024 / 1024).toFixed(1)} MB). O original será preservado e a visualização será otimizada na VPS.</div>}<PreviewFotosPendentes fotos={fotosPendentes} onRemover={removerFotoPendente} /></div> : <div className="col-12"><div className="alert alert-secondary">A vistoria de chegada é somente para consulta após a aprovação do orçamento ou o início do serviço.</div></div>}
                            {ordemEditando && <div className="col-12">{carregandoFotos ? <p>Carregando fotos...</p> : fotosVistoria.length === 0 ? <p className="text-muted small">Nenhuma foto cadastrada.</p> : <div className="os-vistoria-preview-grid">{fotosVistoria.map((foto) => <div className="os-vistoria-preview-card" key={foto.id}><a href={montarUrlFoto(foto.caminho_arquivo)} target="_blank" rel="noreferrer"><img src={montarUrlFoto(foto.caminho_arquivo)} alt="Vistoria" /></a></div>)}</div>}</div>}

                            </>}
                            {abaEdicao === "orcamento" && ordemEditando && ["APROVADO", "REPROVADO"].includes(ordemEditando.status_orcamento) && ["EM_ANDAMENTO", "PENDENTE", "ABERTA"].includes(ordemEditando.status) && <div className="col-12"><div className="os-budget-revision-notice" role="note"><i className="bi bi-info-circle" aria-hidden="true" /><div><strong>Orçamento anterior {ordemEditando.status_orcamento === "APROVADO" ? "aprovado" : "recusado"}</strong><p>Você pode acrescentar peças e serviços ou ajustar quantidades e valores. Se alterar os itens e salvar, <b>o orçamento completo precisará de uma nova aprovação</b>. A resposta anterior continuará no histórico.</p></div></div></div>}
                            {abaEdicao === "orcamento" && ordemEditando?.status === "CONCLUIDA" && <div className="col-12"><div className="alert alert-secondary">O orçamento desta OS já foi concluído e permanece disponível apenas para consulta. Para corrigir datas ou a conclusão, utilize a etapa Conclusão.</div></div>}
                            {abaEdicao === "orcamento" && ordemEditando?.status !== "CONCLUIDA" && <EditorOrcamento
                                pecas={pecas} servicos={servicos} itensPeca={itensPeca} itensServico={itensServico}
                                itemPecaForm={itemPecaForm} itemServicoForm={itemServicoForm}
                                setItemPecaForm={setItemPecaForm} setItemServicoForm={setItemServicoForm}
                                setItensPeca={setItensPeca} setItensServico={setItensServico}
                                adicionarPeca={adicionarPeca} adicionarServico={adicionarServico}
                                selecionarServico={selecionarServico} atualizarCatalogos={atualizarCatalogos}
                                moeda={moeda} ordemEditando={ordemEditando}
                            />}
                            {abaEdicao === "andamento" && <>
                            <div className="col-12"><div className="os-subsection-title"><div><h6>Diagnósticos e observações internas</h6><p>Esta é a área de trabalho da oficina. O cliente não vê estes registros.</p></div></div></div>
                            {ordemEditando && <div className="col-12"><label className="form-label">Diagnósticos / observações já registrados</label><pre className="os-notes-history form-control-like">{ordemEditando.observacoes || "Ainda não há registros de diagnóstico ou observações."}</pre></div>}
                            <div className="col-12"><label className="form-label">{ordemEditando ? "Novo diagnóstico / observação" : "Diagnóstico / observações iniciais"}</label><textarea name="nova_observacao" className="form-control" rows="3" value={form.nova_observacao} onChange={handleChange} placeholder="Registre o diagnóstico encontrado, testes realizados, andamento do serviço ou observações importantes para os demais mecânicos" /><div className="form-text">Ao salvar uma OS existente, esta anotação é acrescentada ao histórico com data e responsável; os registros anteriores não são apagados.</div></div>


                            {ordemEditando && <div className="col-12"><p className="text-muted small mb-0">O histórico completo de alterações fica disponível na aba <strong>Histórico</strong> da visualização da OS.</p></div>}
                            </>}
                            {abaEdicao === "conclusao" && <>
                            <div className="col-12"><hr /><div className="os-subsection-title"><div><h6>Fluxo da OS e orçamento</h6><p>Prepare a conclusão enquanto trabalha. Quando terminar, marque o serviço como concluído; depois registre a entrega.</p></div></div></div>
                            <div className="col-12">
                                <div className="os-flow-panel">
                                    <div className="os-flow-current"><span>Etapa atual</span><strong className={`os-stage-badge ${obterEtapa({ ...(ordemEditando || {}), status: form.status, status_orcamento: ordemEditando?.status_orcamento || "PENDENTE" }).classe}`}>{obterEtapa({ ...(ordemEditando || {}), status: form.status, status_orcamento: ordemEditando?.status_orcamento || "PENDENTE" }).titulo}</strong></div>
                                    <div className="os-flow-current"><span>Orçamento</span><strong><span className={classeOrcamento({ ...(ordemEditando || {}), status: form.status, status_orcamento: ordemEditando?.status_orcamento || "PENDENTE" })}>{traduzirOrcamento({ ...(ordemEditando || {}), status: form.status, status_orcamento: ordemEditando?.status_orcamento || "PENDENTE" })}</span></strong></div>
                                    <div className="os-flow-current"><span>Valor atual</span><strong>{moeda(valorTotalForm)}</strong></div>
                                    {ordemEditando && <div className="os-flow-actions">
                                        
                                        {ordemEditando.status === "EM_ANDAMENTO" && form.status !== "CANCELADA" && ordemEditando.status_orcamento === "APROVADO" && !orcamentoAlterado && <button type="button" className={`btn btn-sm ${form.status === "CONCLUIDA" ? "btn-success" : "btn-outline-success"}`} onClick={() => definirStatus("CONCLUIDA")}><i className="bi bi-check-circle"></i>Marcar como concluída</button>}
                                        {ordemEditando.status === "CONCLUIDA" && <button type="button" className={`btn btn-sm ${form.status === "ENCERRADA" ? "btn-success" : "btn-outline-success"}`} onClick={() => definirStatus("ENCERRADA")}><i className="bi bi-archive"></i>Encerrar / entregar veículo</button>}
                                        {!["CONCLUIDA", "ENCERRADA", "CANCELADA"].includes(ordemEditando.status) && <details className="os-flow-more"><summary>Outras ações</summary><button type="button" className={`btn btn-sm mt-2 ${form.status === "CANCELADA" ? "btn-danger" : "btn-outline-danger"}`} onClick={() => definirStatus("CANCELADA")}><i className="bi bi-x-circle me-1" />Cancelar ordem</button></details>}
                                        {form.status !== ordemEditando.status && <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setForm((atual) => ({ ...atual, status: ordemEditando.status, motivo_cancelamento: ordemEditando.motivo_cancelamento || "" }))}>Desfazer mudança</button>}
                                    </div>}
                                    {ordemEditando && form.status !== ordemEditando.status && <div className="os-flow-help"><i className="bi bi-info-circle"></i>Nova situação selecionada: <strong>{obterEtapa({ ...ordemEditando, status: form.status }).titulo}</strong>. Clique em <strong>Salvar alterações</strong> para confirmar.</div>}
                                    {!ordemEditando && <div className="os-flow-help"><i className="bi bi-info-circle"></i>A nova OS começa aguardando aprovação. Na etapa Orçamento você pode salvar e abrir o WhatsApp em um só clique.</div>}
                                    {ordemEditando && ["PENDENTE", "ABERTA"].includes(ordemEditando.status) && ordemEditando.status_orcamento === "PENDENTE" && <div className="os-flow-help"><i className="bi bi-hourglass-split"></i>Aprovação pendente: na etapa Orçamento clique em "Salvar e enviar pelo WhatsApp" ou use a aprovação manual na visualização.</div>}
                                </div>
                            </div>
                            {form.status === "CONCLUIDA" && <div className="col-md-6">
                                <label htmlFor="os-data-conclusao" className="form-label">Data e hora real da conclusão *</label>
                                <input id="os-data-conclusao" name="data_conclusao" type="datetime-local" className="form-control" value={form.data_conclusao} onChange={handleChange} disabled={ordemEditando?.status === "CONCLUIDA" && !corrigirConclusao} required />
                                {ordemEditando?.status === "CONCLUIDA" ? <div className="form-text">Conclusão já registrada. Ao editar ou entregar, o horário não será alterado.
                                    {!corrigirConclusao ? <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={() => setCorrigirConclusao(true)}>Corrigir horário da conclusão</button> : <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={() => { setCorrigirConclusao(false); setForm((atual) => ({ ...atual, data_conclusao: formatarCampoDataHora(ordemEditando.data_conclusao) })); }}>Cancelar correção</button>}
                                </div> : <div className="form-text">Informe quando o serviço realmente terminou, mesmo que tenha sido outro dia.</div>}
                            </div>}
                            {ordemEditando?.status === "CONCLUIDA" && form.status === "ENCERRADA" && <div className="col-12"><p className="form-text">Conclusão registrada em {formatarDataHoraOficina(ordemEditando.data_conclusao)}.</p></div>}
                            {form.status === "CANCELADA" && <div className="col-12"><label className="form-label">Motivo do cancelamento *</label><textarea name="motivo_cancelamento" className="form-control" rows="2" value={form.motivo_cancelamento} onChange={handleChange} placeholder="Informe por que esta OS está sendo cancelada" /></div>}
                            <div className="col-12"><label className="form-label">Conclusão do serviço (rascunho permitido)</label><textarea name="conclusao" className="form-control" rows="4" value={form.conclusao} onChange={handleChange} placeholder="Descreva o que foi realizado, o resultado e as orientações ao cliente." /><div className="form-text">Você pode escrever e salvar agora. O cliente só terá acesso ao texto após a OS ser marcada como concluída.</div></div>


                            </>}
                        </div>
                        <div className="modal-actions os-edit-footer">
                            <button type="button" className="btn btn-outline-secondary" onClick={fecharModal}>Cancelar</button>
                            {abaEdicao !== "conclusao" && <button type="button" className="btn btn-outline-primary" onClick={() => setAbaEdicao(({ entrada: "orcamento", orcamento: "andamento", andamento: "conclusao" })[abaEdicao])}>Próxima etapa <i className="bi bi-arrow-right" /></button>}
                            <button type="submit" className="btn btn-outline-primary" disabled={salvando}>{salvando ? "Salvando..." : ordemEditando ? "Somente salvar" : "Criar sem enviar"}</button>
                            {abaEdicao === "orcamento" && podeEnviarOrcamento && <button type="submit" name="acao" value="enviar_orcamento" className="btn btn-success os-edit-send" disabled={salvando || gerandoLinkOrcamento}><i className="bi bi-whatsapp me-2" />{salvando ? "Salvando..." : "Salvar e enviar pelo WhatsApp"}</button>}
                        </div>
                    </form>
                </div></div>
            )}
        </div>
    );
}

export default OrdensServico;
