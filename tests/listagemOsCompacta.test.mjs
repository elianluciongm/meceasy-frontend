import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pagina = readFileSync(new URL('../src/pages/OrdensServico/OrdensServico.jsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/admin.css', import.meta.url), 'utf8');

test('listagem de OS compacta não usa tabela com rolagem lateral', () => {
    assert.match(pagina, /className="os-compact-list"/);
    assert.doesNotMatch(pagina, /renderTabela\(ordensOrdenadas/);
    assert.match(css, /\.os-compact-item\s*\{/);
    assert.match(css, /grid-template-columns:minmax\(0,1fr\) auto/);
});

test('30 OS não são renderizadas de uma só vez e filtros reiniciam a contagem', () => {
    assert.match(pagina, /lista\.slice\(0, limiteVisivel\)/);
    assert.match(pagina, /const \[limiteVisivel, setLimiteVisivel\] = useState\(12\)/);
    assert.match(pagina, /setLimiteVisivel\(12\).*\[buscaGeral, filtros, filtroRapido\]/);
    assert.match(pagina, /Mostrar mais \{Math\.min\(restantes, 12\)\} ordens/);
});

test('uma ação principal por OS com opções adicionais e status detalhados', () => {
    for (const nome of ['Montar orçamento', 'Enviar orçamento', 'Continuar serviço', 'Registrar entrega', 'Revisar orçamento', 'Ver detalhes']) {
        assert.ok(pagina.includes(nome), `ação ausente: ${nome}`);
    }
    assert.match(pagina, /aria-label=\{`Mais opções da OS #\$\{ordem\.id\}`\}/);
    assert.match(pagina, /Orçamento adicional/);
    assert.match(pagina, /Novo orçamento pendente/);
    assert.match(pagina, /setMenuOsAberto\(null\)/);
});
