import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/logo.png";

function Sidebar() {
    const navigate = useNavigate();
    const location = useLocation();
    const { usuario, logout } = useAuth();
    const [menuAberto, setMenuAberto] = useState(false);
    const perfil = usuario?.perfil;
    const podeVerLogs = ["ADMINISTRADOR", "GERENTE"].includes(perfil);

    useEffect(() => {
        // Fecha automaticamente depois que um módulo é escolhido.
        setMenuAberto(false);
    }, [location.pathname]);

    useEffect(() => {
        if (!menuAberto) return undefined;
        const overflowAnterior = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const fecharComEscape = (event) => {
            if (event.key === "Escape") setMenuAberto(false);
        };
        const media = window.matchMedia("(max-width: 768px)");
        const fecharAoAmpliar = () => {
            if (!media.matches) setMenuAberto(false);
        };
        window.addEventListener("keydown", fecharComEscape);
        media.addEventListener("change", fecharAoAmpliar);
        return () => {
            document.body.style.overflow = overflowAnterior;
            window.removeEventListener("keydown", fecharComEscape);
            media.removeEventListener("change", fecharAoAmpliar);
        };
    }, [menuAberto]);

    function handleLogout() {
        setMenuAberto(false);
        logout();
        navigate("/login", { replace: true });
    }

    return (
        <>
            <header className="mobile-navigation-bar">
                <button
                    type="button"
                    className="mobile-navigation-toggle"
                    aria-label="Abrir menu de módulos"
                    aria-controls="app-sidebar"
                    aria-expanded={menuAberto}
                    onClick={() => setMenuAberto(true)}
                >
                    <i className="bi bi-list" aria-hidden="true" />
                </button>
                <img src={logo} alt="MecEasy" className="mobile-navigation-logo" />
                <span className="mobile-navigation-title">Módulos</span>
            </header>

            {menuAberto && (
                <button
                    type="button"
                    className="sidebar-backdrop"
                    aria-label="Fechar menu de módulos"
                    onClick={() => setMenuAberto(false)}
                />
            )}

            <aside className={`sidebar${menuAberto ? " sidebar--open" : ""}`} id="app-sidebar" aria-label="Menu de módulos">
                <div className="sidebar-brand">
                    <img src={logo} alt="Logo MecEasy" className="sidebar-logo" />
                    <button
                        type="button"
                        className="sidebar-close"
                        aria-label="Fechar menu de módulos"
                        onClick={() => setMenuAberto(false)}
                    >
                        <i className="bi bi-x-lg" aria-hidden="true" />
                    </button>
                </div>

                <nav className="sidebar-nav" aria-label="Módulos disponíveis">
                    <NavLink to="/dashboard" className="sidebar-link" onClick={() => setMenuAberto(false)}>
                        <i className="bi bi-speedometer2" /> Dashboard
                    </NavLink>
                    <NavLink to="/clientes" className="sidebar-link" onClick={() => setMenuAberto(false)}>
                        <i className="bi bi-people" /> Clientes
                    </NavLink>
                    <NavLink to="/veiculos" className="sidebar-link" onClick={() => setMenuAberto(false)}>
                        <i className="bi bi-car-front" /> Veículos
                    </NavLink>
                    <NavLink to="/ordens-servico" className="sidebar-link" onClick={() => setMenuAberto(false)}>
                        <i className="bi bi-clipboard-check" /> Ordens de Serviço
                    </NavLink>
                    <NavLink to="/pecas" className="sidebar-link" onClick={() => setMenuAberto(false)}>
                        <i className="bi bi-box-seam" /> Peças / Estoque
                    </NavLink>
                    <NavLink to="/servicos" className="sidebar-link" onClick={() => setMenuAberto(false)}>
                        <i className="bi bi-tools" /> Serviços
                    </NavLink>
                    {podeVerLogs && (
                        <NavLink to="/logs" className="sidebar-link" onClick={() => setMenuAberto(false)}>
                            <i className="bi bi-journal-text" /> Logs
                        </NavLink>
                    )}
                    {perfil === "ADMINISTRADOR" && (
                        <NavLink to="/usuarios" className="sidebar-link" onClick={() => setMenuAberto(false)}>
                            <i className="bi bi-person-gear" /> Usuários
                        </NavLink>
                    )}
                </nav>

                <div className="sidebar-footer">
                    <div className="user-box">
                        <div className="user-avatar">{usuario?.nome?.charAt(0) || "U"}</div>
                        <div>
                            <strong>{usuario?.nome}</strong>
                            <span>{usuario?.perfil}</span>
                        </div>
                    </div>
                    <button type="button" className="btn-logout" onClick={handleLogout}>
                        <i className="bi bi-box-arrow-right" /> Sair
                    </button>
                </div>
            </aside>
        </>
    );
}

export default Sidebar;
