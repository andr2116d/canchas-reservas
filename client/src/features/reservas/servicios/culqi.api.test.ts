import { afterEach, describe, expect, it, vi } from "vitest";
import { crearTokenDeTarjeta, crearTokenDeYape } from "./culqi.api";

const LLAVE = "pk_test_publica";
const responder = (estado: number, cuerpo: unknown) =>
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(cuerpo), { status: estado }));
const tarjeta = { numero: "4111 1111 1111 1111", vencimiento: "09/30", cvv: "123", correo: "ana@correo.pe" };

describe("tokens de Culqi en el navegador", () => {
  afterEach(() => vi.restoreAllMocks());

  it("envía la tarjeta directo a Culqi con la llave pública, sin credenciales del sitio", async () => {
    const fetch = responder(201, { object: "token", id: "tkn_test_abc123" });

    await expect(crearTokenDeTarjeta(LLAVE, tarjeta)).resolves.toEqual({ tipo: "token", id: "tkn_test_abc123" });

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://secure.culqi.com/v2/tokens");
    expect(init?.headers).toEqual({ Authorization: "Bearer pk_test_publica", "Content-Type": "application/json" });
    expect(init?.credentials).toBe("omit");
    expect(JSON.parse(String(init?.body))).toEqual({
      card_number: "4111111111111111",
      cvv: "123",
      expiration_month: "09",
      expiration_year: "2030",
      email: "ana@correo.pe",
    });
  });

  it("crea el token de Yape con el celular, el código de aprobación y el monto en céntimos", async () => {
    const fetch = responder(201, { object: "token", id: "ype_test_abc123" });

    await expect(crearTokenDeYape(LLAVE, { celular: "900000001", codigo: "123456", monto: "49.90" })).resolves.toEqual({
      tipo: "token",
      id: "ype_test_abc123",
    });

    expect(fetch.mock.calls[0][0]).toBe("https://secure.culqi.com/v2/tokens/yape");
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ number_phone: "900000001", otp: "123456", amount: "4990" });
  });

  it("un rechazo de Culqi da su mensaje para quien paga", async () => {
    responder(400, { object: "error", type: "card_error", user_message: "El número de tarjeta no es válido." });

    await expect(crearTokenDeTarjeta(LLAVE, tarjeta)).resolves.toEqual({ tipo: "error", mensaje: "El número de tarjeta no es válido." });
  });

  it("un error sin mensaje, o una respuesta que no es un token, da uno propio", async () => {
    responder(500, "no es json");
    await expect(crearTokenDeTarjeta(LLAVE, tarjeta)).resolves.toEqual({
      tipo: "error",
      mensaje: "No pudimos validar los datos con el banco. Revísalos e inténtalo de nuevo.",
    });

    vi.restoreAllMocks();
    responder(201, { object: "token", id: "<script>" });
    await expect(crearTokenDeTarjeta(LLAVE, tarjeta)).resolves.toMatchObject({ tipo: "error" });
  });

  it("sin conexión lo dice", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(crearTokenDeYape(LLAVE, { celular: "900000001", codigo: "123456", monto: "10" })).resolves.toEqual({
      tipo: "error",
      mensaje: "No pudimos conectar con el banco. Revisa tu conexión e inténtalo de nuevo.",
    });
  });
});
