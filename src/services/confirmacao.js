import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";

export async function confirmarExclusao({
    titulo = "Confirmar exclusão",
    mensagem = "Deseja realmente excluir este registro?",
    confirmarTexto = "Excluir",
} = {}) {
    const resultado = await Swal.fire({
        title: titulo,
        text: mensagem,
        showCancelButton: true,
        confirmButtonText: confirmarTexto,
        cancelButtonText: "Cancelar",
        reverseButtons: true,
        focusCancel: true,
        buttonsStyling: false,
        customClass: {
            container: "me-confirm-container",
            popup: "me-confirm-popup",
            title: "me-confirm-title",
            htmlContainer: "me-confirm-text",
            actions: "me-confirm-actions",
            confirmButton: "btn btn-danger",
            cancelButton: "btn btn-outline-secondary",
        },
    });

    return resultado.isConfirmed;
}

// Avisos de operação (ex.: peça com estoque, vínculo que impede exclusão).
// Mantém o motivo visível perto da ação, sem inserir erro no topo da página.
export async function avisarErroOperacao({
    titulo = "Não foi possível concluir",
    mensagem = "Verifique os dados e tente novamente.",
} = {}) {
    await Swal.fire({
        title: titulo,
        text: String(mensagem),
        icon: "info",
        confirmButtonText: "Entendi",
        buttonsStyling: false,
        customClass: {
            container: "me-confirm-container",
            popup: "me-confirm-popup me-operation-warning",
            title: "me-confirm-title",
            htmlContainer: "me-confirm-text",
            actions: "me-confirm-actions",
            confirmButton: "btn btn-primary",
        },
    });
}
