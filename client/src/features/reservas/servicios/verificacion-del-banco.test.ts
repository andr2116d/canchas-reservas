import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const AUTENTICACION = {
  eci: "05",
  xid: "MDAwMDAwMDAwMDAwMDAwMDAwMDE=",
  cavv: "AAABBBCCC111222333444555666=",
  protocolVersion: "2.1.0",
  directoryServerTransactionId: "6f0a6c4e-0f4e-4d2e-9c1a-1b2c3d4e5f60",
};

function unaBiblioteca() {
  return {
    publicKey: "",
    settings: undefined as unknown,
    options: undefined as unknown,
    generateDevice: vi.fn().mockResolvedValue("8019959c-fab1-49eb-bbbe-b846d308d8df"),
    initAuthentication: vi.fn().mockResolvedValue(undefined),
    reset: vi.fn(),
  };
}

/** Simula que el script de Culqi carga y deja la biblioteca en la ventana. */
function alCargarElScript(biblioteca: ReturnType<typeof unaBiblioteca> | undefined) {
  const agregar = document.body.append.bind(document.body);
  vi.spyOn(document.body, "append").mockImplementation((...nodos) => {
    agregar(...nodos);
    const script = nodos[0] as HTMLScriptElement;
    window.Culqi3DS = biblioteca as never;
    queueMicrotask(() => script.onload?.(new Event("load")));
  });
}

const enviarDesde = (origen: string, datos: unknown) => window.dispatchEvent(new MessageEvent("message", { data: datos, origin: origen }));

describe("verificación del banco (3DS)", () => {
  let modulo: typeof import("./verificacion-del-banco");
  beforeEach(async () => {
    vi.resetModules();
    modulo = await import("./verificacion-del-banco");
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete window.Culqi3DS;
    document.querySelectorAll("script").forEach((script) => script.remove());
  });

  it("carga la biblioteca de Culqi una sola vez y le da la llave pública", async () => {
    const biblioteca = unaBiblioteca();
    alCargarElScript(biblioteca);

    await modulo.huellaDelDispositivo("pk_test_publica");
    await modulo.huellaDelDispositivo("pk_test_publica");

    const scripts = document.querySelectorAll(`script[src="${modulo.BIBLIOTECA_3DS}"]`);
    expect(scripts).toHaveLength(1);
    expect(biblioteca.publicKey).toBe("pk_test_publica");
  });

  it("da la huella del dispositivo; si falla, el pago sigue sin ella", async () => {
    const biblioteca = unaBiblioteca();
    alCargarElScript(biblioteca);
    await expect(modulo.huellaDelDispositivo("pk_test_publica")).resolves.toBe("8019959c-fab1-49eb-bbbe-b846d308d8df");

    biblioteca.generateDevice.mockResolvedValue(null);
    await expect(modulo.huellaDelDispositivo("pk_test_publica")).resolves.toBeUndefined();
  });

  it("sin la biblioteca (bloqueada o sin conexión) no hay huella", async () => {
    alCargarElScript(undefined);

    await expect(modulo.huellaDelDispositivo("pk_test_publica")).resolves.toBeUndefined();
  });

  it("configura el cobro, abre la verificación del token y devuelve lo que respondió el banco", async () => {
    const biblioteca = unaBiblioteca();
    alCargarElScript(biblioteca);

    const resultado = modulo.verificarConElBanco("pk_test_publica", { token: "tkn_test_1", centimos: 3000, correo: "ana@correo.pe" });
    await vi.waitFor(() => expect(biblioteca.initAuthentication).toHaveBeenCalledWith("tkn_test_1"));
    enviarDesde(window.location.origin, { loading: true });
    enviarDesde(window.location.origin, { parameters3DS: AUTENTICACION });

    await expect(resultado).resolves.toEqual({ tipo: "verificada", autenticacion: AUTENTICACION });
    expect(biblioteca.reset).toHaveBeenCalled();
    expect(biblioteca.settings).toEqual({
      charge: { totalAmount: 3000, returnUrl: `${window.location.origin}/verificacion-del-banco`, currency: "PEN" },
      card: { email: "ana@correo.pe" },
    });
  });

  it("ignora los mensajes de otro origen", async () => {
    const biblioteca = unaBiblioteca();
    alCargarElScript(biblioteca);

    const resultado = modulo.verificarConElBanco("pk_test_publica", { token: "tkn_test_1", centimos: 3000, correo: "ana@correo.pe" });
    await vi.waitFor(() => expect(biblioteca.initAuthentication).toHaveBeenCalled());
    enviarDesde("https://otro.sitio", { parameters3DS: { ...AUTENTICACION, cavv: "falso" } });
    enviarDesde(window.location.origin, { parameters3DS: AUTENTICACION });

    await expect(resultado).resolves.toEqual({ tipo: "verificada", autenticacion: AUTENTICACION });
  });

  it("si el banco no verifica la tarjeta, lo dice sin cobrar", async () => {
    const biblioteca = unaBiblioteca();
    alCargarElScript(biblioteca);

    const resultado = modulo.verificarConElBanco("pk_test_publica", { token: "tkn_test_1", centimos: 3000, correo: "ana@correo.pe" });
    await vi.waitFor(() => expect(biblioteca.initAuthentication).toHaveBeenCalled());
    enviarDesde(window.location.origin, { error: "No se pudo autenticar la transacción" });

    await expect(resultado).resolves.toMatchObject({ tipo: "error", mensaje: expect.stringMatching(/No se cobró nada/) });
  });

  it("si la biblioteca no abre la verificación, termina con un error", async () => {
    const biblioteca = unaBiblioteca();
    biblioteca.initAuthentication.mockRejectedValue(new Error("falló"));
    alCargarElScript(biblioteca);

    const resultado = await modulo.verificarConElBanco("pk_test_publica", { token: "tkn_test_1", centimos: 3000, correo: "ana@correo.pe" });

    expect(resultado.tipo).toBe("error");
  });
});
