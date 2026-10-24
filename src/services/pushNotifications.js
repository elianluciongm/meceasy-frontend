import clienteApi from "./clienteApi";

function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    const rawData = window.atob(base64);
    return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

export function suporteNotificacoes() {
    return (
        typeof window !== "undefined" &&
        "Notification" in window &&
        "serviceWorker" in navigator &&
        "PushManager" in window
    );
}

export async function obterEstadoNotificacoes() {
    if (!suporteNotificacoes()) return "unsupported";
    return Notification.permission;
}

export async function ativarNotificacoes() {
    if (!suporteNotificacoes()) {
        throw new Error("Este navegador não oferece suporte a notificações push.");
    }

    const permission = Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();

    if (permission !== "granted") {
        if (permission === "denied") {
            throw new Error("As notificações foram bloqueadas. Libere as notificações do MecEasy nas configurações do navegador.");
        }

        throw new Error("A permissão para notificações não foi concedida.");
    }

    const registration = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
    });

    await navigator.serviceWorker.ready;

    const { data } = await clienteApi.get("/portal-cliente/push/vapid-public-key");

    if (!data?.publicKey) {
        throw new Error("A chave pública de notificações não está configurada no servidor.");
    }

    const chaveAtual = urlBase64ToUint8Array(data.publicKey);
    let subscription = await registration.pushManager.getSubscription();

    // Chaves trocadas na VPS exigem uma nova assinatura no navegador.
    if (subscription) {
        const anterior = subscription.options?.applicationServerKey;
        const bytes = anterior ? new Uint8Array(anterior) : null;
        const mesmaChave = bytes && bytes.length === chaveAtual.length &&
            bytes.every((byte, i) => byte === chaveAtual[i]);
        if (!mesmaChave) {
            await subscription.unsubscribe();
            subscription = null;
        }
    }

    if (!subscription) {
        subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: chaveAtual,
        });
    }

    await clienteApi.post("/portal-cliente/push/subscribe", {
        subscription: subscription.toJSON(),
    });

    return subscription;
}

export async function sincronizarNotificacoesJaPermitidas() {
    if (!suporteNotificacoes() || Notification.permission !== "granted") {
        return null;
    }

    return ativarNotificacoes();
}

export async function desativarNotificacoes() {
    if (!suporteNotificacoes()) return;

    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = registration
        ? await registration.pushManager.getSubscription()
        : null;

    if (subscription) {
        try {
            await clienteApi.delete("/portal-cliente/push/subscribe", {
                data: { endpoint: subscription.endpoint },
            });
        } finally {
            await subscription.unsubscribe();
        }
    }
}
