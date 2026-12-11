import { describe, expect, it } from "vitest";
import type { MapaDelDia, TipoDelMapa, TurnoDelMapa } from "../servicios/disponibilidad";
import { bloqueDeLaCancha, bloquesPorJugar, canchasParaElBloque, maximoDeTurnosDesde, maximoLibreDeLaCancha } from "./turnos-seguidos";

const AHORA = "2026-12-10T16:00:00-05:00";

function turno(desde: string, hasta: string, cambios: Partial<TurnoDelMapa> = {}): TurnoDelMapa {
  return {
    desde,
    hasta,
    corto: false,
    franja: desde >= "18:00" ? "NOCHE" : "DIA",
    precio: desde >= "18:00" ? "80.00" : "60.00",
    adelanto: desde >= "18:00" ? "40.00" : "30.00",
    inicio: `2026-12-10T${desde}:00-05:00`,
    canchas: [
      { canchaId: 1, estado: "DISPONIBLE" },
      { canchaId: 2, estado: "DISPONIBLE" },
    ],
    ...cambios,
  };
}

function tipoConTurnos(turnos: TurnoDelMapa[]): TipoDelMapa {
  return {
    tipo: "FUTBOL_5",
    estado: "CON_TURNOS",
    duracionDelTurnoHoras: 1,
    inicioDeLaNoche: "18:00",
    canchas: [
      { id: 1, nombre: "Cancha 1", tieneIluminacion: true },
      { id: 2, nombre: "Cancha 2", tieneIluminacion: false },
    ],
    turnos,
  };
}

function mapaDeEjemplo(turnos: TurnoDelMapa[], adelanto: number | null = 50): MapaDelDia {
  return {
    fecha: "2026-12-10",
    hoy: "2026-12-10",
    ultimaFecha: "2027-01-09",
    ahora: AHORA,
    adelanto,
    local: "ABIERTO",
    tipos: [tipoConTurnos(turnos)],
    proximoCambio: null,
  };
}

describe("bloquesPorJugar", () => {
  it("con un turno mantiene el mismo precio, adelanto y disponibilidad que cada hora", () => {
    const tipo = tipoConTurnos([
      turno("17:00", "18:00"),
      turno("18:00", "19:00", { canchas: [{ canchaId: 1, estado: "DISPONIBLE" }, { canchaId: 2, estado: "SIN_LUZ" }] }),
    ]);

    const bloques = bloquesPorJugar(tipo, AHORA, 50, 1);

    expect(bloques).toHaveLength(2);
    expect(bloques[0]).toMatchObject({ desde: "17:00", hasta: "18:00", turnos: 1, caben: true, libres: 2, precio: "60.00", adelanto: "30.00", franja: "DIA" });
    expect(bloques[1]).toMatchObject({ desde: "18:00", hasta: "19:00", turnos: 1, caben: true, libres: 1, precio: "80.00", adelanto: "40.00", franja: "NOCHE" });
  });

  it("arma bloques de dos turnos seguidos sumando precios, cruzando a la noche y marcando el último sin espacio", () => {
    const tipo = tipoConTurnos([
      turno("17:00", "18:00"),
      turno("18:00", "19:00", { canchas: [{ canchaId: 1, estado: "DISPONIBLE" }, { canchaId: 2, estado: "SIN_LUZ" }] }),
      turno("19:00", "20:00", { canchas: [{ canchaId: 1, estado: "OCUPADO" }, { canchaId: 2, estado: "SIN_LUZ" }] }),
    ]);

    const bloques = bloquesPorJugar(tipo, AHORA, 50, 2);

    expect(bloques[0]).toMatchObject({
      desde: "17:00",
      hasta: "19:00",
      turnos: 2,
      caben: true,
      libres: 1,
      precio: "140.00",
      adelanto: "70.00",
      franja: "MIXTA",
      corto: false,
    });
    expect(bloques[1]).toMatchObject({ desde: "18:00", hasta: "20:00", turnos: 2, caben: true, libres: 0, precio: "160.00", adelanto: "80.00", franja: "NOCHE" });
    expect(bloques[2]).toMatchObject({ desde: "19:00", caben: false, libres: 0 });
  });

  it("calcula el adelanto sobre el total y no sumando adelantos sueltos", () => {
    const tipo = tipoConTurnos([
      turno("17:00", "18:00", { precio: "15.00", adelanto: "4.90" }),
      turno("18:00", "19:00", { precio: "15.00", adelanto: "4.90" }),
    ]);

    const [bloque] = bloquesPorJugar(tipo, AHORA, 33, 2);

    expect(bloque.precio).toBe("30.00");
    // 33 % de 30.00 = 9.90 (sumar 4.90 + 4.90 daría 9.80, distinto del server).
    expect(bloque.adelanto).toBe("9.90");
  });

  it("no une turnos si hay un hueco entre horas y conserva la marca de turno corto", () => {
    const tipo = tipoConTurnos([
      turno("17:00", "18:00"),
      turno("19:00", "20:00"),
      turno("20:00", "20:45", { corto: true, precio: "60.00", adelanto: "30.00" }),
    ]);

    const bloques = bloquesPorJugar(tipo, AHORA, 50, 2);

    expect(bloques[0]).toMatchObject({ desde: "17:00", caben: false, libres: 0 });
    expect(bloques[1]).toMatchObject({ desde: "19:00", hasta: "20:45", caben: true, corto: true, precio: "140.00" });
  });

  it("sin adelanto configurado deja el adelanto en nulo", () => {
    const tipo = tipoConTurnos([turno("17:00", "18:00", { adelanto: null }), turno("18:00", "19:00", { adelanto: null })]);

    const [bloque] = bloquesPorJugar(tipo, AHORA, null, 2);

    expect(bloque.adelanto).toBeNull();
  });
});

