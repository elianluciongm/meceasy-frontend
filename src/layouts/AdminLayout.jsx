import { useEffect } from "react";
import { io } from "socket.io-client";
import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import { limparSessao } from "../services/authSession";
import { avisarAtualizacaoPainel } from "../services/adminRealtime";
import "../styles/admin.css";

function AdminLayout() {
    const { token } = useAuth();

    useEffect(() => {
        if (!token) return undefined;
        const socket = io(api.defaults.baseURL, {
            auth: { token },
            transports: ["websocket", "polling"],
        });
        let jaConectou = false;

        socket.on("connect", () => {
            // On reconnect, replay state by GET: socket events during disconnect were lost.
            if (jaConectou) avisarAtualizacaoPainel({ recurso: "todos" });
            jaConectou = true;
        });
        socket.on("dados:alterados", avisarAtualizacaoPainel);
        socket.on("connect_error", (error) => {
            if (error.data?.code === "SESSAO_INVALIDA") limparSessao(token);
            else console.warn("Canal em tempo real temporariamente indisponível:", error.message);
        });
        return () => {
            socket.off("dados:alterados", avisarAtualizacaoPainel);
            socket.disconnect();
        };
    }, [token]);

    return (
        <div className="admin-layout">
            <Sidebar />
            <main className="admin-main">
                <section className="admin-content">
                    <Outlet />
                </section>
            </main>
        </div>
    );
}

export default AdminLayout;
