import { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api";
import {
    EVENTO_SESSAO_ALTERADA,
    lerSessaoSalva,
    limparSessao,
    salvarSessao,
    tempoAteExpiracao,
} from "../services/authSession";

const AuthContext = createContext();

export function AuthProvider({ children }) {
    // Valida o JWT ANTES de renderizar as rotas: não abre o painel com token vencido.
    const [sessao, setSessao] = useState(lerSessaoSalva);

    useEffect(() => {
        const sincronizar = () => setSessao(lerSessaoSalva());
        const sincronizarAbas = (event) => {
            if (event.key === "token" || event.key === "usuario" || event.key === null) {
                sincronizar();
            }
        };
        const sincronizarAoVoltar = () => {
            if (document.visibilityState === "visible") sincronizar();
        };

        window.addEventListener(EVENTO_SESSAO_ALTERADA, sincronizar);
        window.addEventListener("storage", sincronizarAbas);
        window.addEventListener("focus", sincronizar);
        document.addEventListener("visibilitychange", sincronizarAoVoltar);
        return () => {
            window.removeEventListener(EVENTO_SESSAO_ALTERADA, sincronizar);
            window.removeEventListener("storage", sincronizarAbas);
            window.removeEventListener("focus", sincronizar);
            document.removeEventListener("visibilitychange", sincronizarAoVoltar);
        };
    }, []);

    useEffect(() => {
        if (!sessao.token) return undefined;
        // Também encerra a sessão quando a aba permanece aberta por várias horas.
        const timeout = window.setTimeout(() => limparSessao(sessao.token), tempoAteExpiracao(sessao.token));
        return () => window.clearTimeout(timeout);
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
        <AuthContext.Provider
            value={{
                usuario: sessao.usuario,
                token: sessao.token,
                autenticado: Boolean(sessao.token && sessao.usuario),
                login,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
