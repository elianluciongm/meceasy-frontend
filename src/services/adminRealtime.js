import { useEffect, useRef } from "react";

export const EVENTO_DADOS_ALTERADOS = "meceasy:dados-alterados";

export function avisarAtualizacaoPainel(detalhes) {
    window.dispatchEvent(new CustomEvent(EVENTO_DADOS_ALTERADOS, { detail: detalhes }));
}

// The callback is kept current without reconnecting or adding multiple listeners on rerender.
export function useAtualizacaoTempoReal(recursos, atualizar) {
    const atualizarRef = useRef(atualizar);
    atualizarRef.current = atualizar;
    const chave = recursos.join("|");

    useEffect(() => {
        const aceitos = new Set(chave.split("|"));
        let pendente = null;
        const aoReceber = (event) => {
            const recurso = event.detail?.recurso;
            if (recurso !== "todos" && !aceitos.has("todos") && !aceitos.has(recurso)) return;
            window.clearTimeout(pendente);
            // Bundles related events in one GET burst (e.g. new vehicle plus new ownership).
            pendente = window.setTimeout(() => atualizarRef.current(), 120);
        };
        window.addEventListener(EVENTO_DADOS_ALTERADOS, aoReceber);
        return () => {
            window.clearTimeout(pendente);
            window.removeEventListener(EVENTO_DADOS_ALTERADOS, aoReceber);
        };
    }, [chave]);
}
