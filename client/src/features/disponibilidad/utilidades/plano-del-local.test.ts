import { describe, expect, it } from "vitest";
import { mapaDePrueba } from "../../../../test/features/disponibilidad/mapa-de-prueba";
import type { TipoDelMapa } from "../servicios/disponibilidad";
import { columnasQueMejorCaben, conteoDeEstados, diaVecino, disponerCanchas, estadosALaHora, horaVecina, marcasDeLaLinea, momentoDeLaHora, proximaHoraLibre } from "./plano-del-local";
import { horasPorJugar } from "./turnos-por-hora";

const cancha = (id: number) => ({ id, nombre: `Cancha ${id}`, tieneIluminacion: true });
const tipo = (t: TipoDelMapa["tipo"], cantidad: number, desde = 1): TipoDelMapa => ({
  tipo: t,
  estado: "SIN_TARIFA",
  canchas: Array.from({ length: cantidad }, (_, i) => cancha(desde + i)),
});

describe("disponerCanchas", () => {
  it("pone el tamaño elegido adelante y el otro detrás, sin que dos canchas se pisen", () => {
    const { canchas } = disponerCanchas([tipo("FUTBOL_5", 12), tipo("FUTBOL_7", 11, 20)], "FUTBOL_5", 2.4);

    const futbol5 = canchas.filter((c) => c.tipo === "FUTBOL_5");
    const futbol7 = canchas.filter((c) => c.tipo === "FUTBOL_7");
    expect(Math.min(...futbol5.map((c) => c.z))).toBeGreaterThan(Math.max(...futbol7.map((c) => c.z)));
    for (const a of canchas)
      for (const b of canchas)
        if (a !== b) expect(Math.abs(a.x - b.x) >= (a.largo + b.largo) / 2 || Math.abs(a.z - b.z) >= (a.ancho + b.ancho) / 2).toBe(true);
  });

  it("reparte las canchas en filas con las columnas que mejor caben, centradas", () => {
    const { canchas, enfoque } = disponerCanchas([tipo("FUTBOL_5", 12)], "FUTBOL_5", 0.8);

    const columnas = new Set(canchas.map((c) => c.x)).size;
    expect(columnas).toBe(columnasQueMejorCaben("FUTBOL_5", 12, 0.8));
    expect(new Set(canchas.map((c) => c.z)).size).toBe(Math.ceil(12 / columnas));
    expect(enfoque.minX + enfoque.maxX).toBeCloseTo(0);
  });

  it("el enfoque encuadra solo el tamaño elegido", () => {
    const { canchas, enfoque } = disponerCanchas([tipo("FUTBOL_5", 4), tipo("FUTBOL_7", 4, 20)], "FUTBOL_7", 2.4);

    const futbol7 = canchas.filter((c) => c.tipo === "FUTBOL_7");
    expect(enfoque.minZ).toBeCloseTo(Math.min(...futbol7.map((c) => c.z - c.ancho / 2)));
    expect(enfoque.maxZ).toBeCloseTo(Math.max(...futbol7.map((c) => c.z + c.ancho / 2)));
  });
});

describe("columnasQueMejorCaben", () => {
  it("en una zona ancha pone más columnas que en una angosta", () => {
    expect(columnasQueMejorCaben("FUTBOL_5", 12, 2.4)).toBeGreaterThan(columnasQueMejorCaben("FUTBOL_5", 12, 0.8));
  });

  it("con pocas canchas no deja columnas vacías", () => {
    expect(columnasQueMejorCaben("FUTBOL_7", 2, 3)).toBe(2);
  });
});

