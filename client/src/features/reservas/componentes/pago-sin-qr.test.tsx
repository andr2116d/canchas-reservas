import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import { vistaDelPagoDePrueba } from "../../../../test/features/reservas/vista-del-pago-de-prueba";
import { consultarPago, pagarReserva, type ResultadoDelPago, type VistaDelPago } from "../servicios/pago.api";
import { PagoEnLinea } from "./pago-en-linea";

vi.mock("../servicios/pago.api", async (original) => ({ ...(await original()), consultarPago: vi.fn(), pagarReserva: vi.fn(), verificarQr: vi.fn() }));

const RESERVA = miReservaDePrueba();
const sinQr = (cambios: Partial<VistaDelPago> = {}) =>
  vistaDelPagoDePrueba({ conQr: null, maximoDeCobros: 2, ...cambios });

async function mostrar(vista: VistaDelPago = sinQr(), despues?: VistaDelPago) {
  const usuario = userEvent.setup();
  vi.mocked(consultarPago).mockResolvedValueOnce({ tipo: "vista", vista }).mockResolvedValue({ tipo: "vista", vista: despues ?? vista });
  render(<PagoEnLinea reserva={RESERVA} />, { wrapper: ProveedorDeAvisos });
  await screen.findByRole("radio", { name: /Adelanto/ });
  return usuario;
}

const resultado = (cambios: Partial<ResultadoDelPago> = {}) => ({
  tipo: "resuelto" as const,
  resultado: { codigo: "7K3Q9X", estado: "PENDIENTE_DE_PAGO", aprobado: true, mensaje: null, pideAutenticacion: false, ...cambios },
});

