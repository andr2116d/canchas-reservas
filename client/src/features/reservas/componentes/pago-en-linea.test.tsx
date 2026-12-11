import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import { vistaDelPagoDePrueba } from "../../../../test/features/reservas/vista-del-pago-de-prueba";
import { consultarPago, pagarReserva, type ResultadoDelPago, type VistaDelPago } from "../servicios/pago.api";
import { consultarRuc } from "../servicios/consulta-de-ruc.api";
import { PagoEnLinea } from "./pago-en-linea";

vi.mock("../servicios/pago.api", async (original) => ({ ...(await original()), consultarPago: vi.fn(), pagarReserva: vi.fn(), verificarQr: vi.fn() }));
vi.mock("../servicios/consulta-de-ruc.api", () => ({ consultarRuc: vi.fn() }));

const RESERVA = miReservaDePrueba({
  plazos: [
    { hasta: "2026-11-28T00:00:00.000Z", porcentaje: 100, ofreceCredito: true },
    { hasta: "2026-11-29T00:00:00.000Z", porcentaje: 0, ofreceCredito: false },
  ],
});
const CULQI = { modo: "CULQI" as const, credenciales: { llavePublica: "pk_test_publica" } };

async function mostrar(vista: VistaDelPago = vistaDelPagoDePrueba(), despues?: VistaDelPago) {
  const usuario = userEvent.setup();
  vi.mocked(consultarPago).mockResolvedValueOnce({ tipo: "vista", vista }).mockResolvedValue({ tipo: "vista", vista: despues ?? vista });
  render(<PagoEnLinea reserva={RESERVA} />, { wrapper: ProveedorDeAvisos });
  await screen.findByRole("radio", { name: /Adelanto/ });
  return usuario;
}

type Usuario = ReturnType<typeof userEvent.setup>;
const aceptar = (usuario: Usuario) => usuario.click(screen.getByRole("checkbox", { name: /Acepto la regla de cancelación/ }));
const aprobar = (usuario: Usuario) => usuario.click(screen.getByRole("button", { name: /Simular pago aprobado/ }));
const medio = (usuario: Usuario, nombre: string) => usuario.click(screen.getByRole("checkbox", { name: new RegExp(nombre) }));
const resultado = (cambios: Partial<ResultadoDelPago> = {}) => ({
  tipo: "resuelto" as const,
  resultado: { codigo: "7K3Q9X", estado: "PENDIENTE_DE_PAGO", aprobado: true, mensaje: null, pideAutenticacion: false, ...cambios },
});