describe("momentoDeLaHora", () => {
  it("de día hasta el turno que termina cuando empieza la noche, que es el atardecer", () => {
    expect(momentoDeLaHora({ hasta: "12:00", franja: "DIA" }, "18:00")).toBe("DIA");
    expect(momentoDeLaHora({ hasta: "18:00", franja: "DIA" }, "18:00")).toBe("ATARDECER");
  });

  it("un turno que cruza a la noche es el atardecer y uno de noche, la noche", () => {
    expect(momentoDeLaHora({ hasta: "19:00", franja: "MIXTA" }, "18:00")).toBe("ATARDECER");
    expect(momentoDeLaHora({ hasta: "20:00", franja: "NOCHE" }, "18:00")).toBe("NOCHE");
  });

  it("sin hora elegida, de día", () => {
    expect(momentoDeLaHora(undefined, undefined)).toBe("DIA");
  });
});

describe("estadosALaHora", () => {
  it("da el estado de cada cancha del tamaño elegido a esa hora y marca las del otro", () => {
    const { tipos } = mapaDePrueba();

    const estados = estadosALaHora(tipos, "FUTBOL_5", "18:00");

    expect(estados.get(1)).toBe("DISPONIBLE");
    expect(estados.get(2)).toBe("SIN_LUZ");
    expect(estados.get(3)).toBe("OTRO_TIPO");
  });

  it("sin hora elegida, las del tamaño elegido quedan sin estado", () => {
    expect(estadosALaHora(mapaDePrueba().tipos, "FUTBOL_5", undefined).get(1)).toBe("SIN_HORA");
  });
});

describe("conteoDeEstados", () => {
  it("cuenta solo los estados que hay, en el orden de la leyenda", () => {
    expect(conteoDeEstados(["OCUPADO", "DISPONIBLE", "DISPONIBLE", "OTRO_TIPO", "SIN_HORA"])).toEqual([
      { estado: "DISPONIBLE", cantidad: 2 },
      { estado: "OCUPADO", cantidad: 1 },
    ]);
  });
});

describe("horaVecina", () => {
  const mapa = mapaDePrueba();
  const horas = horasPorJugar(mapa.tipos[0], "2026-11-25T00:00:00.000Z");

  it("pasa a la hora siguiente o a la anterior", () => {
    expect(horaVecina(horas, "18:00", 1)).toBe("19:00");
    expect(horaVecina(horas, "18:00", -1)).toBe("17:00");
  });

  it("en los extremos no hay otra", () => {
    expect(horaVecina(horas, "16:00", -1)).toBeUndefined();
    expect(horaVecina(horas, "20:00", 1)).toBeUndefined();
  });
});

describe("marcasDeLaLinea", () => {
  it("con pocas horas las marca todas", () => {
    expect(marcasDeLaLinea(4)).toEqual([0, 1, 2, 3]);
  });

  it("con muchas marca ocho, repartidas, con la primera y la última", () => {
    const marcas = marcasDeLaLinea(31);

    expect(marcas).toHaveLength(8);
    expect(marcas[0]).toBe(0);
    expect(marcas.at(-1)).toBe(30);
  });
});

describe("diaVecino", () => {
  const dias = { fecha: "2026-11-25", hoy: "2026-11-25", ultimaFecha: "2026-11-26" };

  it("pasa al día siguiente dentro de los días que se pueden consultar", () => {
    expect(diaVecino(dias, 1)).toBe("2026-11-26");
  });

  it("no va antes de hoy ni después del último día", () => {
    expect(diaVecino(dias, -1)).toBeUndefined();
    expect(diaVecino({ ...dias, fecha: "2026-11-26" }, 1)).toBeUndefined();
  });
});

describe("proximaHoraLibre", () => {
  const horas = horasPorJugar(mapaDePrueba().tipos[0], "2026-11-24T00:00:00.000Z");

  it("da la primera hora siguiente en que esa cancha está libre", () => {
    expect(proximaHoraLibre(horas, 0, "16:00")?.desde).toBe("17:00");
  });

  it("si no vuelve a quedar libre ese día, ninguna", () => {
    expect(proximaHoraLibre(horas, 0, "19:00")).toBeUndefined();
    expect(proximaHoraLibre(horas, 1, "16:00")).toBeUndefined();
  });
});
