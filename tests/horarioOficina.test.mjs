import test from "node:test";
import assert from "node:assert/strict";
import { formatarDataHoraOficina, formatarDataCurtaOficina, chaveDataOficina } from "../src/services/horarioOficina.js";
import { formatarCampoDataHora } from "../src/pages/OrdensServico/datasOs.js";
import { formatarHorarioLog } from "../src/services/horarioLog.js";

// Datas UTC de OS: sempre exibir no horário de Brasília, não no do navegador.
test("OS: início e conclusão, incluindo mudança do dia no fuso da oficina", () => {
    assert.equal(formatarDataHoraOficina("2026-10-22T17:15:00.000Z"), "22/10/2026, 14:15");
    assert.equal(formatarDataCurtaOficina("2026-10-22T02:10:00.000Z"), "21/10/2026");
    assert.equal(chaveDataOficina("2026-10-22T02:10:00.000Z"), "2026-10-21");
    assert.equal(formatarCampoDataHora("2026-10-22T17:15:00.000Z"), "2026-10-22T14:15");
});

test("Logs: timestamp sem fuso fica em hora civil da oficina, sem subtrair 3h", () => {
    assert.equal(formatarHorarioLog("2026-10-22T14:15:00.000"), "22/10/2026 14:15:00");
});

test("data ausente ou inválida é tratada sem mostrar Invalid Date", () => {
    assert.equal(formatarDataHoraOficina(null), "");
    assert.equal(formatarDataCurtaOficina("inválida"), "");
    assert.equal(chaveDataOficina("inválida"), null);
});
