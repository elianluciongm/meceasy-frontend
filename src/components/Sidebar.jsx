import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/logo.png";

function Sidebar() {
    const navigate = useNavigate();
    const { usuario, logout } = useAuth();
    const perfil = usuario?.perfil;
    const podeVerLogs = ["ADMINISTRADOR", "GERENTE"].includes(perfil);

    function handleLogout() {
        logout();
        navigate("/login");
    }

    return (
        <aside className="sidebar">
            <div className="sidebar-brand">
                <img src={logo} alt="Logo MecEasy" className="sidebar-logo" />
            </div>

            <nav className="sidebar-nav">
                <NavLink to="/dashboard" className="sidebar-link">
                    <i className="bi bi-speedometer2"></i> Dashboard
                </NavLink>

                <NavLink to="/clientes" className="sidebar-link">
                    <i className="bi bi-people"></i> Clientes
                </NavLink>

                <NavLink to="/veiculos" className="sidebar-link">
                    <i className="bi bi-car-front"></i> Veículos
                </NavLink>

                <NavLink to="/ordens-servico" className="sidebar-link">
                    <i className="bi bi-clipboard-check"></i> Ordens de Serviço
                </NavLink>
                <NavLink to="/pecas" className="sidebar-link">
                    <i className="bi bi-box-seam"></i> Peças / Estoque
                </NavLink>
                <NavLink to="/servicos" className="sidebar-link">
                    <i className="bi bi-tools"></i> Serviços
                </NavLink>

                {podeVerLogs && (
                    <NavLink to="/logs" className="sidebar-link">
                        <i className="bi bi-journal-text"></i> Logs
                    </NavLink>
                )}

                {perfil === "ADMINISTRADOR" && (
                    <NavLink to="/usuarios" className="sidebar-link">
                        <i className="bi bi-person-gear"></i> Usuários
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
                <button className="btn-logout" onClick={handleLogout}>
                    <i className="bi bi-box-arrow-right"></i> Sair
                </button>
            </div>
        </aside>
    );
}

export default Sidebar;
