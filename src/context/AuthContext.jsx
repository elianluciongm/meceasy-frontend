import { createContext, useContext, useEffect, useRef, useState } from "react";
import api from "../services/api";
import {
    EVENTO_SESSAO_ALTERADA,
    EVENTO_ATIVIDADE_ADMIN,
    lerSessaoSalva,
    limparSessao,
    salvarSessao,
    registrarAtividadeAdmin,
    deveRenovarToken,
} from "../services/authSession";

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [sessao, setSessao] = useState(lerSessaoSalva);
    const sessaoRef = useRef(sessao);
    sessaoRef.current = sessao;
    const renovando = useRef(null);

    useEffect(() => {
        const sincronizar = () => {
            const salva = lerSessaoSalva();
            setSessao(anterior => anterior.token === salva.token &&
                anterior.usuario?.id === salva.usuario?.id ? anterior : salva);
        };
        const entreAbas = (evento) => {
            if (["token", "usuario", "adminUltimaAtividade", null].includes(evento.key)) sincronizar();
        };
        const aoVoltar = () => {
            if (document.visibilityState === "visible") sincronizar();
        };
        window.addEventListener(EVENTO_SESSAO_ALTERADA, sincronizar);
        window.addEventListener("storage", entreAbas);
        window.addEventListener("focus", sincronizar);
        document.addEventListener("visibilitychange", aoVoltar);
        return () => {
            window.removeEventListener(EVENTO_SESSAO_ALTERADA, sincronizar);
            window.removeEventListener("storage", entreAbas);
            window.removeEventListener("focus", sincronizar);
            document.removeEventListener("visibilitychange", aoVoltar);
        };
    }, []);

    useEffect(() => {
        if (!sessao.token) return undefined;
        let desmontado = false;
        const sincronizar = () => setSessao(lerSessaoSalva());
        const renovarSeNecessario = () => {
            const atual = lerSessaoSalva();
            if (!atual.token || !deveRenovarToken(atual.token) || renovando.current) return;
            const tokenAntigo = atual.token;
            const requisicao = api.post("/auth/renovar", null, { timeout: 15000 })
                .then(({ data }) => {
                    if (!desmontado && data?.token) salvarSessao(data.token, atual.usuario, tokenAntigo);
                })
                .catch(() => { /* Mantém sessão atual em erros de rede, tenta novamente na próxima atividade. */ })
                .finally(() => { if (renovando.current === requisicao) renovando.current = null; });
            renovando.current = requisicao;
        };
        const atividade = () => {
            registrarAtividadeAdmin();
            renovarSeNecessario();
        };
        const verificar = () => {
            sincronizar();
            renovarSeNecessario();
        };
        // Apenas ações humanas estendem a inatividade: requests, WebSocket e timers não contam.
        for (const evento of ["pointermove", "pointerdown", "keydown", "touchstart", "wheel"]) {
            document.addEventListener(evento, atividade, { passive: true });
        }
        window.addEventListener(EVENTO_ATIVIDADE_ADMIN, renovarSeNecessario);
        window.addEventListener("focus", verificar);
        const intervalo = window.setInterval(verificar, 60_000);
        renovarSeNecessario();
        return () => {
            desmontado = true;
            window.clearInterval(intervalo);
            window.removeEventListener("focus", verificar);
            window.removeEventListener(EVENTO_ATIVIDADE_ADMIN, renovarSeNecessario);
            for (const evento of ["pointermove", "pointerdown", "keydown", "touchstart", "wheel"]) {
                document.removeEventListener(evento, atividade);
            }
        };
    }, [sessao.token]);

    async function login(usuarioLogin, senha) {
        const response = await api.post("/auth/login", { usuario: usuarioLogin.trim(), senha }, { timeout: 15000 });
        const { token, usuario } = response.data;
        salvarSessao(token, usuario);
        setSessao({ token, usuario });
        return response.data;
    }

    function logout() {
        limparSessao();
        setSessao({ token: null, usuario: null });
    }

    return (
        <AuthContext.Provider value={{
            usuario: sessao.usuario,
            token: sessao.token,
            autenticado: Boolean(sessao.token && sessao.usuario),
            login, logout,
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
