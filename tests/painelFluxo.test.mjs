import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const cliente = readFileSync(new URL("../src/pages/ClientePortal/ClienteArea.jsx", import.meta.url), "utf8");
const os = readFileSync(new URL("../src/pages/OrdensServico/OrdensServico.jsx", import.meta.url), "utf8");

test("receber avisos aparece entre Bem-vindo e orçamento/veículos", () => {
    const bemvindo = cliente.indexOf("Bem-vindo à sua área");
    const avisos = cliente.indexOf("Receber avisos");
    assert.ok(bemvindo >= 0 && bemvindo < avisos);
    assert.ok(avisos < cliente.indexOf("titulo-pendentes"));
    assert.ok(avisos < cliente.indexOf("Meus veículos"));
});

test("painel do cliente não renderiza fotos da entrada", () => {
    assert.doesNotMatch(cliente, /fotos_vistoria|Fotos da entrada|cliente-vistoria-grid/);
});

test("filtros detalhados ficam fechados inicialmente", () => {
    assert.match(os, /<details className="os-list-advanced">/);
    assert.doesNotMatch(os, /<details className="os-list-advanced" open>/);
});
