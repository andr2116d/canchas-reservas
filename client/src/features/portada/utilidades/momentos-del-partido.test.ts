import { describe, expect, it } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { enTiempo, momentosDelPartido } from "./momentos-del-partido";

describe("momentosDelPartido", () => {
  it("dice cada momento con la cifra que rige: el plazo para pagar, la cancelación y la llegada", () => {
    const momentos = momentosDelPartido(clubDePrueba());

    expect(momentos.map((m) => [m.nombre, m.cifra])).toEqual([
      ["Eliges", "30 días"],
      ["Separas", "15 min"],
      ["Si no puedes ir", "24 h antes"],
      ["Llegas", "30 min antes"],
    ]);
    expect(momentos[2].texto).toContain("te devolvemos el 100 % del adelanto");
    expect(momentos[3].texto).toContain("hasta 15 min después del inicio");
  });

  it("toma el plazo y la ventana que guardó administración", () => {
    const momentos = momentosDelPartido(clubDePrueba({ minutosParaPagar: 90, llegada: { minutosAntes: 0, minutosDespues: 10 } }));

    expect(momentos[1].cifra).toBe("1 h 30 min");
    expect(momentos[3].cifra).toBe("A la hora");
  });

  it("sin regla de cancelación guardada no inventa porcentajes", () => {
    const [, , siNoPuedes] = momentosDelPartido(clubDePrueba({ cancelacion: null }));

    expect(siNoPuedes.cifra).toBeUndefined();
    expect(siNoPuedes.texto).not.toMatch(/%/);
  });

  it("si la regla devuelve algo hasta el inicio lo dice así", () => {
    const [, , siNoPuedes] = momentosDelPartido(clubDePrueba({ cancelacion: [{ desdeHoras: 0, porcentaje: 50, ofreceCredito: false }] }));

    expect(siNoPuedes.cifra).toBe("Hasta el inicio");
    expect(siNoPuedes.texto).toContain("el 50 % del adelanto");
  });
});

describe("enTiempo", () => {
  it("dice minutos, horas o las dos cosas", () => {
    expect([enTiempo(15), enTiempo(60), enTiempo(90), enTiempo(1440)]).toEqual(["15 min", "1 h", "1 h 30 min", "24 h"]);
  });
});
