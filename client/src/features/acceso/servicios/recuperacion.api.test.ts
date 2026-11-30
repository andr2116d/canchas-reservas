import { afterEach, describe, expect, it, vi } from "vitest";
import { cambiarConEnlace, pedirRecuperacion } from "./recuperacion.api";

function responder(estado: number, cuerpo?: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status: estado })),
  );
}

describe("pedirRecuperacion", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("envía el correo y devuelve el mensaje del server", async () => {
    responder(200, { mensaje: "Si el correo está registrado, te enviamos un enlace." });

    const resultado = await pedirRecuperacion("valeria@gmail.com");

    expect(resultado).toEqual({ tipo: "recibido", mensaje: "Si el correo está registrado, te enviamos un enlace." });
    expect(fetch).toHaveBeenCalledWith(
      "/api/recuperaciones/pedido",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ correo: "valeria@gmail.com" }) }),
    );
  });

  it("explica el rechazo, como demasiados intentos", async () => {
    responder(429, { mensaje: "Hubo demasiados intentos. Espera un momento y vuelve a intentarlo.", errores: {} });

    await expect(pedirRecuperacion("valeria@gmail.com")).resolves.toEqual({
      tipo: "error",
      mensaje: "Hubo demasiados intentos. Espera un momento y vuelve a intentarlo.",
    });
  });

  it("avisa si no hay conexión", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("falló")));

    expect((await pedirRecuperacion("valeria@gmail.com")).tipo).toBe("error");
  });
});

describe("cambiarConEnlace", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("envía el código en el cuerpo, no en la dirección", async () => {
    responder(204);

    await expect(cambiarConEnlace("abc123", "nueva2026")).resolves.toEqual({ tipo: "cambiada" });

    expect(fetch).toHaveBeenCalledWith(
      "/api/recuperaciones/cambio",
      expect.objectContaining({ body: JSON.stringify({ codigo: "abc123", contrasena: "nueva2026" }) }),
    );
  });

  it.each([{ enlace: "Este enlace ya no sirve. Pide uno nuevo." }, { codigo: "Este enlace ya no sirve. Pide uno nuevo." }])(
    "un enlace que ya no sirve se distingue de los demás errores",
    async (errores) => {
      responder(400, { mensaje: "Revisa los datos marcados.", errores });

      await expect(cambiarConEnlace("abc123", "nueva2026")).resolves.toEqual({
        tipo: "enlace-invalido",
        mensaje: "Este enlace ya no sirve. Pide uno nuevo.",
      });
    },
  );

  it("devuelve el error de la contraseña para mostrarlo junto al campo", async () => {
    responder(400, { mensaje: "Revisa los datos marcados.", errores: { contrasena: "La contraseña debe incluir al menos un número." } });

    await expect(cambiarConEnlace("abc123", "sinnumeros")).resolves.toEqual({
      tipo: "datos-rechazados",
      errores: { contrasena: "La contraseña debe incluir al menos un número." },
    });
  });
});
