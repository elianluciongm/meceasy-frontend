import { createContext, useContext, useState } from "react";
import api from "../services/api";

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [usuario, setUsuario] = useState(() => {
        const usuarioSalvo = localStorage.getItem("usuario");

        if (usuarioSalvo) {
            return JSON.parse(usuarioSalvo);
        }

        return null;
    });

    const [token, setToken] = useState(() => {
        return localStorage.getItem("token");
    });

    async function login(usuarioLogin, senha) {
        const response = await api.post("/auth/login", {
            usuario: usuarioLogin,
            senha,
        });

        const { token, usuario } = response.data;

        localStorage.setItem("token", token);
        localStorage.setItem("usuario", JSON.stringify(usuario));

        setToken(token);
        setUsuario(usuario);

        return response.data;
    }

    function logout() {
        localStorage.removeItem("token");
        localStorage.removeItem("usuario");

        setToken(null);
        setUsuario(null);
    }

    const autenticado = !!token;

    return (
        <AuthContext.Provider
            value={{
                usuario,
                token,
                autenticado,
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