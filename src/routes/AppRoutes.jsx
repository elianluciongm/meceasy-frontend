import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "../pages/Login/Login";
import Dashboard from "../pages/Dashboard/Dashboard";
import Clientes from "../pages/Clientes/Clientes";
import Veiculos from "../pages/Veiculos/Veiculos";
import VeiculoCliente from "../pages/VeiculoCliente/VeiculoCliente";
import OrdensServico from "../pages/OrdensServico/OrdensServico";
import Pecas from "../pages/Pecas/Pecas";
import Servicos from "../pages/Servicos/Servicos";
import Usuarios from "../pages/Usuarios/Usuarios";
import Logs from "../pages/Logs/Logs";
import ClienteLogin from "../pages/ClientePortal/ClienteLogin";
import ClienteArea from "../pages/ClientePortal/ClienteArea";
import OrcamentoPorLink from "../pages/ClientePortal/OrcamentoPorLink";
import PrivateRoute from "./PrivateRoute";
import AdminLayout from "../layouts/AdminLayout";

const INTERNOS = ["ADMINISTRADOR", "GERENTE", "MECANICO"];
const ADMIN_GERENTE = ["ADMINISTRADOR", "GERENTE"];

function proteger(elemento, perfis) {
    return <PrivateRoute perfis={perfis}>{elemento}</PrivateRoute>;
}

function AppRoutes() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/login" element={<Login />} />
                <Route path="/cliente/login" element={<ClienteLogin />} />
                <Route path="/cliente/area" element={<ClienteArea />} />
                <Route path="/orcamento/avaliar" element={<OrcamentoPorLink />} />
                <Route path="/o" element={<OrcamentoPorLink />} />

                <Route element={<PrivateRoute><AdminLayout /></PrivateRoute>}>
                    <Route path="/dashboard" element={proteger(<Dashboard />, INTERNOS)} />
                    <Route path="/clientes" element={proteger(<Clientes />, INTERNOS)} />
                    <Route path="/veiculos" element={proteger(<Veiculos />, INTERNOS)} />
                    <Route path="/veiculo-cliente" element={proteger(<VeiculoCliente />, INTERNOS)} />
                    <Route path="/ordens-servico" element={proteger(<OrdensServico />, INTERNOS)} />
                    <Route path="/pecas" element={proteger(<Pecas />, INTERNOS)} />
                    <Route path="/servicos" element={proteger(<Servicos />, INTERNOS)} />
                    <Route path="/logs" element={proteger(<Logs />, ADMIN_GERENTE)} />
                    <Route path="/usuarios" element={proteger(<Usuarios />, ["ADMINISTRADOR"])} />
                </Route>

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

export default AppRoutes;
