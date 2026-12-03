import { describe, expect, it } from "vitest";
import { mapaDePrueba } from "../../../../test/features/disponibilidad/mapa-de-prueba";
import type { TipoDelMapa } from "../servicios/disponibilidad";
import { canchasALaHora, horasPorJugar, libresDelTipo, sugerirCancha, turnosEmpezados } from "./turnos-por-hora";

const futbol5 = () => mapaDePrueba().tipos[0];
const futbol7 = () => mapaDePrueba().tipos[1];
// El turno de las 17:00 del 25 empieza a las 22:00 UTC.
const ANTES_DE_LAS_17 = "2026-11-25T21:59:00.000Z";

describe("horasPorJugar", () => {
  it("da cada turno que no empezó con su precio, su adelanto y cuántas canchas quedan libres", () => {
    const horas = horasPorJugar(futbol5(), "2026-11-24T20:20:00.000Z");

    expect(horas.map((h) => h.desde)).toEqual(["16:00", "17:00", "18:00", "19:00", "20:00"]);
    expect(horas[1]).toMatchObject({ desde: "17:00", hasta: "18:00", precio: "60.00", adelanto: "30.00", libres: 1, total: 2 });
    expect(horas[1].estados).toEqual(["DISPONIBLE", "PENDIENTE"]);
    expect(horas[4]).toMatchObject({ libres: 0, total: 2 });
  });

  it("deja fuera los turnos que ya empezaron, medidos con la hora del server", () => {
    expect(horasPorJugar(futbol5(), ANTES_DE_LAS_17).map((h) => h.desde)).toEqual(["17:00", "18:00", "19:00", "20:00"]);
    expect(turnosEmpezados(futbol5(), ANTES_DE_LAS_17)).toBe(1);
  });

  it("un tipo sin tarifa no tiene horas", () => {
    expect(horasPorJugar(futbol7(), ANTES_DE_LAS_17)).toEqual([]);
    expect(turnosEmpezados(futbol7(), ANTES_DE_LAS_17)).toBe(0);
  });

  it("con todos los turnos empezados no queda ninguna hora", () => {
    expect(horasPorJugar(futbol5(), "2026-11-26T05:00:00.000Z")).toEqual([]);
  });
});

describe("canchasALaHora", () => {
  it("da cada cancha del tipo con su estado en ese turno, en el orden del mapa", () => {
    expect(canchasALaHora(futbol5(), "18:00")).toEqual([
      { cancha: { id: 1, nombre: "Cancha 1", tieneIluminacion: true }, estado: "DISPONIBLE" },
      { cancha: { id: 2, nombre: "Cancha 2", tieneIluminacion: false }, estado: "SIN_LUZ" },
    ]);
  });

  it("una hora que no existe o un tipo sin tarifa no tienen canchas", () => {
    expect(canchasALaHora(futbol5(), "23:00")).toEqual([]);
    expect(canchasALaHora(futbol7(), "18:00")).toEqual([]);
  });

  it("una cancha que el turno no menciona se ve ocupada: nunca se ofrece de más", () => {
    const tipo: TipoDelMapa = { ...futbol5(), canchas: [...futbol5().canchas, { id: 9, nombre: "Cancha 9", tieneIluminacion: true }] };

    expect(canchasALaHora(tipo, "18:00").at(-1)).toMatchObject({ estado: "OCUPADO" });
  });
});

describe("sugerirCancha", () => {
  it("sugiere la primera cancha libre de esa hora", () => {
    expect(sugerirCancha(futbol5(), "17:00")?.nombre).toBe("Cancha 1");
  });

  it("respeta lo que se pide, como que sea techada", () => {
    expect(sugerirCancha(futbol5(), "17:00", (c) => c.id === 2)).toBeUndefined();
  });

  it("sin canchas libres no sugiere ninguna", () => {
    expect(sugerirCancha(futbol5(), "20:00")).toBeUndefined();
  });
});

describe("libresDelTipo", () => {
  it("cuenta los turnos libres de todo el día, en todas sus canchas", () => {
    expect(libresDelTipo(futbol5())).toBe(2);
    expect(libresDelTipo(futbol7())).toBe(0);
  });
});
