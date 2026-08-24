import { useState } from "react";
import { useNavigate } from "react-router-dom";
import clienteApi from "../../services/clienteApi";
import logo from "../../assets/logo.png";
import logo2 from "../../assets/logo2.png";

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
            localStorage.setItem(
                "clienteDados",
                JSON.stringify(response.data.cliente)
            );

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
            {/* elementos decorativos */}
            <div className="cliente-login-shape cliente-login-shape-one"></div>
            <div className="cliente-login-shape cliente-login-shape-two"></div>

            <div className="cliente-login-wrapper">

                {/* LADO ESQUERDO */}
                <div className="cliente-login-info">
                    <div className="cliente-login-logo-box">
                        <img
                            src={logo}
                            alt="MecEasy"
                            className="cliente-login-logo"
                        />
                    </div>

                    <span className="cliente-login-eyebrow">
                        Portal do cliente
                    </span>

                    <h1>
                        Acompanhe seu veículo de forma simples e transparente.
                    </h1>

                    <div className="cliente-login-features">
                        <div className="cliente-login-feature">
                            <div className="cliente-login-feature-icon">
                                <i className="bi bi-car-front-fill"></i>
                            </div>

                            <div>
                                <strong>Seus veículos</strong>
                                <span>
                                    Consulte os veículos vinculados ao seu cadastro.
                                </span>
                            </div>
                        </div>

                        <div className="cliente-login-feature">
                            <div className="cliente-login-feature-icon">
                                <i className="bi bi-clipboard-check-fill"></i>
                            </div>

                            <div>
                                <strong>Ordens de serviço</strong>
                                <span>
                                    Acompanhe serviços e andamento da sua OS.
                                </span>
                            </div>
                        </div>

                        <div className="cliente-login-feature">
                            <div className="cliente-login-feature-icon">
                                <i className="bi bi-shield-check"></i>
                            </div>

                            <div>
                                <strong>Vistoria e orçamento</strong>
                                <span>
                                    Visualize fotos e responda aos orçamentos.
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* CARD LOGIN */}
                <div className="cliente-login-card">
                    <div className="cliente-login-card-header">
                        <span className="cliente-login-badge">
                            <i className="bi bi-person-check"></i>
                            Acesso do cliente
                        </span>

                        <h2>Área do Cliente</h2>

                        <p>
                            Informe seu CPF ou CNPJ para acessar suas informações.
                        </p>
                    </div>

                    {erro && (
                        <div
                            className="alert alert-danger cliente-login-alert"
                            role="alert"
                        >
                            <i className="bi bi-exclamation-triangle-fill"></i>
                            <span>{erro}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div className="cliente-login-field">
                            <label htmlFor="cpfCnpj">
                                CPF ou CNPJ
                            </label>

                            <div className="cliente-login-input-group">
                                <i className="bi bi-person-vcard"></i>

                                <input
                                    id="cpfCnpj"
                                    type="text"
                                    value={cpfCnpj}
                                    onChange={(e) =>
                                        setCpfCnpj(e.target.value)
                                    }
                                    placeholder="Digite seu CPF ou CNPJ"
                                    autoComplete="off"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="cliente-login-button"
                            disabled={carregando}
                        >
                            {carregando ? (
                                <>
                                    <span className="spinner-border spinner-border-sm"></span>
                                    Acessando...
                                </>
                            ) : (
                                <>
                                    Acessar minha área
                                    <i className="bi bi-arrow-right"></i>
                                </>
                            )}
                        </button>
                    </form>

                    <div className="cliente-login-security">
                        <i className="bi bi-shield-lock-fill"></i>

                        <div>
                            <strong>Acesso seguro</strong>
                            <span>
                                Seus dados são utilizados apenas para identificação.
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default ClienteLogin;