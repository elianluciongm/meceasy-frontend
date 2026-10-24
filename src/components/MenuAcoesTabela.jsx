import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Menu fora da tabela para não ser cortado por .table-responsive/overflow.
export default function MenuAcoesTabela({ identificacao, opcoes = [] }) {
    const [aberto, setAberto] = useState(false);
    const [posicao, setPosicao] = useState({ top: 0, left: 0 });
    const botaoRef = useRef(null);
    const menuRef = useRef(null);
    const idMenu = `meceasy-acoes-${String(identificacao).replace(/[^a-zA-Z0-9-]/g, '-')}`;

    useEffect(() => {
        if (!aberto) return undefined;
        const fecharFora = (event) => {
            if (botaoRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
            setAberto(false);
        };
        const fecharEscape = (event) => {
            if (event.key === "Escape") {
                setAberto(false);
                botaoRef.current?.focus();
            }
        };
        const fecharRolagem = () => setAberto(false);
        document.addEventListener("pointerdown", fecharFora);
        document.addEventListener("keydown", fecharEscape);
        window.addEventListener("scroll", fecharRolagem, true);
        window.addEventListener("resize", fecharRolagem);
        return () => {
            document.removeEventListener("pointerdown", fecharFora);
            document.removeEventListener("keydown", fecharEscape);
            window.removeEventListener("scroll", fecharRolagem, true);
            window.removeEventListener("resize", fecharRolagem);
        };
    }, [aberto]);

    const abrirOuFechar = () => {
        if (aberto) return setAberto(false);
        const r = botaoRef.current.getBoundingClientRect();
        const largura = 208;
        const alturaEstimada = opcoes.length * 46 + 12;
        setPosicao({
            top: r.bottom + alturaEstimada + 10 <= window.innerHeight ? r.bottom + 5 : Math.max(8, r.top - alturaEstimada - 5),
            left: Math.max(8, Math.min(r.right - largura, window.innerWidth - largura - 8)),
        });
        setAberto(true);
    };

    return <>
        <button ref={botaoRef} type="button" className="btn btn-sm btn-outline-secondary meceasy-acoes-trigger"
            aria-label={`Mais opções de ${identificacao}`} aria-haspopup="true" aria-controls={idMenu}
            aria-expanded={aberto} onClick={abrirOuFechar} title="Mais opções">
            <i className="bi bi-three-dots-vertical" aria-hidden="true" />
        </button>
        {aberto && createPortal(
            <div ref={menuRef} id={idMenu} className="meceasy-acoes-menu" role="group"
                aria-label={`Opções de ${identificacao}`} style={{ top: posicao.top, left: posicao.left }}>
                {opcoes.map((opcao) => <button key={opcao.rotulo} type="button"
                    className={opcao.perigo ? "meceasy-acoes-perigo" : ""}
                    onClick={() => { setAberto(false); opcao.aoClicar(); }}>
                    {opcao.icone && <i className={`bi ${opcao.icone}`} aria-hidden="true" />}
                    {opcao.rotulo}
                </button>)}
            </div>, document.body
        )}
    </>;
}
