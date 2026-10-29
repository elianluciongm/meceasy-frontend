import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import axios from "axios";
import logo from "../../assets/logo.png";
import { mostrarQuantidade } from "../../services/quantidades";

// Sem interceptadores de login: a página é acessível até em celulares sem conta.
const publica = axios.create({ baseURL: "https://api.meceasy.com.br", timeout: 15000 });
const moeda = valor => Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function OrcamentoPorLink() {
    const location = useLocation();
    const token = location.hash.slice(1);
    const [orcamento, setOrcamento] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [escolha, setEscolha] = useState("");
    const [enviando, setEnviando] = useState(false);
    const [resultado, setResultado] = useState("");

    useEffect(() => {
        let ativo = true;
        async function carregar() {
            try {
                if (!/^[\w.-]{32,2048}$/.test(token)) throw new Error("Link inválido. Solicite um novo link à oficina.");
                const { data } = await publica.post("/orcamento-publico/consultar", { token });
                if (ativo) setOrcamento(data);
            } catch (error) {
                if (ativo) setErro(error.response?.data?.mensagem || error.message || "Não foi possível abrir este orçamento.");
            } finally { if (ativo) setCarregando(false); }
        }
        carregar();
        return () => { ativo = false; };
    }, [token]);

    async function confirmar() {
        if (!escolha || enviando || resultado) return;
        try {
            setEnviando(true); setErro("");
            const { data } = await publica.post("/orcamento-publico/responder", { token, resposta: escolha });
            setResultado(data.mensagem);
            setOrcamento(atual => ({ ...atual, status_orcamento: escolha, permite_resposta: false }));
            setEscolha("");
        } catch (error) {
            setErro(error.response?.data?.mensagem || "Não foi possível registrar sua resposta. Atualize a página para verificar o orçamento.");
            setEscolha("");
        } finally { setEnviando(false); }
    }

    const respondido = orcamento && !orcamento.permite_resposta;
    return <main className="orcamento-publico">
        <div className="orcamento-publico-card">
            <div className="orcamento-publico-top"><img src={logo} alt="MecEasy" /><div><span>OFICINA MECÂNICA</span><h1>Seu orçamento</h1><p>Confira os valores antes de responder.</p></div></div>
            {carregando ? <div className="orcamento-publico-loading" role="status">Carregando orçamento...</div> : <>
                {erro && <div className="alert alert-danger" role="alert">{erro}</div>}
                {orcamento && <>
                    <p className="orcamento-publico-numero">Ordem de serviço <strong>#{orcamento.os}</strong></p>
                    <section aria-label="Peças do orçamento"><h2>Peças</h2>
                        {orcamento.pecas.length ? orcamento.pecas.map((item, i) => <div className="orcamento-publico-item" key={`p-${i}`}><span><strong>{item.descricao}</strong><small>{mostrarQuantidade(item.quantidade)} × {moeda(item.valor_unitario)}</small></span><strong>{moeda(item.subtotal)}</strong></div>) : <p className="orcamento-publico-vazio">Nenhuma peça prevista.</p>}
                    </section>
                    <section aria-label="Mão de obra"><h2>Mão de obra e serviços</h2>
                        {orcamento.servicos.length ? orcamento.servicos.map((item, i) => <div className="orcamento-publico-item" key={`s-${i}`}><strong>{item.descricao}</strong><strong>{moeda(item.valor)}</strong></div>) : <p className="orcamento-publico-vazio">Nenhum serviço cobrado.</p>}
                    </section>
                    <div className="orcamento-publico-total"><span>Valor total</span><strong>{moeda(orcamento.valor_total)}</strong></div>
                    {resultado ? <div className="orcamento-publico-resultado" role="status"><i className="bi bi-check-circle-fill" />{resultado}</div> : respondido ? <div className="orcamento-publico-resultado" role="status">{orcamento.status_orcamento === "APROVADO" ? "Este orçamento já foi aprovado." : orcamento.status_orcamento === "REPROVADO" ? "Este orçamento já foi recusado." : "Este orçamento não está mais disponível para aprovação."}</div> : <>
                        <div className="orcamento-publico-explicacao">Você concorda com os itens e valores apresentados?</div>
                        {!escolha ? <div className="orcamento-publico-acoes"><button type="button" className="btn btn-success" onClick={() => setEscolha("APROVADO")}><i className="bi bi-check-circle" /> Aprovar orçamento</button><button type="button" className="btn btn-outline-danger" onClick={() => setEscolha("REPROVADO")}><i className="bi bi-x-circle" /> Recusar orçamento</button></div> : <div className="orcamento-publico-confirmar"><p>{escolha === "APROVADO" ? "Confirmar aprovação deste orçamento? A oficina poderá iniciar o serviço." : "Confirmar recusa deste orçamento? A ordem de serviço será cancelada."}</p><div className="orcamento-publico-acoes"><button type="button" className={`btn ${escolha === "APROVADO" ? "btn-success" : "btn-danger"}`} disabled={enviando} onClick={confirmar}>{enviando ? "Registrando..." : "Sim, confirmar"}</button><button type="button" className="btn btn-outline-secondary" disabled={enviando} onClick={() => setEscolha("")}>Voltar</button></div></div>}
                        <small className="orcamento-publico-aviso"><i className="bi bi-shield-lock" /> Este link é pessoal. Não encaminhe para outras pessoas. A resposta será registrada na OS.</small>
                    </>}
                </>}
            </>}
        </div>
    </main>;
}
