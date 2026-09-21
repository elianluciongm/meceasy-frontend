import axios from "axios";

const clienteApi = axios.create({
    baseURL: "https://api.meceasy.com.br",
});

clienteApi.interceptors.request.use((config) => {
    const token = localStorage.getItem("clienteToken");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

export default clienteApi;