describe("canchasParaElBloque", () => {
  it("indica desde qué hora deja de estar libre una cancha que sí tenía libre la primera", () => {
    const tipo = tipoConTurnos([
      turno("17:00", "18:00"),
      turno("18:00", "19:00", { canchas: [{ canchaId: 1, estado: "DISPONIBLE" }, { canchaId: 2, estado: "SIN_LUZ" }] }),
      turno("19:00", "20:00", { canchas: [{ canchaId: 1, estado: "OCUPADO" }, { canchaId: 2, estado: "SIN_LUZ" }] }),
    ]);

    const canchas = canchasParaElBloque(tipo, "17:00", 3);

    expect(canchas[0]).toMatchObject({ cancha: { id: 1 }, estado: "OCUPADO", bloqueadaDesde: "19:00" });
    expect(canchas[1]).toMatchObject({ cancha: { id: 2 }, estado: "SIN_LUZ", bloqueadaDesde: "18:00" });
  });

  it("no marca bloqueadaDesde cuando la cancha ya no está libre desde la primera hora", () => {
    const tipo = tipoConTurnos([
      turno("18:00", "19:00", { canchas: [{ canchaId: 1, estado: "OCUPADO" }, { canchaId: 2, estado: "DISPONIBLE" }] }),
      turno("19:00", "20:00"),
    ]);

    const canchas = canchasParaElBloque(tipo, "18:00", 2);

    expect(canchas[0]).toEqual({ cancha: { id: 1, nombre: "Cancha 1", tieneIluminacion: true }, estado: "OCUPADO" });
    expect(canchas[1]).toEqual({ cancha: { id: 2, nombre: "Cancha 2", tieneIluminacion: false }, estado: "DISPONIBLE" });
  });
});

describe("bloqueDeLaCancha y maximoDeTurnosDesde", () => {
  it("verifica que todos los turnos del bloque sigan libres en esa cancha y devuelve los montos totales", () => {
    const mapa = mapaDeEjemplo([
      turno("17:00", "18:00"),
      turno("18:00", "19:00", { canchas: [{ canchaId: 1, estado: "DISPONIBLE" }, { canchaId: 2, estado: "SIN_LUZ" }] }),
    ]);

    expect(bloqueDeLaCancha(mapa, { canchaId: 1, fecha: "2026-12-10", desde: "17:00", turnos: 2 })).toEqual({
      tipo: "FUTBOL_5",
      cancha: { id: 1, nombre: "Cancha 1", tieneIluminacion: true },
      desde: "17:00",
      hasta: "19:00",
      turnos: 2,
      precio: "140.00",
      adelanto: "70.00",
    });
    expect(bloqueDeLaCancha(mapa, { canchaId: 2, fecha: "2026-12-10", desde: "17:00", turnos: 2 })).toBeUndefined();
  });

  it("calcula cuántos turnos contiguos caben hasta el cierre sin pasar del tope", () => {
    const tipo = tipoConTurnos([
      turno("17:00", "18:00"),
      turno("18:00", "19:00"),
      turno("19:00", "20:00"),
    ]);

    expect(maximoDeTurnosDesde(tipo, "17:00", 4)).toBe(3);
    expect(maximoDeTurnosDesde(tipo, "17:00", 2)).toBe(2);
    expect(maximoDeTurnosDesde(tipo, "19:00", 4)).toBe(1);
    expect(maximoDeTurnosDesde(tipo, "21:00", 4)).toBe(0);
  });

  it("calcula cuántos turnos contiguos y libres tiene una cancha específica sin tope web", () => {
    const tipo = tipoConTurnos([
      turno("16:00", "17:00"),
      turno("17:00", "18:00"),
      turno("18:00", "19:00", { canchas: [{ canchaId: 1, estado: "DISPONIBLE" }, { canchaId: 2, estado: "SIN_LUZ" }] }),
      turno("19:00", "20:00", { canchas: [{ canchaId: 1, estado: "DISPONIBLE" }, { canchaId: 2, estado: "SIN_LUZ" }] }),
      turno("20:00", "21:00", { canchas: [{ canchaId: 1, estado: "OCUPADO" }, { canchaId: 2, estado: "SIN_LUZ" }] }),
    ]);

    expect(maximoLibreDeLaCancha(tipo, "17:00", 1)).toBe(3);
    expect(maximoLibreDeLaCancha(tipo, "17:00", 2)).toBe(1);
    expect(maximoLibreDeLaCancha(tipo, "20:00", 1)).toBe(0);
  });
});
