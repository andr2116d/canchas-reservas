import { describe, expect, it } from "vitest";
import { mapaDePrueba } from "../../../../test/features/disponibilidad/mapa-de-prueba";
import type { TipoDelMapa } from "../servicios/disponibilidad";
import { conteoDeEstados, disponerCanchas, estadosALaHora, horaVecina } from "./plano-del-local";
import { horasPorJugar } from "./turnos-por-hora";

const cancha = (id: number) => ({ id, nombre: `Cancha ${id}`, tieneIluminacion: true });
const tipo = (t: TipoDelMapa["tipo"], cantidad: number, desde = 1): TipoDelMapa => ({
  tipo: t,
  estado: "SIN_TARIFA",
  canchas: Array.from({ length: cantidad }, (_, i) => cancha(desde + i)),
});

describe("disponerCanchas", () => {
  it("pone el tamaño elegido adelante y el otro detrás, sin que dos canchas se pisen", () => {
    const { canchas } = disponerCanchas([tipo("FUTBOL_5", 12), tipo("FUTBOL_7", 11, 20)], "FUTBOL_5", 6);

    const futbol5 = canchas.filter((c) => c.tipo === "FUTBOL_5");
    const futbol7 = canchas.filter((c) => c.tipo === "FUTBOL_7");
    expect(Math.min(...futbol5.map((c) => c.z))).toBeGreaterThan(Math.max(...futbol7.map((c) => c.z)));
    for (const a of canchas)
      for (const b of canchas)
        if (a !== b) expect(Math.abs(a.x - b.x) >= (a.largo + b.largo) / 2 || Math.abs(a.z - b.z) >= (a.ancho + b.ancho) / 2).toBe(true);
  });

  it("reparte las canchas en filas de hasta las columnas que caben, centradas", () => {
    const { canchas, enfoque } = disponerCanchas([tipo("FUTBOL_5", 12)], "FUTBOL_5", 3);

    expect(new Set(canchas.map((c) => c.x)).size).toBe(3);
    expect(new Set(canchas.map((c) => c.z)).size).toBe(4);
    expect(enfoque.minX + enfoque.maxX).toBeCloseTo(0);
  });

  it("el enfoque encuadra solo el tamaño elegido", () => {
    const { canchas, enfoque } = disponerCanchas([tipo("FUTBOL_5", 4), tipo("FUTBOL_7", 4, 20)], "FUTBOL_7", 6);

    const futbol7 = canchas.filter((c) => c.tipo === "FUTBOL_7");
    expect(enfoque.minZ).toBeCloseTo(Math.min(...futbol7.map((c) => c.z - c.ancho / 2)));
    expect(enfoque.maxZ).toBeCloseTo(Math.max(...futbol7.map((c) => c.z + c.ancho / 2)));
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
