import { useState } from "react";
import { useNavigate } from "react-router-dom";
import clienteApi from "../../services/clienteApi";
import logo from "../../assets/logo.png";

function ClienteLogin() {
    const navigate = useNavigate();

    const [cpfCnpj, setCpfCnpj] = useState("");
    const [erro, setErro] = useState("");
    const [carregando, setCarregando] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();

        try {
            setCarregando(true);
            setErro("");

            if (!cpfCnpj) {
                setErro("Informe seu CPF ou CNPJ.");
                return;
            }

            const response = await clienteApi.post("/portal-cliente/login", {
                cpf_cnpj: cpfCnpj,
            });

            localStorage.setItem("clienteToken", response.data.token);
            localStorage.setItem("clienteDados", JSON.stringify(response.data.cliente));

            navigate("/cliente/area");
        } catch (error) {
            setErro(
                error.response?.data?.mensagem ||
                "Erro ao acessar área do cliente."
            );
        } finally {
            setCarregando(false);
        }
    }

    return (
        <div className="cliente-login-page">
            <div className="cliente-login-card">
                <div className="text-center mb-4">
                    <img src={logo} alt="MecEasy" className="cliente-login-logo" />

                    <h2>Área do Cliente</h2>
                    <p>Acompanhe seus veículos e ordens de serviço.</p>
                </div>

                {erro && (
                    <div className="alert alert-danger" role="alert">
                        {erro}
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <div className="mb-3">
                        <label className="form-label">CPF/CNPJ</label>
                        <input
                            type="text"
                            className="form-control"
                            value={cpfCnpj}
                            onChange={(e) => setCpfCnpj(e.target.value)}
                            placeholder="Digite seu CPF ou CNPJ"
                        />
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary w-100"
                        disabled={carregando}
                    >
                        {carregando ? "Acessando..." : "Acessar minha área"}
                    </button>
                </form>
            </div>
        </div>
    );
}

export default ClienteLogin;