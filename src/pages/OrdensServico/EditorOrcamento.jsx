import Select from "react-select";
import { mostrarQuantidade } from "../../services/quantidades";


// Mantém o campo pesquisável com a mesma aparência dos demais seletores.
const estilosSeletorPeca = {
    control: (base, state) => ({
        ...base,
        minHeight: 44,
        borderRadius: "var(--radius-sm)",
        borderColor: state.isFocused ? "var(--color-primary)" : "var(--color-border-strong)",
        backgroundColor: "var(--color-surface)",
        boxShadow: state.isFocused ? "var(--shadow-focus)" : "none",
        cursor: "text",
        "&:hover": { borderColor: state.isFocused ? "var(--color-primary)" : "var(--ink-200)" },
    }),
    menu: base => ({ ...base, marginTop: 4, overflow: "hidden" }),
    menuPortal: base => ({ ...base, zIndex: "calc(var(--z-modal) + 2)" }),
    menuList: base => ({ ...base, maxHeight: 250 }),
    option: (base, state) => ({
        ...base,
        cursor: "pointer",
        color: "var(--color-text)",
        backgroundColor: state.isSelected ? "var(--primary-100)" : state.isFocused ? "var(--color-bg-inset)" : "var(--color-surface)",
    }),
    singleValue: base => ({ ...base, color: "var(--color-text)" }),
    input: base => ({ ...base, color: "var(--color-text)" }),
    placeholder: base => ({ ...base, color: "var(--color-text-faint)" }),
    indicatorSeparator: () => ({ display: "none" }),
};

