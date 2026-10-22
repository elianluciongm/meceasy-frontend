import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const arquivo = readFileSync(new URL("../src/pages/OrdensServico/PreviewFotosPendentes.jsx", import.meta.url), "utf8");
const pagina = readFileSync(new URL("../src/pages/OrdensServico/OrdensServico.jsx", import.meta.url), "utf8");

test("imagens locais têm preview sem upload prévio, ampliação e limpeza de URLs", () => {
    assert.match(arquivo, /URL\.createObjectURL\(item\.file\)/);
    assert.match(arquivo, /URL\.revokeObjectURL\(url\)/);
    assert.match(arquivo, /setAmpliada\(index\)/);
    assert.match(arquivo, /aria-label="Fechar imagem ampliada"/);
});

test("imagens podem ser removidas antes de salvar a OS", () => {
    assert.match(pagina, /function removerFotoPendente\(index\)/);
    assert.match(pagina, /atual\.filter\(\(_, posicao\) => posicao !== index\)/);
    assert.match(pagina, /<PreviewFotosPendentes fotos=\{fotosPendentes\} onRemover=\{removerFotoPendente\}/);
});
