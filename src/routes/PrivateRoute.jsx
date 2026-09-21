import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function PrivateRoute({ children, perfis }) {
    const { autenticado, usuario } = useAuth();

    if (!autenticado) {
        return <Navigate to="/login" replace />;
    }

    if (Array.isArray(perfis) && perfis.length > 0 && !perfis.includes(usuario?.perfil)) {
        return <Navigate to={usuario?.perfil === "MECANICO" ? "/ordens-servico" : "/dashboard"} replace />;
    }

    return children;
}

export default PrivateRoute;
