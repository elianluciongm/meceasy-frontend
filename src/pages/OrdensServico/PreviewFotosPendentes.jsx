import { useEffect, useState } from "react";

// As fotos selecionadas ainda estão apenas neste dispositivo; nada é enviado
// até a OS ser salva. Liberar as URLs ao trocar as fotos ou fechar o modal.
export default function PreviewFotosPendentes({ fotos, onRemover }) {
    const [previews, setPreviews] = useState([]);
    const [ampliada, setAmpliada] = useState(null);

    useEffect(() => {
        const urls = fotos.map((item) => URL.createObjectURL(item.file));
        setPreviews(urls);
        setAmpliada(null);
        return () => urls.forEach((url) => URL.revokeObjectURL(url));
    }, [fotos]);

    useEffect(() => {
        if (ampliada === null) return undefined;
        const fecharEscape = (event) => { if (event.key === "Escape") setAmpliada(null); };
        window.addEventListener("keydown", fecharEscape);
        return () => window.removeEventListener("keydown", fecharEscape);
    }, [ampliada]);

    if (!fotos.length) return null;

    return (
        <div className="os-fotos-pendentes" aria-label="Pré-visualização das imagens selecionadas">
            <p className="small text-muted mb-2">Confira as fotos antes de salvar. Toque em uma imagem para ampliar ou em Remover para retirá-la da seleção.</p>
            <div className="os-vistoria-preview-grid">
                {fotos.map((item, index) => (
                    <div className="os-vistoria-preview-card os-foto-pendente-card" key={`${item.file.name}-${item.file.lastModified}-${index}`}>
                        {previews[index] && (
                            <button type="button" className="os-foto-pendente-ampliar" onClick={() => setAmpliada(index)} title="Ampliar imagem">
                                <img src={previews[index]} alt={`Prévia da foto ${index + 1}: ${item.file.name}`} />
                            </button>
                        )}
                        <button type="button" className="os-vistoria-remove" onClick={() => onRemover(index)} aria-label={`Remover foto ${item.file.name}`} title="Remover foto selecionada"><i className="bi bi-x-lg" aria-hidden="true" /></button>
                        <div className="os-vistoria-preview-info"><span title={item.file.name}>{item.file.name}</span></div>
                    </div>
                ))}
            </div>
            {ampliada !== null && previews[ampliada] && (
                <div className="os-foto-ampliada-backdrop" role="presentation" onClick={() => setAmpliada(null)}>
                    <div className="os-foto-ampliada" role="dialog" aria-modal="true" aria-label="Foto ampliada" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="os-foto-ampliada-fechar" onClick={() => setAmpliada(null)} aria-label="Fechar imagem ampliada"><i className="bi bi-x-lg" aria-hidden="true" /> Fechar</button>
                        <img src={previews[ampliada]} alt={`Foto selecionada: ${fotos[ampliada]?.file.name || "vistoria"}`} />
                    </div>
                </div>
            )}
        </div>
    );
}
