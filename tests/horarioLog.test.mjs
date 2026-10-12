import test from "node:test";
import assert from "node:assert/strict";
import { formatarHorarioLog } from "../src/services/horarioLog.js";

test("exibe a hora civil armazenada no histórico sem subtrair três horas", () => {
    assert.equal(formatarHorarioLog("2026-10-12T16:33:21.000Z"), "12/10/2026 16:33:21");
    assert.equal(formatarHorarioLog("2026-10-12T16:33:21.000"), "12/10/2026 16:33:21");
    assert.equal(formatarHorarioLog("2026-10-12 16:33:21.000"), "12/10/2026 16:33:21");
});

test("registros ausentes não derrubam o histórico", () => {
    assert.equal(formatarHorarioLog(null), "Não registrado");
    assert.equal(formatarHorarioLog("invalido"), "Data inválida");
});