describe("PagoEnLinea sin QR", () => {
  beforeEach(() => vi.resetAllMocks());

  it("muestra solo Yape y tarjeta, dice hasta 2 medios y aclara que el resto del adelanto se paga en caja", async () => {
    await mostrar();

    expect(screen.getByRole("radio", { name: /Adelanto/ })).toHaveAccessibleDescription("Los S/ 40.00 restantes se pagan solo en caja al llegar.");
    expect(screen.getByRole("radio", { name: /Total/ })).toHaveAccessibleDescription("No pagas nada en caja al llegar.");
    expect(screen.getByRole("checkbox", { name: "Yape" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Tarjeta/ })).toBeChecked();
    expect(screen.queryByRole("checkbox", { name: "QR" })).not.toBeInTheDocument();
    expect(screen.getByText("Hasta 2 medios, cobrados juntos con un solo botón.")).toBeInTheDocument();
    expect(screen.queryByText(/3 medios|3 partes|QR/i)).not.toBeInTheDocument();
  });

  it.each(["Yape", "tarjeta"])("no deja pasar la cuenta ni conservar el otro medio si %s cubre los seis soles", async (nombre) => {
    const usuario = await mostrar(sinQr({ falta: { ADELANTO: "6.00", TOTAL: "12.00" } }));
    await usuario.click(screen.getByRole("checkbox", { name: "Yape" }));
    const campo = screen.getByLabelText("Con " + nombre);

    await usuario.clear(campo);
    await usuario.paste("9");
    expect(campo).not.toHaveValue("9");
    await usuario.clear(campo);
    await usuario.paste("6.01");
    expect(campo).not.toHaveValue("6.01");

    await usuario.clear(campo);
    await usuario.paste("6");
    expect(screen.getByRole("checkbox", { name: /Tarjeta/ }).matches(":checked")).toBe(nombre === "tarjeta");
    expect(screen.getByRole("checkbox", { name: "Yape" }).matches(":checked")).toBe(nombre === "Yape");
  });

  it("permite borrar con retroceso el monto inicial de tarjeta para repartirlo sin desmarcar Yape", async () => {
    const usuario = await mostrar(sinQr({ falta: { ADELANTO: "6.00", TOTAL: "12.00" } }));
    await usuario.click(screen.getByRole("checkbox", { name: "Yape" }));
    const tarjeta = screen.getByLabelText("Con tarjeta");

    await usuario.click(tarjeta);
    await usuario.keyboard("{Backspace}{Backspace}{Backspace}{Backspace}2");

    expect(screen.getByRole("checkbox", { name: "Yape" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Tarjeta/ })).toBeChecked();
    expect(tarjeta).toHaveValue("2");
    expect(screen.getByLabelText("Con Yape")).toHaveValue("4.00");
  });

  it("al cambiar de Total a Adelanto limpia el reparto previo para no dejar un monto mayor al adelanto", async () => {
    const usuario = await mostrar();
    await usuario.click(screen.getByRole("radio", { name: /Total/ }));
    await usuario.click(screen.getByRole("checkbox", { name: "Yape" }));
    await usuario.type(screen.getByLabelText("Con Yape"), "50");

    await usuario.click(screen.getByRole("radio", { name: /Adelanto/ }));

    expect(screen.getByLabelText("Con Yape")).toHaveValue("");
    expect(screen.getByLabelText("Con tarjeta")).toHaveValue("40.00");
  });

  it("con saldo por debajo de S/ 6.00 no avisa mínimos del QR y deja pagar con tarjeta o Yape", async () => {
    const usuario = await mostrar(sinQr({ falta: { ADELANTO: "1.50", TOTAL: "3.00" } }));

    expect(screen.queryByText(/requiere al menos/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Simular pago aprobado de S/ 1.50" })).toBeEnabled();
    await usuario.click(screen.getByRole("checkbox", { name: "Yape" }));
    await usuario.type(screen.getByLabelText("Con Yape"), "0.50");
    expect(screen.getByLabelText("Con tarjeta")).toHaveValue("1.00");
    expect(screen.getByRole("button", { name: "Simular pago aprobado de S/ 1.50" })).toBeEnabled();
  });

  it("tras una parte aprobada pide un solo medio para el segundo pago y bloquea elegir dos", async () => {
    const despues = sinQr({ falta: { ADELANTO: "10.00", TOTAL: "50.00" }, cobrosAprobados: 1 });
    const usuario = await mostrar(sinQr(), despues);
    vi.mocked(pagarReserva).mockResolvedValueOnce(resultado()).mockResolvedValueOnce(resultado({ aprobado: false, mensaje: "Rechazada." }));
    await usuario.click(screen.getByRole("checkbox", { name: "Yape" }));
    await usuario.type(screen.getByLabelText("Con Yape"), "30");
    await usuario.click(screen.getByRole("checkbox", { name: /Acepto la regla de cancelación/ }));

    await usuario.click(screen.getByRole("button", { name: "Simular pago aprobado de S/ 40.00" }));

    expect(await screen.findByText("Te queda un pago: elige un medio.")).toBeInTheDocument();
    await usuario.click(screen.getByRole("checkbox", { name: "Yape" }));
    expect(screen.getByText("Te queda 1 pago: elige un solo medio.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Simular pago aprobado de S/ 10.00" })).toBeDisabled();
  });

  it("si ya se alcanzaron los 2 cobros permitidos y queda saldo, lo avisa y deshabilita el pago", async () => {
    await mostrar(sinQr({ cobrosAprobados: 2, falta: { ADELANTO: "0.00", TOTAL: "20.00" } }));
    const usuario = userEvent.setup();
    await usuario.click(screen.getByRole("radio", { name: /Total/ }));

    expect(screen.getByText("Ya se hicieron los pagos permitidos para esta reserva.")).toBeInTheDocument();
    expect(screen.queryByText(/Te queda un pago|Te quedan 0 pagos/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Simular pago aprobado de S/ 20.00" })).toBeDisabled();
  });

  it("si el crédito cubre todo, confirma sin mostrar medios", async () => {
    const usuario = await mostrar(sinQr({ credito: "40.00", falta: { ADELANTO: "0.00", TOTAL: "40.00" } }));
    vi.mocked(pagarReserva).mockResolvedValue(resultado({ estado: "CONFIRMADA" }));
    await usuario.click(screen.getByRole("checkbox", { name: /Acepto la regla de cancelación/ }));

    await usuario.click(screen.getByRole("button", { name: "Confirmar con mi crédito" }));

    expect(pagarReserva).toHaveBeenCalledWith("7K3Q9X", expect.objectContaining({ medio: "TARJETA", monto: "0.00" }));
  });

  it("si ya había un QR abierto antes de desactivarlo, sigue mostrándolo para terminar", async () => {
    vi.mocked(consultarPago).mockResolvedValue({
      tipo: "vista",
      vista: sinQr({ estado: "PENDIENTE_DE_VALIDACION", qrEnCurso: { monto: "20.00", venceEn: "2026-11-27T15:15:00.000Z" } }),
    });
    render(<PagoEnLinea reserva={RESERVA} />, { wrapper: ProveedorDeAvisos });

    expect(await screen.findByRole("heading", { name: "Escanea y paga S/ 20.00" })).toBeInTheDocument();
  });
});
