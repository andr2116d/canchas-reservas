import { describe, expect, it } from "vitest";
import {
  dentroDelRango,
  esFechaReal,
  escribirConBarras,
  leerFechaEscrita,
  moverPorTecla,
  semanasDelMes,
  sumarMeses,
  textoDeLaFecha,
} from "./fechas-del-calendario";

describe("Fechas del calendario", () => {
  it("muestra una fecha como día, mes y año", () => {
    expect(textoDeLaFecha("1998-05-14")).toBe("14/05/1998");
    expect(textoDeLaFecha("")).toBe("");
  });

  it.each([
    ["14/05/1998", "1998-05-14"],
    ["14-05-1998", "1998-05-14"],
    ["14.05.1998", "1998-05-14"],
    ["14051998", "1998-05-14"],
    ["1998-05-14", "1998-05-14"],
    [" 4/5/1998 ", "1998-05-04"],
  ])("lee «%s» como %s", (escrito, fecha) => {
    expect(leerFechaEscrita(escrito)).toBe(fecha);
  });

  it.each(["31/02/2000", "14/13/1998", "14/05/98", "", "hoy"])("no inventa una fecha con «%s»", (escrito) => {
    expect(leerFechaEscrita(escrito)).toBeUndefined();
  });

  it("pone las barras mientras se escriben los números", () => {
    expect(escribirConBarras("1")).toBe("1");
    expect(escribirConBarras("14")).toBe("14");
    expect(escribirConBarras("140")).toBe("14/0");
    expect(escribirConBarras("1405")).toBe("14/05");
    expect(escribirConBarras("14051998")).toBe("14/05/1998");
    expect(escribirConBarras("14/05/19981")).toBe("14/05/1998");
    expect(escribirConBarras("14a/0b5")).toBe("14/05");
  });

  it("distingue las fechas que existen", () => {
    expect(esFechaReal("2024-02-29")).toBe(true);
    expect(esFechaReal("2026-02-29")).toBe(false);
    expect(esFechaReal("2026-2-1")).toBe(false);
  });

  it("arma las semanas de un mes desde el domingo, con días del mes anterior y del siguiente", () => {
    const semanas = semanasDelMes(2026, 12, 0);

    expect(semanas).toHaveLength(5);
    expect(semanas[0]).toEqual(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
    expect(semanas.at(-1)?.at(-1)).toBe("2027-01-02");
  });

  it("arma las semanas desde el lunes si así empieza la semana", () => {
    expect(semanasDelMes(2026, 12, 1)[0][0]).toBe("2026-11-30");
  });

  it("suma meses sin pasarse al mes siguiente", () => {
    expect(sumarMeses("2026-01-31", 1)).toBe("2026-02-28");
    expect(sumarMeses("2026-03-15", -12)).toBe("2025-03-15");
  });

  it("dice si una fecha está entre el mínimo y el máximo, si los hay", () => {
    expect(dentroDelRango("2026-12-06", { minimo: "2026-12-01", maximo: "2026-12-31" })).toBe(true);
    expect(dentroDelRango("2026-11-30", { minimo: "2026-12-01" })).toBe(false);
    expect(dentroDelRango("2027-01-01", { maximo: "2026-12-31" })).toBe(false);
    expect(dentroDelRango("2027-01-01", {})).toBe(true);
  });

  it.each([
    ["ArrowLeft", false, "2026-12-05"],
    ["ArrowRight", false, "2026-12-07"],
    ["ArrowUp", false, "2026-11-29"],
    ["ArrowDown", false, "2026-12-13"],
    ["Home", false, "2026-12-06"],
    ["End", false, "2026-12-12"],
    ["PageUp", false, "2026-11-06"],
    ["PageDown", false, "2026-01-06"],
    ["PageUp", true, "2025-12-06"],
    ["PageDown", true, "2027-12-06"],
  ])("con %s (Mayús: %s) mueve el día enfocado a %s", (tecla, mayus, esperado) => {
    const base = tecla === "PageDown" && !mayus ? "2025-12-06" : "2026-12-06";
    expect(moverPorTecla(base, tecla, mayus, 0)).toBe(esperado);
  });

  it("ignora las teclas que no mueven el día", () => {
    expect(moverPorTecla("2026-12-06", "a", false, 0)).toBeUndefined();
  });
});
