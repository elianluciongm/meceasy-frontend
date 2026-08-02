function PlaceholderPage({ titulo, descricao }) {
    return (
        <div>
            <div className="page-title">
                <h1>{titulo}</h1>
                <p>{descricao}</p>
            </div>

            <div className="placeholder-card">
                <h4 className="fw-bold">Tela em desenvolvimento</h4>
                <p className="text-muted mb-0">
                    Essa página será implementada na próxima etapa.
                </p>
            </div>
        </div>
    );
}

export default PlaceholderPage;