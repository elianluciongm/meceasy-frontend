export const somenteDigitos = (valor) => String(valor ?? '').replace(/\D/g, '');
export function mascaraCpfCnpj(valor) {
  const d = somenteDigitos(valor).slice(0, 14);
  if (d.length <= 11) {
    let texto = d.slice(0,3);
    if (d.length > 3) texto += '.' + d.slice(3,6);
    if (d.length > 6) texto += '.' + d.slice(6,9);
    if (d.length > 9) texto += '-' + d.slice(9,11);
    return texto;
  }
  let texto = d.slice(0,2);
  if (d.length > 2) texto += '.' + d.slice(2,5);
  if (d.length > 5) texto += '.' + d.slice(5,8);
  if (d.length > 8) texto += '/' + d.slice(8,12);
  if (d.length > 12) texto += '-' + d.slice(12,14);
  return texto;
}
export function mascaraTelefone(valor) {
  const d = somenteDigitos(valor).slice(0, 11);
  if (!d) return '';
  if (d.length <= 2) return '(' + d;
  const ddd = d.slice(0, 2);
  const numero = d.slice(2);
  const parte = numero.length <= 8 ? 4 : 5;
  return '(' + ddd + ') ' + (numero.length > parte ? numero.slice(0, parte) + '-' + numero.slice(parte) : numero);
}
export const mascaraPlaca = (valor) => String(valor ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
export const COMBUSTIVEIS = [
  ['GASOLINA', 'Gasolina'], ['ETANOL', 'Etanol'], ['FLEX', 'Flex (gasolina/etanol)'],
  ['DIESEL', 'Diesel'], ['GNV', 'GNV'], ['ELETRICO', 'Elétrico'],
  ['HIBRIDO', 'Híbrido'], ['HIBRIDO_PLUG_IN', 'Híbrido plug-in'],
  ['BIODIESEL', 'Biodiesel'], ['OUTRO', 'Outro'],
];
export const combustivelLabel = (valor) => COMBUSTIVEIS.find(([id]) => id === valor)?.[1] || 'Não informado';
