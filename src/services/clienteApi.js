import axios from "axios";

const clienteApi = axios.create({
    baseURL: "http://localhost:3000",
});

clienteApi.interceptors.request.use((config) => {
    const token = localStorage.getItem("clienteToken");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

export default clienteApi;