import axios from "axios";

const baseURL = "https://api.meceasy.com.br";
const clienteApi = axios.create({ baseURL });
let migracaoEmAndamento = null;

// Converte silenciosamente o JWT antigo (7 dias) para uma sessão revogável,
// sem enviar vários pedidos de conversão em requisições simultâneas.
export async function garantirSessaoCliente() {
    const antigo = localStorage.getItem("clienteToken");
    if (!antigo || antigo.startsWith("mc_")) return antigo;
    if (!migracaoEmAndamento) {
        const requisicao = axios.post(`${baseURL}/portal-cliente/sessao/atualizar`, {}, {
            headers: { Authorization: `Bearer ${antigo}` }, timeout: 15000,
        }).then(({ data }) => {
            if (data?.token && localStorage.getItem("clienteToken") === antigo) {
                localStorage.setItem("clienteToken", data.token);
            }
            return localStorage.getItem("clienteToken");
        }).finally(() => {
            if (migracaoEmAndamento === requisicao) migracaoEmAndamento = null;
        });
        migracaoEmAndamento = requisicao;
    }
    return migracaoEmAndamento;
}

clienteApi.interceptors.request.use(async (config) => {
    // No logout, usa sempre o token capturado no clique, não uma sessão
    // nova criada em outra aba enquanto a chamada aguardava resposta.
    if (config.tokenParaRevogar) {
        config.headers.Authorization = `Bearer ${config.tokenParaRevogar}`;
        return config;
    }
    const url = config.url?.split("?")[0];
    const publica = url === "/portal-cliente/login" || url === "/portal-cliente/verificar-codigo";
    if (publica) {
        delete config.headers.Authorization;
        return config;
    }
    const token = await garantirSessaoCliente();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

export default clienteApi;
