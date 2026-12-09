import { afterEach, describe, expect, it, vi } from "vitest";
import { consultarDni } from "./consulta-de-dni.api";

function responderCon(estado: number, cuerpo: unknown) {
  const pedir = vi.fn().mockResolvedValue(new Response(JSON.stringify(cuerpo), { status: estado }));
  vi.stubGlobal("fetch", pedir);
  return pedir;
}

describe("consultarDni", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("envía el DNI y el desafío por POST y devuelve los nombres", async () => {
    const pedir = responderCon(200, { tipo: "encontrado", nombres: "Valeria", apellidos: "Leon Paredes" });

    const resultado = await consultarDni("45678912", "solucion");

    expect(resultado).toEqual({ tipo: "encontrado", nombres: "Valeria", apellidos: "Leon Paredes" });
    const [ruta, opciones] = pedir.mock.calls[0] as [string, RequestInit];
    expect(ruta).toBe("/api/consultas-de-dni");
    expect(opciones.method).toBe("POST");
    expect(JSON.parse(String(opciones.body))).toEqual({ dni: "45678912", desafio: "solucion" });
  });

  it("devuelve que no lo encontró o que el DNI ya tiene cuenta", async () => {
    responderCon(200, { tipo: "no-encontrado" });
    expect(await consultarDni("45678912", "s")).toEqual({ tipo: "no-encontrado" });

    responderCon(200, { tipo: "con-cuenta" });
    expect(await consultarDni("45678912", "s")).toEqual({ tipo: "con-cuenta" });
  });

  it("un rechazo, el límite de intentos o una respuesta extraña dejan escribir a mano", async () => {
    for (const [estado, cuerpo] of [
      [400, { errores: { desafio: "Espera" } }],
      [429, {}],
      [200, { tipo: "encontrado", nombres: 7 }],
      [200, { tipo: "otro" }],
    ] as const) {
      responderCon(estado, cuerpo);
      expect(await consultarDni("45678912", "s")).toEqual({ tipo: "no-disponible" });
    }
  });

  it("sin conexión, la búsqueda no está disponible", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("sin red")));

    expect(await consultarDni("45678912", undefined)).toEqual({ tipo: "no-disponible" });
  });
});
