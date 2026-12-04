import { beforeEach, describe, expect, it, vi } from "vitest";
import { vistaDelPagoDePrueba } from "../../../../test/features/reservas/vista-del-pago-de-prueba";
import { autenticarPago, dejarAutenticacion, type RespuestaDelPago } from "../servicios/pago.api";
import { verificarConElBanco } from "../servicios/verificacion-del-banco";
import { seguirConElBanco } from "./seguir-con-el-banco";

vi.mock("../servicios/pago.api", () => ({ autenticarPago: vi.fn(), dejarAutenticacion: vi.fn() }));
vi.mock("../servicios/verificacion-del-banco", () => ({ verificarConElBanco: vi.fn() }));

const AUTENTICACION = { eci: "05", xid: "x", cavv: "c", protocolVersion: "2.1.0", directoryServerTransactionId: "d" };
const resultado = (cambios: object = {}): RespuestaDelPago => ({
  tipo: "resuelto",
  resultado: { codigo: "7K3Q9X", estado: "PENDIENTE_DE_PAGO", aprobado: false, mensaje: null, pideAutenticacion: false, ...cambios },
});
const cobro = (alVerificar = vi.fn(), cambios: { correo?: string; otroCorreo?: boolean } = {}) => ({
  codigo: "7K3Q9X",
  vista: vistaDelPagoDePrueba({ modo: "CULQI", credenciales: { llavePublica: "pk_test_publica" } }),
  token: "tkn_test_1",
  dispositivo: "huella-1",
  monto: "40.00",
  correo: "ana@correo.pe",
  otroCorreo: false,
  alVerificar,
  ...cambios,
});

describe("seguirConElBanco", () => {
  beforeEach(() => vi.resetAllMocks());

  it("si el banco no pide verificar, deja la respuesta como llegó", async () => {
    const aprobado = resultado({ aprobado: true, estado: "CONFIRMADA" });

    await expect(seguirConElBanco(aprobado, cobro())).resolves.toBe(aprobado);
    expect(verificarConElBanco).not.toHaveBeenCalled();
  });

  it("verifica la tarjeta con el monto en céntimos y el correo, y vuelve a pedir el cobro", async () => {
    const alVerificar = vi.fn();
    vi.mocked(verificarConElBanco).mockResolvedValue({ tipo: "verificada", autenticacion: AUTENTICACION });
    const confirmada = resultado({ aprobado: true, estado: "CONFIRMADA" });
    vi.mocked(autenticarPago).mockResolvedValue(confirmada);

    await expect(seguirConElBanco(resultado({ pideAutenticacion: true }), cobro(alVerificar))).resolves.toBe(confirmada);

    expect(alVerificar).toHaveBeenCalled();
    expect(verificarConElBanco).toHaveBeenCalledWith("pk_test_publica", { token: "tkn_test_1", centimos: 4000, correo: "ana@correo.pe" });
    expect(autenticarPago).toHaveBeenCalledWith("7K3Q9X", { token: "tkn_test_1", dispositivo: "huella-1", autenticacion: AUTENTICACION });
  });

  it("si el banco no verifica, deja el cobro y da el motivo de la verificación", async () => {
    vi.mocked(verificarConElBanco).mockResolvedValue({ tipo: "error", mensaje: "Tu banco no pudo verificar la tarjeta." });
    vi.mocked(dejarAutenticacion).mockResolvedValue(resultado({ mensaje: "Se dejó la verificación de la tarjeta." }));

    const final = await seguirConElBanco(resultado({ pideAutenticacion: true }), cobro());

    expect(dejarAutenticacion).toHaveBeenCalledWith("7K3Q9X");
    expect(final).toEqual(resultado({ mensaje: "Tu banco no pudo verificar la tarjeta." }));
    expect(autenticarPago).not.toHaveBeenCalled();
  });

  it("con otro correo para el pago, verifica y reenvía con ese correo", async () => {
    vi.mocked(verificarConElBanco).mockResolvedValue({ tipo: "verificada", autenticacion: AUTENTICACION });
    vi.mocked(autenticarPago).mockResolvedValue(resultado({ aprobado: true }));

    await seguirConElBanco(resultado({ pideAutenticacion: true }), cobro(vi.fn(), { correo: "otro@correo.pe", otroCorreo: true }));

    expect(verificarConElBanco).toHaveBeenCalledWith("pk_test_publica", { token: "tkn_test_1", centimos: 4000, correo: "otro@correo.pe" });
    expect(autenticarPago).toHaveBeenCalledWith("7K3Q9X", expect.objectContaining({ correo: "otro@correo.pe" }));
  });
});
