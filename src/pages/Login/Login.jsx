import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import logo from "../../assets/logo.png";

function Login() {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [usuarioLogin, setUsuarioLogin] = useState("");
    const [senha, setSenha] = useState("");
    const [mostrarSenha, setMostrarSenha] = useState(false);
    const [erro, setErro] = useState("");
    const [carregando, setCarregando] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();
        if (carregando) return;

        setErro("");
        setCarregando(true);

        try {
            const resultado = await login(usuarioLogin, senha);
            navigate(resultado.usuario?.perfil === "MECANICO" ? "/ordens-servico" : "/dashboard");
        } catch (error) {
            const codigo = error.code;
            const mensagemServidor = error.response?.data?.mensagem;
            if (codigo === "ECONNABORTED" || codigo === "ETIMEDOUT") {
                setErro("O servidor demorou para responder. Verifique a conexão e tente entrar novamente.");
            } else if (!error.response) {
                setErro("Não foi possível conectar ao MecEasy. Confira sua internet e tente novamente.");
            } else if (error.response.status === 429) {
                setErro("Muitas tentativas de acesso. Aguarde um pouco antes de tentar novamente.");
            } else if (error.response.status >= 500) {
                setErro("O MecEasy está com dificuldade para responder. Tente novamente em instantes.");
            } else {
                setErro(mensagemServidor || "Não foi possível entrar. Confira usuário e senha.");
            }
        } finally {
            setCarregando(false);
        }
    }

    return (
        <div className="login-page">
            <div className="login-background-shape shape-one"></div>
            <div className="login-background-shape shape-two"></div>

            <div className="login-wrapper">
                <div className="login-info">
                    <div className="login-logo-box">
                        <img src={logo} alt="MecEasy" className="login-logo" />
                        <span className="login-mobile-brand" aria-hidden="true">
                            <span>Mec</span>Easy
                        </span>
                    </div>

                    <h1>Gestão de oficina simples, rápida e profissional.</h1>

                    <p>
                        Controle clientes, veículos, ordens de serviço, peças e status de
                        atendimento em um único painel.
                    </p>

                    <div className="login-features">
                        <div className="login-feature-item">
                            <i className="bi bi-check-circle-fill"></i>
                            <span>Controle de ordens de serviço</span>
                        </div>

                        <div className="login-feature-item">
                            <i className="bi bi-check-circle-fill"></i>
                            <span>Clientes e veículos vinculados</span>
                        </div>

                        <div className="login-feature-item">
                            <i className="bi bi-check-circle-fill"></i>
                            <span>Estoque e dashboard em tempo real</span>
                        </div>
                    </div>
                </div>

                <div className="login-card">
                    <div className="login-card-header">
                        <span className="login-badge">Acesso restrito</span>
                        <h2>Entrar no sistema</h2>
                        <p>Informe suas credenciais para acessar o MecEasy.</p>
                    </div>

                    {erro && (
                        <div className="alert alert-danger login-alert" role="alert">
                            <i className="bi bi-exclamation-triangle me-2"></i>
                            {erro}
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div className="login-field">
                            <label>Usuário</label>

                            <div className="login-input-group">
                                <i className="bi bi-person"></i>

                                <input
                                    type="text"
                                    value={usuarioLogin}
                                    onChange={(e) => setUsuarioLogin(e.target.value)}
                                    placeholder="Digite seu usuário"
                                    autoComplete="username"
                                    required
                                />
                            </div>
                        </div>

                        <div className="login-field">
                            <label>Senha</label>

                            <div className="login-input-group">
                                <i className="bi bi-lock"></i>

                                <input
                                    type={mostrarSenha ? "text" : "password"}
                                    value={senha}
                                    onChange={(e) => setSenha(e.target.value)}
                                    placeholder="Digite sua senha"
                                    autoComplete="current-password"
                                    required
                                />

                                <button
                                    type="button"
                                    className="login-password-toggle"
                                    onClick={() => setMostrarSenha((visivel) => !visivel)}
                                    aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                                    aria-pressed={mostrarSenha}
                                    title={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                                >
                                    <i
                                        className={
                                            mostrarSenha ? "bi bi-eye-slash" : "bi bi-eye"
                                        }
                                    ></i>
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="login-button"
                            disabled={carregando}
                        >
                            {carregando ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2"></span>
                                    Entrando...
                                </>
                            ) : (
                                <>
                                    Entrar
                                    <i className="bi bi-arrow-right ms-2"></i>
                                </>
                            )}
                        </button>
                    </form>

                    <div className="login-footer-text">
                        <i className="bi bi-shield-lock"></i>
                        Ambiente seguro para usuários autorizados.
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Login;