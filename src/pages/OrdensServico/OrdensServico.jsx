import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../services/api";
import { normalizarTelefoneWhatsApp, montarLinkWhatsApp } from "../../services/whatsapp";
import { useAtualizacaoTempoReal } from "../../services/adminRealtime";
import { useAuth } from "../../context/AuthContext";
import { confirmarExclusao } from "../../services/confirmacao";

const FORM_INICIAL = {
    cliente_id: "",
    veiculo_id: "",
    solicitado: "",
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
    const [ordemEditando, setOrdemEditando] = useState(null);
    const [ordemVisualizando, setOrdemVisualizando] = useState(null);
    const [form, setForm] = useState(FORM_INICIAL);

    const [itensPeca, setItensPeca] = useState([]);
    const [itensServico, setItensServico] = useState([]);
    const [itemPecaForm, setItemPecaForm] = useState(PECA_INICIAL);
    const [itemServicoForm, setItemServicoForm] = useState(SERVICO_INICIAL);

    const [mostrarNovoCliente, setMostrarNovoCliente] = useState(false);
    const [novoCliente, setNovoCliente] = useState({ nome: "", cpf_cnpj: "", email: "", telefone: "" });
    const [mostrarNovoVeiculo, setMostrarNovoVeiculo] = useState(false);
    const [novoVeiculo, setNovoVeiculo] = useState({ placa: "", modelo: "", observacoes: "" });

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
        setForm(FORM_INICIAL);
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
        setNovoCliente({ nome: "", cpf_cnpj: "", email: "", telefone: "" });
        setNovoVeiculo({ placa: "", modelo: "", observacoes: "" });
    }

    function abrirNova() {
        limparFormulario();
        setErro(""); setSucesso(""); setModalAberto(true);
    }

    async function abrirEditar(ordem) {
        setOrdemEditando(ordem);
        setErro(""); setSucesso("");
        setForm({
            cliente_id: String(ordem.cliente_id || ""),
            veiculo_id: String(ordem.veiculo_id || ""),
            solicitado: ordem.solicitado || "",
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
        setFotoInputKey(Date.now());
        setModalAberto(true);
        await carregarFotosVistoria(ordem.id);
    }

    async function abrirVisualizar(ordem) {
        setOrdemVisualizando(ordem);
        setModalVisualizar(true);
        setErro("");
        setLinkWhatsAppManual("");
        await carregarFotosVistoria(ordem.id);
    }

    function fecharModal() {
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

    function traduzirOrcamento(status) {
        return ({ PENDENTE: "Aguardando cliente", APROVADO: "Aprovado", REPROVADO: "Reprovado" })[status] || "Aguardando cliente";
    }

    function classeOrcamento(status) {
        return status === "APROVADO" ? "badge bg-success text-white" : status === "REPROVADO" ? "badge bg-danger text-white" : "badge bg-warning text-dark";
    }

    function obterEtapa(ordem) {
        if (ordem.status === "CANCELADA") return { chave: "CANCELADA", titulo: "Cancelada", classe: "os-stage-cancelada", grupo: "FINALIZADA" };
        if (ordem.status === "ENCERRADA") return { chave: "ENCERRADA", titulo: "Encerrada / entregue", classe: "os-stage-encerrada", grupo: "FINALIZADA" };
        if (ordem.status === "CONCLUIDA") return { chave: "CONCLUIDA", titulo: "Serviço concluído", classe: "os-stage-concluida", grupo: "CONCLUIDA" };
        if (ordem.status === "EM_ANDAMENTO") return { chave: "EM_ANDAMENTO", titulo: "Em andamento", classe: "os-stage-andamento", grupo: "ATIVA" };
        if ((ordem.status_orcamento || "PENDENTE") === "REPROVADO") return { chave: "CANCELADA", titulo: "Orçamento reprovado", classe: "os-stage-cancelada", grupo: "FINALIZADA" };
        return { chave: "AGUARDANDO_APROVACAO", titulo: "Aguardando aprovação do orçamento", classe: "os-stage-pendente", grupo: "ATIVA" };
    }

    function adicionarPeca() {
        const quantidade = Number(itemPecaForm.quantidade);
        const valor = Number(itemPecaForm.valor_unitario);
        if (!Number.isInteger(quantidade) || quantidade <= 0) return setErro("Informe uma quantidade inteira maior que zero.");
        if (!Number.isFinite(valor) || valor < 0) return setErro("Informe um valor unitário válido.");

        if (itemPecaForm.tipo === "MANUAL") {
            const descricao = itemPecaForm.descricao_manual.trim();
            if (!descricao) return setErro("Descreva a peça comprada/adicionada manualmente.");
            if (itensPeca.some((i) => i.manual && (i.descricao_manual || "").toLowerCase() === descricao.toLowerCase())) return setErro("Esta peça manual já foi adicionada à OS.");
            setItensPeca((atual) => [...atual, { manual: true, peca_id: null, descricao_manual: descricao, quantidade, valor_unitario: valor }]);
        } else {
            const pecaId = Number(itemPecaForm.peca_id);
            const peca = pecas.find((p) => Number(p.id) === pecaId);
            if (!peca) return setErro("Selecione uma peça do estoque.");
            if (itensPeca.some((i) => !i.manual && Number(i.peca_id) === pecaId)) return setErro("Esta peça já foi adicionada à OS.");
            setItensPeca((atual) => [...atual, { manual: false, peca_id: pecaId, descricao_manual: "", quantidade, valor_unitario: valor, peca }]);
        }
        setItemPecaForm(PECA_INICIAL);
        setErro("");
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
            if (!novoCliente.nome.trim() || !novoCliente.cpf_cnpj.trim() || !novoCliente.email.trim() || !novoCliente.telefone.trim()) return setErro("Preencha todos os dados do novo cliente.");
            const response = await api.post("/clientes", novoCliente);
            const cliente = response.data?.cliente;
            if (!cliente?.id) throw new Error("Cliente criado, mas a API não retornou o cadastro.");
            setClientes((atual) => [...atual, cliente]);
            setForm((atual) => ({ ...atual, cliente_id: String(cliente.id), veiculo_id: "" }));
            setMostrarNovoCliente(false);
            setNovoCliente({ nome: "", cpf_cnpj: "", email: "", telefone: "" });
            setSucesso("Cliente cadastrado dentro da OS. Agora cadastre ou selecione o veículo.");
        } catch (error) { setErro(error.response?.data?.mensagem || error.message || "Erro ao cadastrar cliente."); }
        finally { setSalvandoRapido(false); }
    }

    async function cadastrarVeiculoRapido() {
        try {
            setSalvandoRapido(true); setErro("");
            if (!form.cliente_id) return setErro("Selecione ou cadastre o cliente antes do veículo.");
            if (!novoVeiculo.placa.trim() || !novoVeiculo.modelo.trim()) return setErro("Placa e modelo são obrigatórios.");
            const response = await api.post("/veiculos", { placa: novoVeiculo.placa.trim().toUpperCase(), modelo: novoVeiculo.modelo.trim(), observacoes: novoVeiculo.observacoes.trim() || null });
            const veiculo = response.data?.veiculo;
            if (!veiculo?.id) throw new Error("Veículo criado, mas a API não retornou o cadastro.");
            const vinculoResponse = await api.post("/veiculo-cliente", { cliente_id: Number(form.cliente_id), veiculo_id: Number(veiculo.id), data_inicio: new Date().toISOString().split("T")[0], data_fim: null });
            setVeiculos((atual) => [...atual, veiculo]);
            setVinculos((atual) => [...atual, { ...(vinculoResponse.data?.vinculo || {}), cliente_id: Number(form.cliente_id), veiculo_id: Number(veiculo.id), veiculo }]);
            setForm((atual) => ({ ...atual, veiculo_id: String(veiculo.id) }));
            setMostrarNovoVeiculo(false);
            setNovoVeiculo({ placa: "", modelo: "", observacoes: "" });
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
        // Abre a aba no clique do usuário (antes do await) para evitar bloqueio de popup.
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
        const aba = window.open("about:blank", "_blank");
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
                aba.opener = null;
                aba.location.replace(whatsapp);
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

    function avisarConclusao(ordem) {
        const cliente = buscarCliente(ordem);
        const veiculo = buscarVeiculo(ordem);
        const telefone = normalizarTelefoneWhatsApp(cliente?.telefone);
        if (!telefone) return setErro("O telefone do cliente é inválido para o WhatsApp. Cadastre-o com DDD.");
        const mensagem = `Olá, ${cliente?.nome || "cliente"}! Seu veículo ${veiculo ? `${veiculo.placa} - ${veiculo.modelo}` : ""} está com o serviço concluído e pronto para retirada.`;
        const whatsapp = montarLinkWhatsApp(telefone, mensagem, { mobile: dispositivoMovel() });
        setLinkWhatsAppManual("");
        setErro("");
        const aba = window.open(whatsapp, "_blank");
        if (aba) aba.opener = null;
        else {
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
        setForm((atual) => ({ ...atual, status: novoStatus, motivo_cancelamento: novoStatus === "CANCELADA" ? atual.motivo_cancelamento : "" }));
    }

    async function handleSubmit(e) {
        e.preventDefault();
        try {
            setSalvando(true); setErro(""); setSucesso("");
            if (!form.cliente_id || !form.veiculo_id || !form.solicitado.trim()) return setErro("Cliente, veículo e solicitação são obrigatórios.");
            if (form.status === "CANCELADA" && !form.motivo_cancelamento.trim()) return setErro("Informe o motivo do cancelamento.");

            const dados = {
                cliente_id: Number(form.cliente_id),
                veiculo_id: Number(form.veiculo_id),
                solicitado: form.solicitado.trim(),
                nova_observacao: form.nova_observacao.trim() || undefined,
                status: ordemEditando ? form.status : "PENDENTE",
                motivo_cancelamento: form.status === "CANCELADA" ? form.motivo_cancelamento.trim() : null,
                pecas: itensPeca.map((i) => ({ id: i.id, manual: !!i.manual, peca_id: i.peca_id ? Number(i.peca_id) : null, descricao_manual: i.manual ? i.descricao_manual : null, quantidade: Number(i.quantidade), valor_unitario: Number(i.valor_unitario) })),
                servicos: itensServico.map((i) => ({ id: i.id, manual: !!i.manual, servico_id: i.servico_id ? Number(i.servico_id) : null, descricao_manual: i.manual ? i.descricao_manual : null, valor_servico: Number(i.valor_servico) })),
            };

            if (ordemEditando?.status === "CONCLUIDA") dados.conclusao = form.conclusao.trim() || null;

            let ordemId;
            if (ordemEditando) {
                const response = await api.put(`/ordens-servico/${ordemEditando.id}`, dados);
                ordemId = response.data?.ordem_servico?.id || ordemEditando.id;
            } else {
                const response = await api.post("/ordens-servico", dados);
                ordemId = response.data?.ordem_servico?.id;
            }

            let avisoFotos = "";
            if (fotosPendentes.length && ordemId) {
                try { await enviarFotosDaOrdem(ordemId); }
                catch { avisoFotos = " A OS foi salva, mas uma ou mais fotos não puderam ser enviadas; abra a OS novamente para reenviar."; }
            }

            const eraEdicao = !!ordemEditando;
            setModalAberto(false);
            limparFormulario();
            setSucesso((eraEdicao ? "Ordem de serviço atualizada com sucesso." : "Ordem de serviço criada com sucesso.") + avisoFotos);
            await carregarDados();
        } catch (error) { setErro(error.response?.data?.mensagem || error.message || "Erro ao salvar ordem de serviço."); }
        finally { setSalvando(false); }
    }

    async function deletarOrdem(id) {
        const confirmar = await confirmarExclusao({
            titulo: "Excluir ordem de serviço?",
            mensagem: "A OS pendente será excluída e as peças reservadas retornarão ao estoque.",
        });
        if (!confirmar) return;
        try { await api.delete(`/ordens-servico/${id}`); setSucesso("OS excluída e estoque restaurado."); await carregarDados(); }
        catch (error) { setErro(error.response?.data?.mensagem || "Erro ao excluir OS."); }
    }

    const ordensFiltradas = useMemo(() => ordens.filter((ordem) => {
        const cliente = buscarCliente(ordem); const veiculo = buscarVeiculo(ordem); const etapa = obterEtapa(ordem);
        return (cliente?.nome || "").toLowerCase().includes(filtros.cliente.toLowerCase()) &&
            `${veiculo?.placa || ""} ${veiculo?.modelo || ""}`.toLowerCase().includes(filtros.veiculo.toLowerCase()) &&
            (!filtros.etapa || etapa.chave === filtros.etapa) &&
            (!filtros.status_orcamento || (ordem.status_orcamento || "PENDENTE") === filtros.status_orcamento) &&
            (ordem.solicitado || "").toLowerCase().includes(filtros.solicitado.toLowerCase());
    }), [ordens, clientes, veiculos, filtros]);

    const ativas = ordensFiltradas.filter((o) => obterEtapa(o).grupo === "ATIVA");
    const concluidas = ordensFiltradas.filter((o) => obterEtapa(o).grupo === "CONCLUIDA");
    const finalizadas = ordensFiltradas.filter((o) => obterEtapa(o).grupo === "FINALIZADA");
    const ordensOrdenadas = [...ativas, ...concluidas, ...finalizadas];

    function renderTabela(lista, mensagemVazia) {
        if (!lista.length) return <p className="text-muted mb-0">{mensagemVazia}</p>;
        return (
            <div className="table-responsive"><table className="table table-hover align-middle"><thead><tr><th>OS</th><th>Cliente</th><th>Veículo</th><th>Solicitação</th><th>Etapa</th><th>Orçamento</th><th>Valor</th><th className="text-end">Ações</th></tr></thead><tbody>
                {lista.map((ordem) => {
                    const cliente = buscarCliente(ordem); const veiculo = buscarVeiculo(ordem); const etapa = obterEtapa(ordem);
                    const editavel = !["ENCERRADA", "CANCELADA"].includes(ordem.status);
                    return <tr key={ordem.id}>
                        <td><strong>#{ordem.id}</strong></td>
                        <td><strong>{cliente?.nome || "-"}</strong><div className="small text-muted">{cliente?.telefone || ""}</div></td>
                        <td><strong>{veiculo?.placa || "-"}</strong><div className="small text-muted">{veiculo?.modelo || ""}</div></td>
                        <td className="os-request-cell">{ordem.solicitado}</td>
                        <td><span className={`os-stage-badge ${etapa.classe}`}>{etapa.titulo}</span></td>
                        <td><span className={classeOrcamento(ordem.status_orcamento)}>{traduzirOrcamento(ordem.status_orcamento)}</span></td>
                        <td><strong>{moeda(ordem.valor_total)}</strong></td>
                        <td className="text-end text-nowrap">
                            <button className="btn btn-sm btn-outline-secondary me-2" onClick={() => abrirVisualizar(ordem)}><i className="bi bi-eye"></i>Visualizar</button>
                            {editavel && <button className="btn btn-sm btn-outline-primary me-2" onClick={() => abrirEditar(ordem)}><i className="bi bi-pencil-square"></i>Editar</button>}
                            {ordem.status === "CONCLUIDA" && <button className="btn btn-sm btn-outline-success me-2" onClick={() => avisarConclusao(ordem)}><i className="bi bi-whatsapp"></i>Avisar</button>}
                            {podeExcluir && ["PENDENTE", "ABERTA"].includes(ordem.status) && <button className="btn btn-sm btn-outline-danger" onClick={() => deletarOrdem(ordem.id)}><i className="bi bi-trash"></i></button>}
                        </td>
                    </tr>;
                })}
            </tbody></table></div>
        );
    }

    const logsEdicao = [...(ordemEditando?.logs || [])].sort((a, b) => new Date(b.data) - new Date(a.data));
    const logsVisualizacao = [...(ordemVisualizando?.logs || [])].sort((a, b) => new Date(b.data) - new Date(a.data));

    return (
        <div>
            <div className="page-title d-flex justify-content-between align-items-center">
                <div><h1>Ordens de Serviço</h1><p>Acompanhe claramente orçamento, execução, conclusão e histórico de cada atendimento.</p></div>
                <button className="btn btn-primary" onClick={abrirNova}><i className="bi bi-plus-lg me-2"></i>Nova ordem</button>
            </div>
            {erro && !modalAberto && !modalVisualizar && <div className="alert alert-danger" role="alert">{erro}</div>}
            {linkWhatsAppManual && !modalVisualizar && <div className="alert alert-info" role="status"><a href={linkWhatsAppManual} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-success"><i className="bi bi-whatsapp me-1"></i>Abrir WhatsApp</a></div>}
            {sucesso && <div className="alert alert-success">{sucesso}</div>}

            <div className="metric-card mb-4">
                <div className="d-flex justify-content-between align-items-center mb-3"><div><h5 className="fw-bold mb-1">Filtros</h5><p className="text-muted mb-0">Busque por cliente, veículo, etapa, orçamento ou solicitação.</p></div><button className="btn btn-outline-secondary btn-sm" onClick={() => setFiltros({ cliente: "", veiculo: "", etapa: "", status_orcamento: "", solicitado: "" })}><i className="bi bi-x-circle me-1"></i>Limpar filtros</button></div>
                <div className="row g-3">
                    <div className="col-md-3"><label className="form-label">Cliente</label><input className="form-control" placeholder="Buscar por cliente" value={filtros.cliente} onChange={(e) => setFiltros({ ...filtros, cliente: e.target.value })} /></div>
                    <div className="col-md-3"><label className="form-label">Veículo</label><input className="form-control" placeholder="Buscar por veículo" value={filtros.veiculo} onChange={(e) => setFiltros({ ...filtros, veiculo: e.target.value })} /></div>
                    <div className="col-md-2"><label className="form-label">Etapa da OS</label><select className="form-select" value={filtros.etapa} onChange={(e) => setFiltros({ ...filtros, etapa: e.target.value })}><option value="">Todas</option><option value="AGUARDANDO_APROVACAO">Aguardando aprovação</option><option value="EM_ANDAMENTO">Em andamento</option><option value="CONCLUIDA">Concluída</option><option value="ENCERRADA">Encerrada</option><option value="CANCELADA">Cancelada</option></select></div>
                    <div className="col-md-2"><label className="form-label">Orçamento</label><select className="form-select" value={filtros.status_orcamento} onChange={(e) => setFiltros({ ...filtros, status_orcamento: e.target.value })}><option value="">Todos</option><option value="PENDENTE">Aguardando cliente</option><option value="APROVADO">Aprovado</option><option value="REPROVADO">Reprovado</option></select></div>
                    <div className="col-md-2"><label className="form-label">Solicitação</label><input className="form-control" placeholder="Buscar na solicitação" value={filtros.solicitado} onChange={(e) => setFiltros({ ...filtros, solicitado: e.target.value })} /></div>
                </div>
            </div>

            <div className="metric-card">
                <div className="d-flex justify-content-between align-items-center mb-3"><div><h5 className="fw-bold mb-1">Lista de ordens</h5><p className="text-muted mb-0">Exibindo {ordensFiltradas.length} de {ordens.length} ordens. As encerradas e canceladas ficam no final da listagem.</p></div><button className="btn btn-outline-primary btn-sm" onClick={carregarDados} disabled={carregando}><i className="bi bi-arrow-clockwise me-1"></i>{carregando ? "Atualizando..." : "Atualizar"}</button></div>
                {carregando ? <p className="text-muted">Carregando...</p> : renderTabela(ordensOrdenadas, "Nenhuma ordem de serviço encontrada com os filtros atuais.")}
            </div>

            {modalVisualizar && ordemVisualizando && (
                <div className="modal-overlay"><div className="modal-box modal-box-xl">
                    <div className="modal-header-custom"><div><h5>Visualizar OS #{ordemVisualizando.id}</h5><p>Consulta completa, sem alterar os dados da ordem.</p></div><button className="modal-close" onClick={() => { setModalVisualizar(false); setOrdemVisualizando(null); }}><i className="bi bi-x-lg"></i></button></div>
                    {erro && <div className="alert alert-danger mx-3 mt-3 mb-0" role="alert">{erro}</div>}
                    {linkWhatsAppManual && <div className="alert alert-info mx-3 mt-3 mb-0" role="status">Mensagem preparada. Caso a nova aba não tenha aberto, <a href={linkWhatsAppManual} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-success ms-2"><i className="bi bi-whatsapp me-1"></i>Abrir WhatsApp</a></div>}
                    <div className="modal-form-area">
                        <div className="os-view-header">
                            <div><span>Etapa da OS</span><strong className={`os-stage-badge ${obterEtapa(ordemVisualizando).classe}`}>{obterEtapa(ordemVisualizando).titulo}</strong></div>
                            <div><span>Orçamento</span><strong><span className={classeOrcamento(ordemVisualizando.status_orcamento)}>{traduzirOrcamento(ordemVisualizando.status_orcamento)}</span></strong></div>
                            <div><span>Valor total</span><strong>{moeda(ordemVisualizando.valor_total)}</strong></div>
                        </div>
                        <div className="detail-grid mb-4">
                            <div><span>Cliente</span><strong>{buscarCliente(ordemVisualizando)?.nome || "-"}</strong></div>
                            <div><span>Veículo</span><strong>{buscarVeiculo(ordemVisualizando)?.placa || "-"} — {buscarVeiculo(ordemVisualizando)?.modelo || ""}</strong></div>
                            <div><span>Abertura</span><strong>{new Date(ordemVisualizando.data_criacao || ordemVisualizando.created_at).toLocaleString("pt-BR")}</strong></div>
                            <div><span>Responsável pela abertura</span><strong>{ordemVisualizando.usuario?.nome || "-"}</strong></div>
                        </div>
                        <div className="info-panel mb-3"><strong>Solicitação do cliente</strong><p>{ordemVisualizando.solicitado}</p></div>
                        <div className="info-panel mb-3"><strong>Diagnósticos e observações acumulados</strong><pre className="os-notes-history">{ordemVisualizando.observacoes || "Nenhum diagnóstico/observação registrado."}</pre></div>
                        <div className="info-panel mb-4"><strong>Conclusão</strong><p>{ordemVisualizando.conclusao || "Ainda não registrada."}</p></div>

                        <div className="row g-4">
                            <div className="col-lg-6"><h6 className="fw-bold">Peças</h6>{!(ordemVisualizando.pecas_os || []).length ? <p className="text-muted small">Nenhuma peça.</p> : <div className="table-responsive"><table className="table table-sm"><thead><tr><th>Peça</th><th>Qtd.</th><th>Subtotal</th></tr></thead><tbody>{ordemVisualizando.pecas_os.map((i) => {
                                const manual = i.peca?.nome?.startsWith("[Compra direta] ");
                                const nome = manual ? i.peca.nome.replace("[Compra direta] ", "") : i.peca?.nome;
                                return <tr key={i.id}><td>{nome || "-"} {manual && <span className="badge bg-info text-dark">Compra direta</span>}</td><td>{i.quantidade}</td><td>{moeda(Number(i.quantidade) * Number(i.valor_unitario))}</td></tr>;
                            })}</tbody></table></div>}</div>
                            <div className="col-lg-6"><h6 className="fw-bold">Serviços</h6>{!(ordemVisualizando.servicos_os || []).length ? <p className="text-muted small">Nenhum serviço.</p> : <div className="table-responsive"><table className="table table-sm"><thead><tr><th>Serviço</th><th>Valor</th></tr></thead><tbody>{ordemVisualizando.servicos_os.map((i) => {
                                const manual = i.servico?.descricao?.startsWith("[Avulso] ");
                                const descricao = manual ? i.servico.descricao.replace("[Avulso] ", "") : i.servico?.descricao;
                                return <tr key={i.id}><td>{descricao || "-"} {manual && <span className="badge bg-info text-dark">Avulso</span>}</td><td>{moeda(i.valor_servico)}</td></tr>;
                            })}</tbody></table></div>}</div>
                        </div>

                        <hr /><h6 className="fw-bold">Vistoria de chegada</h6><p className="text-muted small">As imagens documentam o estado do veículo na chegada à oficina e, depois de salvas, não podem ser excluídas ou substituídas.</p>
                        {carregandoFotos ? <p>Carregando fotos...</p> : fotosVistoria.length === 0 ? <p className="text-muted small">Nenhuma foto cadastrada.</p> : <div className="os-vistoria-preview-grid">{fotosVistoria.map((foto) => <div className="os-vistoria-preview-card" key={foto.id}><a href={montarUrlFoto(foto.caminho_arquivo)} target="_blank" rel="noreferrer"><img src={montarUrlFoto(foto.caminho_arquivo)} alt="Vistoria de chegada" /></a></div>)}</div>}

                        <hr /><h6 className="fw-bold">Histórico da OS</h6>{logsVisualizacao.length === 0 ? <p className="text-muted small">Nenhum log.</p> : <div className="table-responsive"><table className="table table-sm"><thead><tr><th>Data</th><th>Ação</th><th>Responsável</th></tr></thead><tbody>{logsVisualizacao.map((log) => <tr key={log.id}><td className="text-nowrap">{new Date(log.data).toLocaleString("pt-BR")}</td><td>{log.acao}</td><td>{log.usuario?.nome || "Cliente / sistema"}</td></tr>)}</tbody></table></div>}
                    </div>
                    <div className="modal-actions"><button className="btn btn-outline-secondary" onClick={() => setModalVisualizar(false)}>Fechar</button><button className="btn btn-outline-dark" onClick={() => visualizarPdf(ordemVisualizando.id)}><i className="bi bi-file-earmark-pdf"></i>PDF</button><button className="btn btn-outline-success" onClick={() => enviarPdfWhatsApp(ordemVisualizando)} disabled={compartilhandoPdf}><i className="bi bi-whatsapp"></i>{compartilhandoPdf ? "Preparando PDF..." : "Enviar"}</button>{!["ENCERRADA", "CANCELADA"].includes(ordemVisualizando.status) && <button className="btn btn-primary" onClick={() => { setModalVisualizar(false); abrirEditar(ordemVisualizando); }}>Editar OS</button>}</div>
                </div></div>
            )}

            {modalAberto && (
                <div className="modal-overlay"><div className="modal-box modal-box-xl">
                    <div className="modal-header-custom"><div><h5>{ordemEditando ? `Editar OS #${ordemEditando.id}` : "Nova ordem de serviço"}</h5><p>O fluxo da OS, orçamento, diagnóstico, peças, serviços e vistoria ficam concentrados aqui.</p></div><button className="modal-close" onClick={fecharModal}><i className="bi bi-x-lg"></i></button></div>
                    {erro && <div className="alert alert-danger">{erro}</div>}
                    <form onSubmit={handleSubmit}>
                        <div className="row g-3 modal-form-area">
                            <div className="col-12"><div className="os-subsection-title"><div><h6>Cliente e veículo</h6><p>Cadastre sem sair da OS quando o cliente ou veículo ainda não existir.</p></div></div></div>
                            <div className="col-md-6">
                                <label className="form-label">Cliente *</label>
                                <div className="input-action-row"><select name="cliente_id" className="form-select" value={form.cliente_id} onChange={handleChange}><option value="">Selecione um cliente</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome} - {c.cpf_cnpj}</option>)}</select><button type="button" className="btn btn-outline-primary" onClick={() => setMostrarNovoCliente(!mostrarNovoCliente)}><i className="bi bi-person-plus"></i>Novo</button></div>
                            </div>
                            <div className="col-md-6">
                                <label className="form-label">Veículo *</label>
                                <div className="input-action-row"><select name="veiculo_id" className="form-select" value={form.veiculo_id} onChange={handleChange} disabled={!form.cliente_id}><option value="">{form.cliente_id ? "Selecione um veículo" : "Selecione o cliente primeiro"}</option>{veiculosDoClienteSelecionado().map((v) => <option key={v.id} value={v.id}>{v.placa} - {v.modelo}</option>)}</select><button type="button" className="btn btn-outline-primary" disabled={!form.cliente_id} onClick={() => setMostrarNovoVeiculo(!mostrarNovoVeiculo)}><i className="bi bi-car-front"></i>Novo</button></div>
                            </div>

                            {mostrarNovoCliente && <div className="col-12"><div className="quick-create-panel"><div className="quick-create-header"><strong>Cadastrar cliente sem sair da OS</strong><span>Ao salvar, o cliente já fica selecionado.</span></div><div className="row g-2"><div className="col-md-3"><input className="form-control" placeholder="Nome" value={novoCliente.nome} onChange={(e) => setNovoCliente({ ...novoCliente, nome: e.target.value })} /></div><div className="col-md-3"><input className="form-control" placeholder="CPF/CNPJ" value={novoCliente.cpf_cnpj} onChange={(e) => setNovoCliente({ ...novoCliente, cpf_cnpj: e.target.value })} /></div><div className="col-md-3"><input className="form-control" placeholder="Telefone" value={novoCliente.telefone} onChange={(e) => setNovoCliente({ ...novoCliente, telefone: e.target.value })} /></div><div className="col-md-3"><input type="email" className="form-control" placeholder="E-mail" value={novoCliente.email} onChange={(e) => setNovoCliente({ ...novoCliente, email: e.target.value })} /></div><div className="col-12 text-end"><button type="button" className="btn btn-primary btn-sm" onClick={cadastrarClienteRapido} disabled={salvandoRapido}>Salvar novo cliente</button></div></div></div></div>}
                            {mostrarNovoVeiculo && form.cliente_id && <div className="col-12"><div className="quick-create-panel"><div className="quick-create-header"><strong>Cadastrar veículo para o cliente selecionado</strong><span>O vínculo é criado automaticamente.</span></div><div className="row g-2"><div className="col-md-3"><input className="form-control" placeholder="Placa" value={novoVeiculo.placa} onChange={(e) => setNovoVeiculo({ ...novoVeiculo, placa: e.target.value })} /></div><div className="col-md-4"><input className="form-control" placeholder="Modelo" value={novoVeiculo.modelo} onChange={(e) => setNovoVeiculo({ ...novoVeiculo, modelo: e.target.value })} /></div><div className="col-md-5"><input className="form-control" placeholder="Observações do veículo" value={novoVeiculo.observacoes} onChange={(e) => setNovoVeiculo({ ...novoVeiculo, observacoes: e.target.value })} /></div><div className="col-12 text-end"><button type="button" className="btn btn-primary btn-sm" onClick={cadastrarVeiculoRapido} disabled={salvandoRapido}>Salvar novo veículo</button></div></div></div></div>}

                            <div className="col-12"><hr /><div className="os-subsection-title"><div><h6>Atendimento e diagnóstico</h6><p>Os registros ficam um abaixo do outro para manter a leitura e o histórico do serviço.</p></div></div></div>
                            <div className="col-12"><label className="form-label">Solicitação do cliente *</label><textarea name="solicitado" className="form-control" rows="3" value={form.solicitado} onChange={handleChange} placeholder="Descreva a solicitação do cliente, sintomas relatados e o motivo da entrada do veículo" /></div>
                            {ordemEditando && <div className="col-12"><label className="form-label">Diagnósticos / observações já registrados</label><pre className="os-notes-history form-control-like">{ordemEditando.observacoes || "Ainda não há registros de diagnóstico ou observações."}</pre></div>}
                            <div className="col-12"><label className="form-label">{ordemEditando ? "Novo diagnóstico / observação" : "Diagnóstico / observações iniciais"}</label><textarea name="nova_observacao" className="form-control" rows="3" value={form.nova_observacao} onChange={handleChange} placeholder="Registre o diagnóstico encontrado, testes realizados, andamento do serviço ou observações importantes para os demais mecânicos" /><div className="form-text">Ao salvar uma OS existente, esta anotação é acrescentada ao histórico com data e responsável; os registros anteriores não são apagados.</div></div>
                            <div className="col-12"><label className="form-label">Conclusão do serviço</label><textarea name="conclusao" className="form-control" rows="3" value={form.conclusao} onChange={handleChange} disabled={ordemEditando?.status !== "CONCLUIDA"} placeholder={ordemEditando?.status === "CONCLUIDA" ? "Descreva o que foi realizado, resultado final e orientações ao cliente" : "Este campo é liberado somente depois que a OS for marcada como concluída"} />{ordemEditando?.status !== "CONCLUIDA" && <div className="form-text">Primeiro marque e salve a OS como concluída. Depois reabra a OS para registrar a conclusão final.</div>}</div>

                            <div className="col-12"><hr /><div className="os-subsection-title"><div><h6>Fluxo da OS e orçamento</h6><p>O orçamento é respondido pelo cliente. Ao aprovar, a OS entra em andamento; depois a oficina registra a conclusão e o encerramento.</p></div></div></div>
                            <div className="col-12">
                                <div className="os-flow-panel">
                                    <div className="os-flow-current"><span>Etapa atual</span><strong className={`os-stage-badge ${obterEtapa({ ...(ordemEditando || {}), status: form.status, status_orcamento: ordemEditando?.status_orcamento || "PENDENTE" }).classe}`}>{obterEtapa({ ...(ordemEditando || {}), status: form.status, status_orcamento: ordemEditando?.status_orcamento || "PENDENTE" }).titulo}</strong></div>
                                    <div className="os-flow-current"><span>Orçamento</span><strong><span className={classeOrcamento(ordemEditando?.status_orcamento || "PENDENTE")}>{traduzirOrcamento(ordemEditando?.status_orcamento || "PENDENTE")}</span></strong></div>
                                    <div className="os-flow-current"><span>Valor atual</span><strong>{moeda(valorTotalForm)}</strong></div>
                                    {ordemEditando && <div className="os-flow-actions">
                                        
                                        {ordemEditando.status === "EM_ANDAMENTO" && form.status !== "CANCELADA" && <button type="button" className={`btn btn-sm ${form.status === "CONCLUIDA" ? "btn-success" : "btn-outline-success"}`} onClick={() => definirStatus("CONCLUIDA")}><i className="bi bi-check-circle"></i>Marcar concluída</button>}
                                        {ordemEditando.status === "CONCLUIDA" && <button type="button" className={`btn btn-sm ${form.status === "ENCERRADA" ? "btn-success" : "btn-outline-success"}`} onClick={() => definirStatus("ENCERRADA")}><i className="bi bi-archive"></i>Encerrar / entregar</button>}
                                        {!["CONCLUIDA", "ENCERRADA", "CANCELADA"].includes(ordemEditando.status) && <button type="button" className={`btn btn-sm ${form.status === "CANCELADA" ? "btn-danger" : "btn-outline-danger"}`} onClick={() => definirStatus("CANCELADA")}><i className="bi bi-x-circle"></i>Cancelar OS</button>}
                                        {form.status !== ordemEditando.status && <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setForm((atual) => ({ ...atual, status: ordemEditando.status, motivo_cancelamento: ordemEditando.motivo_cancelamento || "" }))}>Desfazer mudança</button>}
                                    </div>}
                                    {!ordemEditando && <div className="os-flow-help"><i className="bi bi-info-circle"></i>A nova OS será criada como pendente e ficará aguardando a resposta do orçamento. Quando o cliente aprovar, ela passa para em andamento.</div>}
                                    {ordemEditando && ["PENDENTE", "ABERTA"].includes(ordemEditando.status) && ordemEditando.status_orcamento === "PENDENTE" && <div className="os-flow-help"><i className="bi bi-hourglass-split"></i>O cliente ainda precisa aprovar o orçamento. Quando houver aprovação, a OS passará para em andamento.</div>}
                                </div>
                            </div>
                            {form.status === "CANCELADA" && <div className="col-12"><label className="form-label">Motivo do cancelamento *</label><textarea name="motivo_cancelamento" className="form-control" rows="2" value={form.motivo_cancelamento} onChange={handleChange} placeholder="Informe por que esta OS está sendo cancelada" /></div>}

                            <div className="col-12"><hr /><div className="os-subsection-title"><div><h6>Peças da ordem de serviço</h6><p>Use o estoque quando houver saldo. Se a oficina comprar uma peça diretamente para esta OS, cadastre como manual — ela entra no orçamento e fica identificada no log como compra direta.</p></div><div className="os-subsection-actions"><button type="button" className="btn btn-outline-secondary btn-sm" onClick={atualizarCatalogos}><i className="bi bi-arrow-clockwise"></i>Atualizar lista</button><button type="button" className="btn btn-outline-primary btn-sm" onClick={() => window.open("/pecas", "_blank")}><i className="bi bi-box-seam"></i>Abrir cadastro de peças</button></div></div></div>
                            <div className="col-md-3"><label className="form-label">Origem da peça</label><select className="form-select" value={itemPecaForm.tipo} onChange={(e) => setItemPecaForm({ ...PECA_INICIAL, tipo: e.target.value })}><option value="ESTOQUE">Peça do estoque</option><option value="MANUAL">Compra direta / manual</option></select></div>
                            {itemPecaForm.tipo === "ESTOQUE" ? <div className="col-md-4"><label className="form-label">Peça</label><select className="form-select" value={itemPecaForm.peca_id} onChange={(e) => setItemPecaForm({ ...itemPecaForm, peca_id: e.target.value })}><option value="">Selecione</option>{pecas.map((p) => <option key={p.id} value={p.id}>{p.nome} (estoque: {p.quantidade})</option>)}</select></div> : <div className="col-md-4"><label className="form-label">Descrição da peça</label><input className="form-control" value={itemPecaForm.descricao_manual} onChange={(e) => setItemPecaForm({ ...itemPecaForm, descricao_manual: e.target.value })} placeholder="Ex.: Sensor comprado na autopeças" /></div>}
                            <div className="col-md-2"><label className="form-label">Qtd.</label><input type="number" min="1" step="1" className="form-control" value={itemPecaForm.quantidade} onChange={(e) => setItemPecaForm({ ...itemPecaForm, quantidade: e.target.value })} /></div>
                            <div className="col-md-2"><label className="form-label">Valor unitário</label><input type="number" min="0" step="0.01" className="form-control" value={itemPecaForm.valor_unitario} onChange={(e) => setItemPecaForm({ ...itemPecaForm, valor_unitario: e.target.value })} placeholder="0,00" /></div>
                            <div className="col-md-1 d-flex align-items-end"><button type="button" className="btn btn-outline-primary w-100" onClick={adicionarPeca}><i className="bi bi-plus-lg"></i></button></div>
                            <div className="col-12">{itensPeca.length === 0 ? <div className="text-muted small">Nenhuma peça adicionada.</div> : <div className="table-responsive"><table className="table table-sm align-middle"><thead><tr><th>Peça</th><th>Origem</th><th>Qtd.</th><th>Unitário</th><th>Subtotal</th><th></th></tr></thead><tbody>{itensPeca.map((i, idx) => <tr key={i.id || `p-${idx}`}><td>{i.manual ? i.descricao_manual : (i.peca?.nome || pecas.find((p) => Number(p.id) === Number(i.peca_id))?.nome)}</td><td>{i.manual ? <span className="badge bg-info text-dark">Manual / compra direta</span> : <span className="badge bg-light text-dark border">Estoque</span>}</td><td>{i.quantidade}</td><td>{moeda(i.valor_unitario)}</td><td>{moeda(Number(i.quantidade) * Number(i.valor_unitario))}</td><td className="text-end"><button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setItensPeca((atual) => atual.filter((_, n) => n !== idx))}>Remover</button></td></tr>)}</tbody></table></div>}</div>

                            <div className="col-12"><hr /><div className="os-subsection-title"><div><h6>Serviços da ordem de serviço</h6><p>Selecione um serviço do catálogo ou descreva um serviço avulso quando aparecer um trabalho diferente do habitual.</p></div><div className="os-subsection-actions"><button type="button" className="btn btn-outline-secondary btn-sm" onClick={atualizarCatalogos}><i className="bi bi-arrow-clockwise"></i>Atualizar lista</button><button type="button" className="btn btn-outline-primary btn-sm" onClick={() => window.open("/servicos", "_blank")}><i className="bi bi-tools"></i>Abrir cadastro de serviços</button></div></div></div>
                            <div className="col-md-3"><label className="form-label">Origem do serviço</label><select className="form-select" value={itemServicoForm.tipo} onChange={(e) => setItemServicoForm({ ...SERVICO_INICIAL, tipo: e.target.value })}><option value="CATALOGO">Serviço do catálogo</option><option value="MANUAL">Serviço avulso / manual</option></select></div>
                            {itemServicoForm.tipo === "CATALOGO" ? <div className="col-md-5"><label className="form-label">Serviço</label><select className="form-select" value={itemServicoForm.servico_id} onChange={(e) => selecionarServico(e.target.value)}><option value="">Selecione</option>{servicos.map((s) => <option key={s.id} value={s.id}>{s.descricao} - base {moeda(s.valor_base)}</option>)}</select></div> : <div className="col-md-5"><label className="form-label">Descrição do serviço</label><input className="form-control" value={itemServicoForm.descricao_manual} onChange={(e) => setItemServicoForm({ ...itemServicoForm, descricao_manual: e.target.value })} placeholder="Descreva o serviço realizado" /></div>}
                            <div className="col-md-3"><label className="form-label">Valor do serviço</label><input type="number" min="0" step="0.01" className="form-control" value={itemServicoForm.valor_servico} onChange={(e) => setItemServicoForm({ ...itemServicoForm, valor_servico: e.target.value })} placeholder="0,00" /></div>
                            <div className="col-md-1 d-flex align-items-end"><button type="button" className="btn btn-outline-primary w-100" onClick={adicionarServico}><i className="bi bi-plus-lg"></i></button></div>
                            <div className="col-12">{itensServico.length === 0 ? <div className="text-muted small">Nenhum serviço adicionado.</div> : <div className="table-responsive"><table className="table table-sm align-middle"><thead><tr><th>Serviço</th><th>Origem</th><th>Valor</th><th></th></tr></thead><tbody>{itensServico.map((i, idx) => <tr key={i.id || `s-${idx}`}><td>{i.manual ? i.descricao_manual : (i.servico?.descricao || servicos.find((s) => Number(s.id) === Number(i.servico_id))?.descricao)}</td><td>{i.manual ? <span className="badge bg-info text-dark">Manual / avulso</span> : <span className="badge bg-light text-dark border">Catálogo</span>}</td><td>{moeda(i.valor_servico)}</td><td className="text-end"><button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setItensServico((atual) => atual.filter((_, n) => n !== idx))}>Remover</button></td></tr>)}</tbody></table></div>}</div>

                            <div className="col-12"><hr /><div className="os-subsection-title"><div><h6>Vistoria de chegada</h6><p>Registre visualmente como o veículo chegou à oficina. Essas imagens protegem cliente e oficina em caso de dúvida sobre riscos, avarias ou estado anterior do veículo.</p></div></div></div>
                            <div className="col-12"><div className="alert alert-info mb-3"><i className="bi bi-shield-check me-2"></i><strong>Registro permanente:</strong> depois que uma foto da vistoria é salva, ela não pode ser excluída ou substituída. Novas fotos podem ser adicionadas para complementar o registro.</div></div>
                            <div className="col-12"><label className="form-label">Adicionar imagens</label><input key={fotoInputKey} type="file" accept="image/jpeg,image/png,image/webp" multiple className="form-control" onChange={handleSelecionarFotos} />{fotosPendentes.length > 0 && <div className="small text-muted mt-2">{fotosPendentes.length} nova(s) foto(s) pronta(s) ({(fotosPendentes.reduce((total, item) => total + item.file.size, 0) / 1024 / 1024).toFixed(1)} MB). O original será preservado e a visualização será otimizada na VPS.</div>}</div>
                            {ordemEditando && <div className="col-12">{carregandoFotos ? <p>Carregando fotos...</p> : fotosVistoria.length === 0 ? <p className="text-muted small">Nenhuma foto cadastrada.</p> : <div className="os-vistoria-preview-grid">{fotosVistoria.map((foto) => <div className="os-vistoria-preview-card" key={foto.id}><a href={montarUrlFoto(foto.caminho_arquivo)} target="_blank" rel="noreferrer"><img src={montarUrlFoto(foto.caminho_arquivo)} alt="Vistoria" /></a></div>)}</div>}</div>}

                            {ordemEditando && <div className="col-12"><hr /><h6 className="fw-bold">Histórico da OS</h6>{logsEdicao.length === 0 ? <p className="text-muted small">Nenhum log registrado para esta OS.</p> : <div className="table-responsive"><table className="table table-sm"><thead><tr><th>Data</th><th>Ação</th><th>Responsável</th></tr></thead><tbody>{logsEdicao.map((log) => <tr key={log.id}><td className="text-nowrap">{new Date(log.data).toLocaleString("pt-BR")}</td><td>{log.acao}</td><td>{log.usuario?.nome || "Cliente / sistema"}</td></tr>)}</tbody></table></div>}</div>}
                        </div>
                        <div className="modal-actions"><button type="button" className="btn btn-outline-secondary" onClick={fecharModal}>Cancelar</button><button type="submit" className="btn btn-primary" disabled={salvando}>{salvando ? "Salvando..." : "Salvar OS"}</button></div>
                    </form>
                </div></div>
            )}
        </div>
    );
}

export default OrdensServico;
