import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import { vistaDelPagoDePrueba } from "../../../../test/features/reservas/vista-del-pago-de-prueba";
import { abrirCheckout } from "../servicios/checkout-de-culqi";
import { consultarPago, pagarReserva } from "../servicios/pago.api";
import { huellaDelDispositivo } from "../servicios/verificacion-del-banco";
import { PagoEnLinea } from "./pago-en-linea";

vi.mock("../servicios/checkout-de-culqi", () => ({ abrirCheckout: vi.fn() }));
vi.mock("../servicios/pago.api", async (original) => ({ ...(await original()), consultarPago: vi.fn(), pagarReserva: vi.fn(), verificarQr: vi.fn() }));
vi.mock("../servicios/verificacion-del-banco", async (original) => ({
  ...await original<typeof import("../servicios/verificacion-del-banco")>(),
  huellaDelDispositivo: vi.fn(),
}));

const vista = vistaDelPagoDePrueba({ modo: "CULQI", credenciales: { llavePublica: "pk_test", formulario: "CHECKOUT_CUSTOM" } });
const reserva = miReservaDePrueba();
const aprobado = { tipo: "resuelto" as const, resultado: { codigo: reserva.codigo, estado: "PENDIENTE_DE_PAGO", aprobado: true, mensaje: null, pideAutenticacion: false } };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(consultarPago).mockResolvedValue({ tipo: "vista", vista });
  vi.mocked(huellaDelDispositivo).mockResolvedValue("huella");
});

async function mostrar() {
  const usuario = userEvent.setup();
  render(<PagoEnLinea reserva={reserva} />, { wrapper: ProveedorDeAvisos });
  await usuario.click(await screen.findByRole("checkbox", { name: /Acepto la regla/ }));
  return usuario;
}

it("abre un formulario por importe en orden Yape y tarjeta, conserva la huella y cobra con los tokens", async () => {
  const usuario = await mostrar();
  vi.mocked(abrirCheckout).mockResolvedValueOnce({ tipo: "token", id: "tkn_yape" }).mockResolvedValueOnce({ tipo: "token", id: "tkn_tarjeta" });
  vi.mocked(pagarReserva).mockResolvedValueOnce(aprobado).mockResolvedValueOnce({ ...aprobado, resultado: { ...aprobado.resultado, estado: "CONFIRMADA" } });
  expect(screen.queryByLabelText(/Número de la tarjeta/)).not.toBeInTheDocument();
  await usuario.click(screen.getByRole("radio", { name: /Total/ }));
  await usuario.click(screen.getByRole("checkbox", { name: "Yape" }));
  await usuario.type(screen.getByLabelText("Con Yape"), "20");

  await usuario.click(screen.getByRole("button", { name: "Pagar S/ 80.00" }));

  expect(await screen.findByText("Pago recibido: tu reserva está confirmada.")).toBeInTheDocument();
  expect(vi.mocked(abrirCheckout).mock.calls.map(([p]) => [p.medio, p.monto])).toEqual([["YAPE", "20.00"], ["TARJETA", "60.00"]]);
  expect(vi.mocked(pagarReserva).mock.calls.map(([, p]) => [p.token, p.dispositivo])).toEqual([["tkn_yape", undefined], ["tkn_tarjeta", "huella"]]);
});

it("cancela desde el teclado y detiene el plan sin registrar el cargo", async () => {
  const usuario = await mostrar();
  vi.mocked(abrirCheckout).mockImplementation(({ senal }) => new Promise((resolver) => {
    senal?.addEventListener("abort", () => resolver({ tipo: "cerrado" }), { once: true });
  }));
  await usuario.dblClick(screen.getByRole("button", { name: "Pagar S/ 40.00" }));
  expect(await screen.findByText("Parte 1 de 1 · Tarjeta · S/ 40.00")).toBeInTheDocument();
  expect(abrirCheckout).toHaveBeenCalledTimes(1);

  const cancelar = screen.getByRole("button", { name: "Cerrar formulario" });
  cancelar.focus();
  await usuario.keyboard("{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("No se pagó la parte con tarjeta.");
  expect(pagarReserva).not.toHaveBeenCalled();
});

it("si el crédito cubre lo que falta, confirma sin abrir el formulario de Culqi", async () => {
  vi.mocked(consultarPago).mockResolvedValue({ tipo: "vista", vista: { ...vista, credito: "40.00", falta: { ADELANTO: "0.00", TOTAL: "40.00" } } });
  const usuario = await mostrar();
  vi.mocked(pagarReserva).mockResolvedValueOnce({ ...aprobado, resultado: { ...aprobado.resultado, estado: "CONFIRMADA" } });
  expect(screen.queryByRole("region", { name: "Pago con Culqi" })).not.toBeInTheDocument();

  await usuario.click(screen.getByRole("button", { name: "Confirmar con mi crédito" }));

  expect(await screen.findByText("Pago recibido: tu reserva está confirmada.")).toBeInTheDocument();
  expect(abrirCheckout).not.toHaveBeenCalled();
  expect(vi.mocked(pagarReserva).mock.calls.map(([, p]) => [p.monto, p.token])).toEqual([["0.00", ""]]);
});

it("ignora una credencial tardía cuando se sale de la página", async () => {
  const usuario = await mostrar();
  let entregarToken: (resultado: { tipo: "token"; id: string }) => void = () => undefined;
  vi.mocked(abrirCheckout).mockImplementation(() => new Promise((resolver) => { entregarToken = resolver; }));
  await usuario.click(screen.getByRole("button", { name: "Pagar S/ 40.00" }));
  expect(await screen.findByRole("button", { name: "Cerrar formulario" })).toBeInTheDocument();

  window.dispatchEvent(new Event("pagehide"));
  entregarToken({ tipo: "token", id: "tkn_tarjeta" });

  expect(await screen.findByRole("button", { name: "Pagar S/ 40.00" })).toBeEnabled();
  expect(pagarReserva).not.toHaveBeenCalled();
});
