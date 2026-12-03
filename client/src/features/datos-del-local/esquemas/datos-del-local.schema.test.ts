import { describe, expect, it } from "vitest";
import { esquemaDeDatosDelLocal } from "./datos-del-local.schema";

const VALIDOS = {
  razonSocial: "Inversiones La Previa S.A.C.",
  ruc: "20131312955",
  direccion: "Av. América Sur 1234",
  distrito: "VICTOR_LARCO_HERRERA",
  celular: "987654321",
  fijo: "",
  correo: "contacto@laprevia.pe",
  horarioDeOficina: { dias: ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES"], abre: "08:00", cierra: "16:00" },
};

const errores = (datos: object) => {
  const leido = esquemaDeDatosDelLocal.safeParse({ ...VALIDOS, ...datos });
  return leido.success ? {} : Object.fromEntries(leido.error.issues.map((i) => [i.path.join("."), i.message]));
};

describe("esquemaDeDatosDelLocal", () => {
  it("acepta datos válidos con solo celular o solo fijo", () => {
    expect(errores({})).toEqual({});
    expect(errores({ celular: "", fijo: "044123456" })).toEqual({});
  });

  it("pide al menos un teléfono", () => {
    expect(errores({ celular: "", fijo: "" })).toEqual({ celular: "Ingresa al menos un teléfono: celular o fijo." });
  });

  it("revisa el formato de cada teléfono y del correo", () => {
    expect(errores({ celular: "812345678", fijo: "944123456", correo: "contacto@" })).toEqual({
      celular: "El celular debe empezar con 9.",
      fijo: "El teléfono fijo empieza con el código de ciudad: 0.",
      correo: "El correo no tiene un formato válido.",
    });
  });

  it("pide el correo del local sin hablarle a quien escribe", () => {
    expect(errores({ correo: " " })).toEqual({ correo: "Ingresa el correo." });
  });

  it("el horario de oficina tiene al menos un día y cierra después de abrir", () => {
    expect(errores({ horarioDeOficina: { dias: [], abre: "08:00", cierra: "16:00" } })).toEqual({ "horarioDeOficina.dias": "Elige al menos un día de atención." });
    expect(errores({ horarioDeOficina: { dias: ["LUNES"], abre: "16:00", cierra: "08:00" } })).toEqual({ "horarioDeOficina.cierra": "El cierre debe ser después de la apertura." });
  });

  it("pide elegir un distrito de la lista", () => {
    expect(errores({ distrito: "MIRAFLORES" })).toEqual({ distrito: "Elige el distrito." });
  });
});
