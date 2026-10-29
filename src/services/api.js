import axios from "axios";
import { limparSessao, tokenExpirado, tratarFalhaAutenticacao, adminInativo } from "./authSession";

const api = axios.create({
    baseURL: "https://api.meceasy.com.br",
});

api.interceptors.request.use((config) => {
    // Um login com senha errada pode retornar 401; isso não significa que outra
    // sessão deva ser encerrada. Nunca envia um JWT antigo na rota pública de login.
    if (config.url?.split("?")[0] === "/auth/login") {
        delete config.headers.Authorization;
        return config;
    }

    const token = localStorage.getItem("token");
    if (token) {
        if (tokenExpirado(token) || adminInativo(token)) {
            limparSessao(token);
            return Promise.reject(new axios.CanceledError("Sessão expirada. Faça login novamente."));
        }
        config.headers.Authorization = `Bearer ${token}`;
        config.tokenDaRequisicao = token;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        // Só limpa o token enviado por ESTA requisição, impedindo que uma
        // resposta atrasada (401) desconecte o usuário após um novo login.
        tratarFalhaAutenticacao(error.response?.status, error.config?.tokenDaRequisicao);
        return Promise.reject(error);
    }
);

export default api;
