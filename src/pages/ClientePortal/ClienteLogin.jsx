import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import clienteApi from "../../services/clienteApi";
import logo from "../../assets/logo.png";

function ClienteLogin() {
    const navigate = useNavigate();

    const [cpfCnpj, setCpfCnpj] = useState("");
    const [codigo, setCodigo] = useState("");
    const [etapa, setEtapa] = useState("DOCUMENTO");
    const [emailMascarado, setEmailMascarado] = useState("");
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");
    const [carregando, setCarregando] = useState(false);
    const [reenviando, setReenviando] = useState(false);
    const [verificandoSessao, setVerificandoSessao] = useState(Boolean(localStorage.getItem("clienteToken")));

    useEffect(() => {
        // Um cliente que já confirmou seu código não precisa repeti-lo ao voltar ao site.
        if (!localStorage.getItem("clienteToken")) return;
        let ativo = true;
        clienteApi.get("/portal-cliente/minha-area")
            .then(() => { if (ativo) navigate("/cliente/area", { replace: true }); })
            .catch((error) => {
                if (!ativo) return;
                if ([401, 403, 404].includes(error.response?.status)) {
                    localStorage.removeItem("clienteToken");
                    localStorage.removeItem("clienteDados");
                } else {
                    setErro("Não foi possível verificar seu acesso. Confira sua conexão e tente novamente.");
                }
            })
            .finally(() => { if (ativo) setVerificandoSessao(false); });
        return () => { ativo = false; };
    }, [navigate]);

    async function solicitarCodigo(e) {
        e.preventDefault();

        if (!cpfCnpj.trim()) {
            setErro("Informe seu CPF ou CNPJ.");
            return;
        }

        try {
            setCarregando(true);
            setErro("");
            setSucesso("");

            const response = await clienteApi.post("/portal-cliente/login", {
                cpf_cnpj: cpfCnpj,
            });

            setEmailMascarado(response.data.cliente?.email_mascarado || "seu e-mail cadastrado");
            setEtapa("CODIGO");
            setSucesso(response.data.mensagem || "Código enviado para o seu e-mail.");
        } catch (error) {
            setErro(
                error.response?.data?.mensagem ||
                (error.response?.status === 404
                    ? "CPF/CNPJ não cadastrado no sistema."
                    : "Não foi possível enviar o código de verificação.")
            );
        } finally {
            setCarregando(false);
        }
    }

    async function verificarCodigo(e) {
        e.preventDefault();

        if (!/^\d{6}$/.test(codigo.trim())) {
            setErro("Informe o código de 6 dígitos recebido por e-mail.");
            return;
        }

        try {
            setCarregando(true);
            setErro("");
            setSucesso("");

            const response = await clienteApi.post("/portal-cliente/verificar-codigo", {
                cpf_cnpj: cpfCnpj,
                codigo: codigo.trim(),
            });

            localStorage.setItem("clienteToken", response.data.token);
            localStorage.setItem(
                "clienteDados",
                JSON.stringify(response.data.cliente)
            );

            navigate("/cliente/area", { replace: true });
        } catch (error) {
            setErro(
                error.response?.data?.mensagem ||
                "Não foi possível validar o código de verificação."
            );
        } finally {
            setCarregando(false);
        }
    }

    async function reenviarCodigo() {
        try {
            setReenviando(true);
            setErro("");
            setSucesso("");

            const response = await clienteApi.post("/portal-cliente/login", {
                cpf_cnpj: cpfCnpj,
            });

            setCodigo("");
            setEmailMascarado(response.data.cliente?.email_mascarado || emailMascarado);
            setSucesso("Um novo código foi enviado para o seu e-mail.");
        } catch (error) {
            setErro(
                error.response?.data?.mensagem ||
                "Não foi possível reenviar o código."
            );
        } finally {
            setReenviando(false);
        }
    }

    if (verificandoSessao) return <div className="cliente-login-page cliente-login-loading" role="status"><div className="spinner" /><p>Verificando seu acesso...</p></div>;

    return (
        <div className="cliente-login-page">
            <div className="cliente-login-shape cliente-login-shape-one"></div>
            <div className="cliente-login-shape cliente-login-shape-two"></div>

            <div className="cliente-login-wrapper">
                <div className="cliente-login-info">
                    <div className="cliente-login-logo-box">
                        <img src={logo} alt="MecEasy" className="cliente-login-logo" />
                    </div>

                    <span className="cliente-login-eyebrow">Portal do cliente</span>

                    <h1>Acompanhe seu veículo de forma simples e transparente.</h1>

                    <div className="cliente-login-features">
                        <div className="cliente-login-feature">
                            <div className="cliente-login-feature-icon">
                                <i className="bi bi-car-front-fill"></i>
                            </div>
                            <div>
                                <strong>Seus veículos</strong>
                                <span>Consulte os veículos vinculados ao seu cadastro.</span>
                            </div>
                        </div>

                        <div className="cliente-login-feature">
                            <div className="cliente-login-feature-icon">
                                <i className="bi bi-clipboard-check-fill"></i>
                            </div>
                            <div>
                                <strong>Ordens de serviço</strong>
                                <span>Acompanhe serviços e andamento da sua OS.</span>
                            </div>
                        </div>

                        <div className="cliente-login-feature">
                            <div className="cliente-login-feature-icon">
                                <i className="bi bi-shield-check"></i>
                            </div>
                            <div>
                                <strong>Acesso protegido</strong>
                                <span>Use um código temporário enviado para seu e-mail.</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="cliente-login-card">
                    <div className="cliente-login-card-header">
                        <span className="cliente-login-badge">
                            <i className="bi bi-person-check"></i>
                            Acesso do cliente
                        </span>

                        <h2>Área do Cliente</h2>

                        {etapa === "DOCUMENTO" ? (
                            <p>Informe seu CPF ou CNPJ para receber um código de acesso.</p>
                        ) : (
                            <p>
                                Digite o código enviado para <strong>{emailMascarado}</strong>.
                            </p>
                        )}
                    </div>

                    {erro && (
                        <div className="alert alert-danger cliente-login-alert" role="alert">
                            <i className="bi bi-exclamation-triangle-fill"></i>
                            <span>{erro}</span>
                        </div>
                    )}

                    {sucesso && (
                        <div className="alert alert-success cliente-login-alert" role="alert">
                            <i className="bi bi-check-circle-fill"></i>
                            <span>{sucesso}</span>
                        </div>
                    )}

                    {etapa === "DOCUMENTO" ? (
                        <form onSubmit={solicitarCodigo}>
                            <div className="cliente-login-field">
                                <label htmlFor="cpfCnpj">CPF ou CNPJ</label>
                                <div className="cliente-login-input-group">
                                    <i className="bi bi-person-vcard"></i>
                                    <input
                                        id="cpfCnpj"
                                        type="text"
                                        value={cpfCnpj}
                                        onChange={(e) => setCpfCnpj(e.target.value)}
                                        placeholder="Digite seu CPF ou CNPJ"
                                        autoComplete="username"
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
                                        Enviando código...
                                    </>
                                ) : (
                                    <>
                                        Receber código por e-mail
                                        <i className="bi bi-envelope-arrow-up"></i>
                                    </>
                                )}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={verificarCodigo}>
                            <div className="cliente-login-field">
                                <label htmlFor="codigo">Código de verificação</label>
                                <div className="cliente-login-input-group">
                                    <i className="bi bi-shield-lock"></i>
                                    <input
                                        id="codigo"
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={6}
                                        value={codigo}
                                        onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
                                        placeholder="000000"
                                        autoComplete="one-time-code"
                                    />
                                </div>
                                <small className="text-muted mt-2 d-block">
                                    O código é válido por 10 minutos e pode ser usado uma única vez.
                                </small>
                            </div>

                            <button
                                type="submit"
                                className="cliente-login-button"
                                disabled={carregando}
                            >
                                {carregando ? (
                                    <>
                                        <span className="spinner-border spinner-border-sm"></span>
                                        Validando...
                                    </>
                                ) : (
                                    <>
                                        Acessar minha área
                                        <i className="bi bi-arrow-right"></i>
                                    </>
                                )}
                            </button>

                            <div className="cliente-login-code-actions">
                                <button
                                    type="button"
                                    className="btn btn-link p-0"
                                    onClick={reenviarCodigo}
                                    disabled={reenviando}
                                >
                                    {reenviando ? "Enviando..." : "Reenviar código"}
                                </button>
                            </div>
                        </form>
                    )}

                    <div className="cliente-login-security">
                        <i className="bi bi-shield-lock-fill"></i>
                        <div>
                            <strong>Acesso protegido por código</strong>
                            <span>Após confirmar seu código, este dispositivo permanece conectado até você clicar em Sair. Em aparelhos compartilhados, encerre a sessão ao terminar.</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default ClienteLogin;
