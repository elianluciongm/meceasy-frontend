import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "../pages/Login/Login";
import Dashboard from "../pages/Dashboard/Dashboard";

import Clientes from "../pages/Clientes/Clientes";
import Veiculos from "../pages/Veiculos/Veiculos";
import VeiculoCliente from "../pages/VeiculoCliente/VeiculoCliente";
import OrdensServico from "../pages/OrdensServico/OrdensServico";
import Pecas from "../pages/Pecas/Pecas";
import Usuarios from "../pages/Usuarios/Usuarios";

import ClienteLogin from "../pages/ClientePortal/ClienteLogin";
import ClienteArea from "../pages/ClientePortal/ClienteArea";

import PrivateRoute from "./PrivateRoute";
import AdminLayout from "../layouts/AdminLayout";

function AppRoutes() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />

                <Route path="/login" element={<Login />} />

                <Route path="/cliente/login" element={<ClienteLogin />} />
                <Route path="/cliente/area" element={<ClienteArea />} />

                <Route
                    element={
                        <PrivateRoute>
                            <AdminLayout />
                        </PrivateRoute>
                    }
                >
                    <Route path="/dashboard" element={<Dashboard />} />

                    <Route path="/clientes" element={<Clientes />} />

                    <Route path="/veiculos" element={<Veiculos />} />

                    <Route path="/veiculo-cliente" element={<VeiculoCliente />} />

                    <Route path="/ordens-servico" element={<OrdensServico />} />

                    <Route path="/pecas" element={<Pecas />} />

                    <Route path="/usuarios" element={<Usuarios />} />
                </Route>

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

export default AppRoutes;