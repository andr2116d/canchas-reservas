import { describe, expect, it } from "vitest";
import { cabecerasParaLaApi } from "./cabeceras-para-la-api";

describe("cabecerasParaLaApi", () => {
  it("envía la cookie de la sesión", () => {
    expect(cabecerasParaLaApi("sesion=abc")).toEqual({ cookie: "sesion=abc" });
  });

  it("reenvía la IP de quien visita la página para que la API cuente sus límites por persona", () => {
    expect(cabecerasParaLaApi("sesion=abc", "190.42.10.5")).toEqual({
      cookie: "sesion=abc",
      "x-forwarded-for": "190.42.10.5",
    });
  });

  it("de una cadena de proxies reenvía solo la última IP, la que agregó el proxy de confianza", () => {
    expect(cabecerasParaLaApi("sesion=abc", "1.2.3.4, 190.42.10.5")).toEqual({
      cookie: "sesion=abc",
      "x-forwarded-for": "190.42.10.5",
    });
  });

  it("con dos proxies de confianza delante, como CloudFront y el balanceador, toma la IP que agregó el primero", () => {
    expect(cabecerasParaLaApi("sesion=abc", "1.2.3.4, 190.42.10.5, 54.230.1.9", 2)).toEqual({
      cookie: "sesion=abc",
      "x-forwarded-for": "190.42.10.5",
    });
  });

  it("si la cadena es más corta que los proxies de confianza, toma la primera IP", () => {
    expect(cabecerasParaLaApi("sesion=abc", "190.42.10.5", 2)).toEqual({
      cookie: "sesion=abc",
      "x-forwarded-for": "190.42.10.5",
    });
  });
});
