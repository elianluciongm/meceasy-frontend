import { COMBUSTIVEIS, mascaraPlaca } from '../services/mascarasCadastro';

export const VEICULO_VAZIO = { placa: '', marca: '', modelo: '', combustivel: '', observacoes: '' };

export default function CamposVeiculo({ valor, onChange, prefixo = 'veiculo' }) {
  const atualizar = (campo, novoValor) => onChange({ ...valor, [campo]: novoValor });
  return <div className="row g-3">
    <div className="col-md-4">
      <label className="form-label" htmlFor={`${prefixo}-placa`}>Placa *</label>
      <input id={`${prefixo}-placa`} className="form-control" value={valor.placa || ''} placeholder="ABC1D23" maxLength={7} required onChange={e => atualizar('placa', mascaraPlaca(e.target.value))}/>
    </div>
    <div className="col-md-4">
      <label className="form-label" htmlFor={`${prefixo}-marca`}>Marca</label>
      <input id={`${prefixo}-marca`} className="form-control" value={valor.marca || ''} maxLength={80} placeholder="Ex.: Chevrolet" onChange={e => atualizar('marca', e.target.value)}/>
    </div>
    <div className="col-md-4">
      <label className="form-label" htmlFor={`${prefixo}-modelo`}>Modelo *</label>
      <input id={`${prefixo}-modelo`} className="form-control" value={valor.modelo || ''} maxLength={100} required placeholder="Ex.: Corsa 1.4" onChange={e => atualizar('modelo', e.target.value)}/>
    </div>
    <div className="col-md-6">
      <label className="form-label" htmlFor={`${prefixo}-combustivel`}>Combustível</label>
      <select id={`${prefixo}-combustivel`} className="form-select" value={valor.combustivel || ''} onChange={e => atualizar('combustivel', e.target.value)}>
        <option value="">Não informado</option>
        {COMBUSTIVEIS.map(([id, descricao]) => <option value={id} key={id}>{descricao}</option>)}
      </select>
    </div>
    <div className="col-md-6">
      <label className="form-label" htmlFor={`${prefixo}-observacoes`}>Observações</label>
      <input id={`${prefixo}-observacoes`} className="form-control" value={valor.observacoes || ''} placeholder="Opcional" onChange={e => atualizar('observacoes', e.target.value)}/>
    </div>
  </div>;
}
