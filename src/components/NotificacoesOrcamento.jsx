import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useAtualizacaoTempoReal } from '../services/adminRealtime';
import { formatarHorarioLog } from '../services/horarioLog';

function lerVistas(chave) {
    try {
        const lista = JSON.parse(window.localStorage.getItem(chave) || '[]');
        return Array.isArray(lista) ? lista.filter((id) => typeof id === 'string') : [];
    } catch { return []; }
}

// O sino mostra APENAS aprovações do cliente em ordens ainda não encerradas.
// O backend filtra o histórico de aprovações; não depende das notificações push do navegador.
export default function NotificacoesOrcamento() {
    const { usuario } = useAuth();
    const navigate = useNavigate();
    const chave = `meceasy:aprovacoes-vistas:${usuario?.id || 'anonimo'}`;
    const [aberto, setAberto] = useState(false);
    const [notificacoes, setNotificacoes] = useState([]);
    const [vistas, setVistas] = useState(() => lerVistas(chave));
    const [erro, setErro] = useState(false);
    const [carregando, setCarregando] = useState(true);
    const containerRef = useRef(null);
    const requestRef = useRef(0);

    async function carregar() {
        const versao = ++requestRef.current;
        try {
            const resposta = await api.get('/notificacoes/orcamentos');
            if (versao !== requestRef.current) return;
            setNotificacoes(Array.isArray(resposta.data) ? resposta.data : []);
            setErro(false);
        } catch {
            if (versao === requestRef.current) setErro(true);
        } finally {
            if (versao === requestRef.current) setCarregando(false);
        }
    }

    useAtualizacaoTempoReal(['ordens-servico'], carregar);
    useEffect(() => {
        setVistas(lerVistas(chave));
        carregar();
        const aoFocar = () => { if (document.visibilityState === 'visible') carregar(); };
        window.addEventListener('focus', aoFocar);
        const intervalo = window.setInterval(() => {
            if (document.visibilityState === 'visible') carregar();
        }, 60000);
        return () => {
            requestRef.current += 1;
            window.removeEventListener('focus', aoFocar);
            window.clearInterval(intervalo);
        };
    }, [chave]);

    useEffect(() => {
        if (!aberto) return undefined;
        const aoClicar = (evento) => { if (!containerRef.current?.contains(evento.target)) setAberto(false); };
        const aoTeclar = (evento) => { if (evento.key === 'Escape') setAberto(false); };
        document.addEventListener('pointerdown', aoClicar);
        document.addEventListener('keydown', aoTeclar);
        return () => {
            document.removeEventListener('pointerdown', aoClicar);
            document.removeEventListener('keydown', aoTeclar);
        };
    }, [aberto]);

    function salvarVistas(ids) {
        const atualizadas = [...new Set([...vistas, ...ids])];
        setVistas(atualizadas);
        try { window.localStorage.setItem(chave, JSON.stringify(atualizadas.slice(-500))); } catch { /* Armazenamento indisponível */ }
    }

    function abrirOrdem(notificacao) {
        salvarVistas([notificacao.id]);
        setAberto(false);
        navigate('/ordens-servico', { state: { abrirOsId: notificacao.ordem_servico_id } });
    }

    const naoLidas = notificacoes.filter((n) => !vistas.includes(n.id)).length;

    return <div className="meceasy-notificacoes" ref={containerRef}>
        <button type="button" className="btn btn-outline-primary meceasy-notificacoes-gatilho"
            title="Aprovações de orçamentos" aria-label={`Notificações de orçamentos, ${naoLidas} não lidas`}
            aria-expanded={aberto} aria-haspopup="true"
            onClick={() => setAberto((atual) => !atual)}>
            <i className="bi bi-bell" aria-hidden="true" />
            {naoLidas > 0 && <span className="meceasy-notificacoes-contador" aria-hidden="true">{naoLidas > 99 ? '99+' : naoLidas}</span>}
        </button>
        {aberto && <section className="meceasy-notificacoes-painel" aria-label="Notificações de orçamentos aprovados">
            <div className="meceasy-notificacoes-cabecalho">
                <div><strong>Orçamentos aprovados</strong><small>Aprovações feitas pelo cliente</small></div>
                <button type="button" className="meceasy-notificacoes-fechar" title="Fechar notificações" aria-label="Fechar notificações" onClick={() => setAberto(false)}><i className="bi bi-x-lg" /></button>
            </div>
            {notificacoes.length > 0 && naoLidas > 0 && <div className="meceasy-notificacoes-acoes">
                <button type="button" onClick={() => salvarVistas(notificacoes.map((n) => n.id))}>Marcar todas como lidas</button>
            </div>}
            {carregando && !notificacoes.length && <p className="meceasy-notificacoes-mensagem">Carregando aprovações...</p>}
            {erro && <div className="meceasy-notificacoes-mensagem" role="status">Não foi possível atualizar os avisos. <button type="button" onClick={carregar}>Tentar novamente</button></div>}
            {!carregando && !erro && notificacoes.length === 0 && <p className="meceasy-notificacoes-mensagem">Nenhum orçamento aprovado aguardando acompanhamento.</p>}
            {notificacoes.length > 0 && <div className="meceasy-notificacoes-lista">
                {notificacoes.map((n) => <button type="button" key={n.id}
                    className={`meceasy-notificacoes-item ${vistas.includes(n.id) ? '' : 'nao-lida'}`}
                    onClick={() => abrirOrdem(n)}>
                    <span className="meceasy-notificacoes-item-icone"><i className="bi bi-check-circle-fill" /></span>
                    <span className="meceasy-notificacoes-item-texto">
                        <strong>OS #{n.ordem_servico_id} — Orçamento aprovado</strong>
                        <span>{n.cliente}{n.placa ? ` · ${n.placa}` : ''}</span>
                        <small>{formatarHorarioLog(n.data)}</small>
                    </span>
                    {!vistas.includes(n.id) && <span className="meceasy-notificacoes-nao-lida" aria-label="Não lida" />}
                </button>)}
            </div>}
        </section>}
    </div>;
}