describe("PagoEnLinea", () => {
  beforeEach(() => vi.resetAllMocks());

  it("propone el adelanto con tarjeta, avisa que es una prueba y muestra la regla en soles con los documentos", async () => {
    await mostrar();

    expect(screen.getByRole("radio", { name: /Adelanto · S\/ 40.00/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Tarjeta/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "Simular pago aprobado de S/ 40.00" })).toBeInTheDocument();
    expect(screen.getByText("Modo de prueba: no se cobra dinero.")).toBeInTheDocument();
    expect(screen.getByText(/se devuelven S\/ 40.00 del adelanto/)).toBeInTheDocument();
    for (const documento of ["Términos y condiciones", "Cancelaciones y devoluciones", "Privacidad", "Libro de Reclamaciones"])
      expect(screen.getByRole("link", { name: documento })).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("checkbox", { name: /Acepto la regla de cancelación/ })).not.toBeChecked();
  });

  it("dice que los montos van en múltiplos de 10 céntimos, redondeados a favor del jugador", async () => {
    await mostrar();

    expect(screen.getByText("Los montos van en múltiplos de 10 céntimos, redondeados a tu favor.")).toBeInTheDocument();
  });

  it("cada medio muestra su logo: tarjetas, Yape y QR", async () => {
    await mostrar();

    expect(screen.getByRole("checkbox", { name: /Tarjeta/ }).closest("label")).toContainElement(screen.getByRole("img", { name: "Visa" }));
    expect(screen.getByRole("checkbox", { name: "Yape" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "QR" })).toBeInTheDocument();
  });

  it("sin aceptar la regla no envía nada", async () => {
    const usuario = await mostrar();

    await aprobar(usuario);

    expect(screen.getByText("Acepta la regla de cancelación de esta reserva.")).toBeInTheDocument();
    expect(pagarReserva).not.toHaveBeenCalled();
  });

  it("con un solo botón cobra Yape y después la tarjeta, que completa lo que falta", async () => {
    const usuario = await mostrar();
    vi.mocked(pagarReserva).mockResolvedValueOnce(resultado()).mockResolvedValueOnce(resultado({ estado: "CONFIRMADA" }));
    await usuario.click(screen.getByRole("radio", { name: /Total/ }));
    await medio(usuario, "Yape");
    await usuario.type(screen.getByLabelText("Con Yape"), "30");
    expect(screen.getByLabelText("Con tarjeta")).toHaveValue("50.00");
    await aceptar(usuario);

    await usuario.click(screen.getByRole("button", { name: "Simular pago aprobado de S/ 80.00" }));

    expect(vi.mocked(pagarReserva).mock.calls.map(([, pedido]) => [pedido.medio, pedido.monto, pedido.objetivo])).toEqual([
      ["YAPE", "30", "TOTAL"],
      ["TARJETA", "50.00", "TOTAL"],
    ]);
    expect(await screen.findByRole("status")).toHaveTextContent("Pago recibido: tu reserva está confirmada.");
  });

  it("si una parte falla, se detiene, muestra lo cobrado y deja pagar lo que falta", async () => {
    const usuario = await mostrar(vistaDelPagoDePrueba(), vistaDelPagoDePrueba({ falta: { ADELANTO: "10.00", TOTAL: "50.00" }, cobrosAprobados: 1 }));
    vi.mocked(pagarReserva).mockResolvedValueOnce(resultado()).mockResolvedValueOnce(resultado({ aprobado: false, mensaje: "Fondos insuficientes." }));
    await medio(usuario, "Yape");
    await usuario.type(screen.getByLabelText("Con Yape"), "30");
    await aceptar(usuario);

    await aprobar(usuario);

    expect(await screen.findByText("Fondos insuficientes.")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Avance del pago" })).toHaveTextContent("✓ Con Yape S/ 30.00: pagado");
    expect(screen.getByRole("list", { name: "Avance del pago" })).toHaveTextContent("✗ Con tarjeta S/ 10.00: no se aprobó");
    expect(await screen.findByRole("button", { name: "Simular pago aprobado de S/ 10.00" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Yape" })).not.toBeChecked();
  });

  it("con QR avisa que no se devuelve al QR, lo cobra al final y muestra el QR para escanear", async () => {
    const conQr = vistaDelPagoDePrueba({ estado: "PENDIENTE_DE_VALIDACION", qrEnCurso: { monto: "20.00", venceEn: "2026-11-27T15:15:00.000Z" } });
    const usuario = await mostrar(vistaDelPagoDePrueba(), conQr);
    vi.mocked(pagarReserva).mockResolvedValueOnce(resultado()).mockResolvedValueOnce(resultado({ aprobado: false, esperaQr: true }));
    await medio(usuario, "QR");
    await usuario.type(screen.getByLabelText("Con tarjeta"), "20");

    expect(screen.getByRole("note")).toHaveTextContent("Lo pagado con QR no se devuelve al QR: si cancelas, se devuelve como crédito o en recepción.");
    await aceptar(usuario);
    await aprobar(usuario);

    expect(vi.mocked(pagarReserva).mock.calls.map(([, pedido]) => pedido.medio)).toEqual(["TARJETA", "BILLETERA"]);
    expect(await screen.findByRole("heading", { name: "Escanea y paga S/ 20.00" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "QR para pagar S/ 20.00" })).toBeInTheDocument();
  });

  it("revisa los límites del QR antes de cobrar nada", async () => {
    const usuario = await mostrar(vistaDelPagoDePrueba({ falta: { ADELANTO: "800.00", TOTAL: "1600.00" } }));
    await medio(usuario, "Tarjeta");
    await medio(usuario, "QR");
    await aceptar(usuario);

    await aprobar(usuario);

    expect(screen.getByText("Con QR se paga desde S/ 6.00 hasta S/ 500.00. Ajusta el reparto o quita el QR.")).toBeInTheDocument();
    expect(pagarReserva).not.toHaveBeenCalled();
  });

  it("avisa que el QR no está disponible para un saldo por debajo del mínimo", async () => {
    const usuario = await mostrar(vistaDelPagoDePrueba({ falta: { ADELANTO: "1.50", TOTAL: "6.00" } }));
    const qr = screen.getByRole("checkbox", { name: "QR" });

    expect(qr).toBeDisabled();
    expect(qr).toHaveAccessibleDescription("El QR requiere al menos S/ 6.00. Usa tarjeta o Yape.");
    await usuario.click(screen.getByRole("radio", { name: /Total/ }));
    expect(qr).toBeEnabled();
    await medio(usuario, "QR");
    await usuario.click(screen.getByRole("radio", { name: /Adelanto/ }));

    expect(qr).toBeEnabled();
    expect(screen.getByRole("button", { name: /Simular pago aprobado/ })).toBeDisabled();
    await medio(usuario, "QR");
    expect(screen.getByRole("button", { name: /Simular pago aprobado/ })).toBeEnabled();
  });

  it("no deja pasar el saldo entre los medios editables y detiene el reparto cuando ya lo cubren", async () => {
    const usuario = await mostrar();
    await medio(usuario, "Yape");
    await medio(usuario, "QR");
    await usuario.type(screen.getByLabelText("Con Yape"), "15.75");
    const tarjeta = screen.getByLabelText("Con tarjeta");
    await usuario.click(tarjeta);
    await usuario.paste("25");
    expect(tarjeta).not.toHaveValue("25");
    await usuario.type(tarjeta, "24.25");
    const aprobarPago = screen.getByRole("button", { name: /Simular pago aprobado/ });

    expect(screen.getByLabelText("Con QR")).toHaveValue("0.00");
    expect(screen.getByLabelText("Con QR")).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByText("Yape S/ 15.75")).not.toBeInTheDocument();
    expect(aprobarPago).toBeDisabled();
    await aceptar(usuario);
    await aprobar(usuario);
    expect(pagarReserva).not.toHaveBeenCalled();

    await usuario.clear(tarjeta);
    await usuario.type(tarjeta, "18.25");
    expect(screen.getByLabelText("Con QR")).toHaveValue("6.00");
    expect(screen.getByLabelText("Con QR")).toHaveAttribute("aria-invalid", "false");
    expect(aprobarPago).toBeEnabled();
  });

  it("si el crédito cubre lo elegido, confirma sin cobrar", async () => {
    const usuario = await mostrar(vistaDelPagoDePrueba({ credito: "40.00", falta: { ADELANTO: "0.00", TOTAL: "40.00" } }));
    vi.mocked(pagarReserva).mockResolvedValue(resultado({ estado: "CONFIRMADA" }));
    await aceptar(usuario);

    await usuario.click(screen.getByRole("button", { name: "Confirmar con mi crédito" }));

    expect(pagarReserva).toHaveBeenCalledWith("7K3Q9X", expect.objectContaining({ token: "", objetivo: "ADELANTO", monto: "0.00" }));
  });

  it("un monto que rechaza el server se muestra junto a su medio", async () => {
    const usuario = await mostrar();
    vi.mocked(pagarReserva).mockResolvedValue({ tipo: "error", mensaje: "Revisa los datos.", errores: { monto: "El monto no puede pasar de S/ 40.00, lo que falta pagar." } });
    await aceptar(usuario);

    await aprobar(usuario);

    expect(await screen.findByText("El monto no puede pasar de S/ 40.00, lo que falta pagar.")).toBeInTheDocument();
  });

  it("con Culqi pide los datos de cada medio elegido, no dice que es una prueba y tiene un solo botón", async () => {
    const usuario = await mostrar(vistaDelPagoDePrueba(CULQI));

    expect(screen.queryByText("Modo de prueba: no se cobra dinero.")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Número de la tarjeta/)).toBeInTheDocument();
    await medio(usuario, "Yape");

    expect(screen.getByLabelText(/^Celular de tu Yape/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Pagar/ }).map((boton) => boton.textContent)).toEqual(["Pagar S/ 40.00"]);
  });

  it("con Culqi revisa la tarjeta y la regla antes de crear ningún token", async () => {
    const usuario = await mostrar(vistaDelPagoDePrueba(CULQI));
    const fetch = vi.spyOn(globalThis, "fetch");

    await usuario.click(screen.getByRole("button", { name: "Pagar S/ 40.00" }));

    expect(screen.getByText("Acepta la regla de cancelación de esta reserva.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Número de la tarjeta/)).toHaveAccessibleDescription(/./);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("con Culqi y un correo de cuenta de más de 50 caracteres, pide otro para el pago antes de crear el token", async () => {
    const largo = `${"a".repeat(45)}@correo.pe`;
    const usuario = await mostrar(vistaDelPagoDePrueba({ ...CULQI, correo: largo, largoMaximoDelCorreo: 50 }));
    await aceptar(usuario);
    const fetch = vi.spyOn(globalThis, "fetch");

    await usuario.click(screen.getByRole("button", { name: "Pagar S/ 40.00" }));

    expect(screen.getByLabelText(/^Correo para este pago/)).toHaveAccessibleDescription(/Ingresa un correo para este pago\./);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("si la reserva ya no se puede pagar, dice por qué", async () => {
    vi.mocked(consultarPago).mockResolvedValue({ tipo: "error", mensaje: "La reserva venció. Crea una nueva." });

    render(<PagoEnLinea reserva={RESERVA} />, { wrapper: ProveedorDeAvisos });

    expect(await screen.findByRole("alert")).toHaveTextContent("La reserva venció. Crea una nueva.");
  });

  it("mientras se paga, el botón lo dice y no deja pagar dos veces", async () => {
    const usuario = await mostrar();
    vi.mocked(pagarReserva).mockReturnValue(new Promise(() => undefined));
    await aceptar(usuario);

    await aprobar(usuario);

    expect(screen.getByRole("button", { name: /Pagando…/ })).toBeDisabled();
  });

  it("ofrece una boleta sin documento al pagar S/ 700.00 con una cuenta", async () => {
    const usuario = await mostrar(vistaDelPagoDePrueba({ falta: { ADELANTO: "700.00", TOTAL: "900.00" } }));
    vi.mocked(pagarReserva).mockResolvedValue(resultado({ estado: "CONFIRMADA" }));

    expect(screen.getByRole("radio", { name: /Boleta a mi nombre/ })).toBeChecked();
    await usuario.click(screen.getByRole("radio", { name: /Boleta sin documento/ }));
    await aceptar(usuario);
    await aprobar(usuario);

    expect(pagarReserva).toHaveBeenCalledWith("7K3Q9X", expect.objectContaining({ monto: "700.00", boletaSinDocumento: true }));
    expect(vi.mocked(pagarReserva).mock.calls[0][1].factura).toBeUndefined();
  });

  it("avisa si la opción deja de aplicar al cambiar el monto, sin cambiar el comprobante elegido", async () => {
    const usuario = await mostrar(vistaDelPagoDePrueba({ falta: { ADELANTO: "700.00", TOTAL: "700.01" } }));
    const sinDocumento = screen.getByRole("radio", { name: /Boleta sin documento/ });
    await usuario.click(sinDocumento);
    await usuario.click(screen.getByRole("radio", { name: /Total · S/ }));

    expect(sinDocumento).toBeChecked();
    expect(screen.getByText(/algún cobro supera S\/ 700.00/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Simular pago aprobado/ })).toBeDisabled();
    expect(pagarReserva).not.toHaveBeenCalled();
    await usuario.click(screen.getByRole("radio", { name: /Boleta a mi nombre/ }));
    expect(sinDocumento).toBeDisabled();
    expect(screen.getByRole("button", { name: /Simular pago aprobado/ })).toBeEnabled();
  });

  it("pide factura para una empresa: revisa el RUC, llena la razón social y la envía con cada parte", async () => {
    const usuario = await mostrar();
    vi.mocked(pagarReserva).mockResolvedValue(resultado({ estado: "CONFIRMADA" }));
    vi.mocked(consultarRuc).mockResolvedValue({ tipo: "encontrado", razonSocial: "Deportes del Norte S.A.C.", direccion: null, condicion: "HABIDO" });
    await aceptar(usuario);
    await usuario.click(screen.getByRole("radio", { name: /Factura para una empresa/ }));
    await usuario.type(screen.getByLabelText(/^RUC/), "20131312956");
    await aprobar(usuario);
    expect(screen.getByText("El RUC no es válido: revisa sus dígitos.")).toBeInTheDocument();
    expect(pagarReserva).not.toHaveBeenCalled();
    await usuario.clear(screen.getByLabelText(/^RUC/));
    await usuario.type(screen.getByLabelText(/^RUC/), "20131312955");
    expect(await screen.findByDisplayValue("Deportes del Norte S.A.C.")).toHaveAttribute("readonly");
    await aprobar(usuario);
    expect(pagarReserva).toHaveBeenCalledWith("7K3Q9X", expect.objectContaining({ factura: { ruc: "20131312955", razonSocial: "Deportes del Norte S.A.C." } }));
  });
});
