import test from "node:test";
import assert from "node:assert/strict";
import { normalizarTelefoneWhatsApp, montarLinkWhatsApp } from "../src/services/whatsapp.js";

test("DDD 54 com celular não recebe código do país duplicado", () => {
    assert.equal(normalizarTelefoneWhatsApp("54991234567"), "5554991234567");
    assert.equal(normalizarTelefoneWhatsApp("+55 (54) 99123-4567"), "5554991234567");
    assert.equal(normalizarTelefoneWhatsApp("5554991234567"), "5554991234567");
});

test("rejeita telefones sem DDD, inválidos ou sem dígitos", () => {
    for (const telefone of ["", "991234567", "123", "0054991234567", null]) {
        assert.equal(normalizarTelefoneWhatsApp(telefone), "");
    }
});

test("WhatsApp Web recebe phone e mensagem completa codificada", () => {
    const mensagem = "Olá! Seu serviço está pronto ✅\nPDF: https://api.meceasy.com.br/pdf/compartilhado/abc.123";
    const url = new URL(montarLinkWhatsApp("54991234567", mensagem));
    assert.equal(url.origin, "https://web.whatsapp.com");
    assert.equal(url.pathname, "/send");
    assert.equal(url.searchParams.get("phone"), "5554991234567");
    assert.equal(url.searchParams.get("text"), mensagem);
});

test("celular usa página de abertura de conversa apropriada", () => {
    const url = new URL(montarLinkWhatsApp("55 54 99123-4567", "teste", { mobile: true }));
    assert.equal(url.origin, "https://api.whatsapp.com");
    assert.equal(url.searchParams.get("phone"), "5554991234567");
});