// Etapa de edição de orçamento: layout direto, sem depender de outras abas.
export default function EditorOrcamento({
    pecas, servicos, itensPeca, itensServico, itemPecaForm, itemServicoForm,
    setItemPecaForm, setItemServicoForm, setItensPeca, setItensServico,
    adicionarPeca, adicionarServico, selecionarServico, atualizarCatalogos, moeda, ordemEditando,
}) {
    const opcoesPecas = pecas.map(p => ({ value: String(p.id), label: String(p.nome || ""), estoque: p.quantidade }));
    const pecaSelecionada = opcoesPecas.find(opcao => opcao.value === String(itemPecaForm.peca_id)) || null;
    const totalPecas = itensPeca.reduce((s, i) => s + Number(i.quantidade) * Number(i.valor_unitario), 0);
    const totalServicos = itensServico.reduce((s, i) => s + Number(i.valor_servico), 0);
    const textoPeca = item => item.manual ? item.descricao_manual : item.peca?.nome || pecas.find(p => Number(p.id) === Number(item.peca_id))?.nome || "Peça";
    const textoServico = item => item.manual ? item.descricao_manual : item.servico?.descricao || servicos.find(s => Number(s.id) === Number(item.servico_id))?.descricao || "Serviço";
    return <div className="col-12 os-budget-editor">
        <div className="os-subsection-title"><div><h6>Peças e mão de obra</h6><p>Adicione os itens, confira o total e envie a proposta ao cliente por WhatsApp.</p></div></div>
        <section className="os-budget-section">
            <div className="os-budget-section-head"><h6><i className="bi bi-box-seam me-2" />1. Peças</h6><button type="button" className="btn btn-outline-secondary btn-sm" onClick={atualizarCatalogos}>Atualizar catálogo</button></div>
            <div className="os-budget-fields">
                <div><label className="form-label">Origem da peça</label><select className="form-select" value={itemPecaForm.tipo} onChange={e => setItemPecaForm({ ...itemPecaForm, tipo: e.target.value, peca_id: "", descricao_manual: "" })}><option value="ESTOQUE">Do estoque</option><option value="MANUAL">Compra direta / avulsa</option></select></div>
                {itemPecaForm.tipo === "MANUAL" ? <div className="os-budget-name"><label className="form-label">Descrição da peça</label><input className="form-control" placeholder="Ex.: Pastilha de freio" value={itemPecaForm.descricao_manual} onChange={e => setItemPecaForm({ ...itemPecaForm, descricao_manual: e.target.value })} /></div> : <div className="os-budget-name">
                    <label className="form-label" htmlFor="os-buscar-peca">Peça no estoque</label>
                    <Select
                        inputId="os-buscar-peca"
                        className="os-peca-combobox"
                        options={opcoesPecas}
                        value={pecaSelecionada}
                        onChange={opcao => setItemPecaForm(atual => ({ ...atual, peca_id: opcao?.value || "", valor_unitario: itensPeca.find(item => !item.manual && String(item.peca_id) === opcao?.value)?.valor_unitario ?? "" }))}
                        isSearchable
                        isClearable
                        openMenuOnFocus
                        placeholder="Selecione ou pesquise uma peça"
                        noOptionsMessage={() => "Nenhuma peça encontrada"}
                        formatOptionLabel={(opcao, { context }) => context === "menu" ? <span>{opcao.label} <small style={{ color: "var(--color-text-muted)" }}>(estoque: {mostrarQuantidade(opcao.estoque)})</small></span> : opcao.label}
                        styles={estilosSeletorPeca}
                        menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                        menuPosition="fixed"
                    />
                </div>}
                <div><label className="form-label">Quantidade</label><input type="text" inputMode="decimal" className="form-control" placeholder="Ex.: 3,5" value={itemPecaForm.quantidade} onChange={e => setItemPecaForm({ ...itemPecaForm, quantidade: e.target.value })} /></div>
                <div><label className="form-label">Valor unitário (R$)</label><input type="number" min="0" step="0.01" className="form-control" placeholder="0,00" value={itemPecaForm.valor_unitario} onChange={e => setItemPecaForm({ ...itemPecaForm, valor_unitario: e.target.value })} /></div>
                <button type="button" className="btn btn-outline-primary os-budget-add" onClick={adicionarPeca}><i className="bi bi-plus-lg" /> Adicionar peça</button>
            </div>
            <p className="os-budget-helper">Selecionar novamente uma peça já adicionada soma a nova quantidade à mesma linha.</p>
            {!itensPeca.length ? <p className="os-budget-empty">Nenhuma peça adicionada.</p> : <div className="os-budget-list">{itensPeca.map((item, index) => <div className="os-budget-line" key={item.id || `p-${index}`}><div><strong>{textoPeca(item)}</strong><small>{mostrarQuantidade(item.quantidade)} × {moeda(item.valor_unitario)}</small></div><strong>{moeda(Number(item.quantidade) * Number(item.valor_unitario))}</strong><button type="button" className="btn btn-outline-danger btn-sm" aria-label={`Remover ${textoPeca(item)}`} onClick={() => setItensPeca(lista => lista.filter((_, i) => i !== index))}><i className="bi bi-trash" /></button></div>)}</div>}
        </section>
        <section className="os-budget-section">
            <div className="os-budget-section-head"><h6><i className="bi bi-tools me-2" />2. Mão de obra / serviços</h6></div>
            <div className="os-budget-fields os-budget-service-fields">
                <div><label className="form-label">Origem do serviço</label><select className="form-select" value={itemServicoForm.tipo} onChange={e => setItemServicoForm({ ...itemServicoForm, tipo: e.target.value, servico_id: "", descricao_manual: "", valor_servico: "" })}><option value="CATALOGO">Do catálogo</option><option value="MANUAL">Serviço avulso</option></select></div>
                {itemServicoForm.tipo === "MANUAL" ? <div className="os-budget-name"><label className="form-label">Descrição do serviço</label><input className="form-control" placeholder="Ex.: Troca de óleo" value={itemServicoForm.descricao_manual} onChange={e => setItemServicoForm({ ...itemServicoForm, descricao_manual: e.target.value })} /></div> : <div className="os-budget-name"><label className="form-label">Serviço</label><select className="form-select" value={itemServicoForm.servico_id} onChange={e => selecionarServico(e.target.value)}><option value="">Selecione um serviço</option>{servicos.map(s => <option key={s.id} value={s.id}>{s.descricao} — {moeda(s.valor_base)}</option>)}</select></div>}
                <div><label className="form-label">Valor (R$)</label><input type="number" min="0" step="0.01" className="form-control" value={itemServicoForm.valor_servico} onChange={e => setItemServicoForm({ ...itemServicoForm, valor_servico: e.target.value })} /></div>
                <button type="button" className="btn btn-outline-primary os-budget-add" onClick={adicionarServico}><i className="bi bi-plus-lg" /> Adicionar serviço</button>
            </div>
            {!itensServico.length ? <p className="os-budget-empty">Nenhum serviço adicionado.</p> : <div className="os-budget-list">{itensServico.map((item, index) => <div className="os-budget-line" key={item.id || `s-${index}`}><div><strong>{textoServico(item)}</strong><small>Mão de obra / serviço</small></div><strong>{moeda(item.valor_servico)}</strong><button type="button" className="btn btn-outline-danger btn-sm" aria-label={`Remover ${textoServico(item)}`} onClick={() => setItensServico(lista => lista.filter((_, i) => i !== index))}><i className="bi bi-trash" /></button></div>)}</div>}
        </section>
        <div className="os-budget-summary"><span>Peças: <strong>{moeda(totalPecas)}</strong><br />Mão de obra: <strong>{moeda(totalServicos)}</strong></span><span>Total do orçamento <strong>{moeda(totalPecas + totalServicos)}</strong></span></div>
        <div className="os-budget-send-guidance"><i className="bi bi-whatsapp" /><div><strong>Pronto para pedir autorização?</strong><p>Use o botão verde <b>Salvar e enviar pelo WhatsApp</b> no rodapé. O MecEasy salva os valores e abre a mensagem com o link para o cliente aceitar ou recusar sem login. Se ainda estiver preparando os itens, escolha <b>Somente salvar</b>.</p></div></div>
    </div>;
}
