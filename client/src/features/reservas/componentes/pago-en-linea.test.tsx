import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import { vistaDelPagoDePrueba } from "../../../../test/features/reservas/vista-del-pago-de-prueba";
import { consultarPago, pagarReserva, type VistaDelPago } from "../servicios/pago.api";
import { PagoEnLinea } from "./pago-en-linea";

vi.mock("../servicios/pago.api", () => ({ consultarPago: vi.fn(), pagarReserva: vi.fn() }));

const RESERVA = miReservaDePrueba({
  plazos: [
    { hasta: "2026-11-28T00:00:00.000Z", porcentaje: 100, ofreceCredito: true },
    { hasta: "2026-11-29T00:00:00.000Z", porcentaje: 0, ofreceCredito: false },
  ],
});

async function mostrar(vista: VistaDelPago = vistaDelPagoDePrueba()) {
  const usuario = userEvent.setup();
  vi.mocked(consultarPago).mockResolvedValue({ tipo: "vista", vista });
  render(<PagoEnLinea reserva={RESERVA} />, { wrapper: ProveedorDeAvisos });
  await screen.findByRole("radio", { name: /Adelanto/ });
  return usuario;
}

const aceptar = (usuario: ReturnType<typeof userEvent.setup>) => usuario.click(screen.getByRole("checkbox", { name: /Acepto la regla de cancelación/ }));
const aprobar = (usuario: ReturnType<typeof userEvent.setup>, texto = /Simular pago aprobado/) => usuario.click(screen.getByRole("button", { name: texto }));
const resuelto = (estado: string, aprobado = true, mensaje: string | null = null) =>
  vi.mocked(pagarReserva).mockResolvedValue({ tipo: "resuelto", resultado: { codigo: "7K3Q9X", estado, aprobado, mensaje, pideAutenticacion: false } });

describe("PagoEnLinea", () => {
  beforeEach(() => vi.resetAllMocks());

  it("propone el adelanto, avisa que es una prueba y muestra la regla en soles con los documentos", async () => {
    await mostrar();

    expect(screen.getByRole("radio", { name: /Adelanto · S\/ 40.00/ })).toBeChecked();
    expect(screen.getByLabelText("Monto de este pago")).toHaveValue("40.00");
    expect(screen.getByText("Modo de prueba: no se cobra dinero.")).toBeInTheDocument();
    expect(screen.getByText(/se devuelven S\/ 40.00 del adelanto/)).toBeInTheDocument();
    expect(screen.getByText(/el adelanto no se devuelve/)).toBeInTheDocument();
    for (const documento of ["Términos y condiciones", "Cancelaciones y devoluciones", "Privacidad", "Libro de Reclamaciones"])
      expect(screen.getByRole("link", { name: documento })).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("checkbox", { name: /Acepto la regla de cancelación/ })).not.toBeChecked();
  });

  it("cada medio de pago muestra sus logos", async () => {
    await mostrar();

    const tarjeta = screen.getByRole("radio", { name: /Tarjeta/ });
    expect(tarjeta.closest("label")).toContainElement(screen.getByRole("img", { name: "Visa" }));
    expect(screen.getByRole("radio", { name: /Yape/ }).closest("label")).toContainElement(screen.getByRole("img", { name: "Yape" }));
  });

  it("sin aceptar la regla no envía nada", async () => {
    const usuario = await mostrar();

    await aprobar(usuario);

    expect(screen.getByText("Acepta la regla de cancelación de esta reserva.")).toBeInTheDocument();
    expect(pagarReserva).not.toHaveBeenCalled();
  });

  it("paga una parte del total con Yape y vuelve a pedir lo que falta", async () => {
    const usuario = await mostrar();
    resuelto("PENDIENTE_DE_PAGO");
    await usuario.click(screen.getByRole("radio", { name: /Total/ }));
    await usuario.click(screen.getByRole("radio", { name: "Yape" }));
    await usuario.clear(screen.getByLabelText("Monto de este pago"));
    await usuario.type(screen.getByLabelText("Monto de este pago"), "30");
    await aceptar(usuario);

    await aprobar(usuario, /Simular pago aprobado de S\/ 30/);

    expect(pagarReserva).toHaveBeenCalledWith("7K3Q9X", {
      objetivo: "TOTAL", medio: "YAPE", monto: "30", token: "demostracion-aprobado", aceptaCondiciones: true, versionDeCondiciones: "2026-12-03",
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Pago de S/ 30 recibido.");
    expect(consultarPago).toHaveBeenCalledTimes(2);
  });

  it("no deja pasar de lo que falta", async () => {
    const usuario = await mostrar();
    await usuario.clear(screen.getByLabelText("Monto de este pago"));
    await usuario.type(screen.getByLabelText("Monto de este pago"), "41");
    await aceptar(usuario);

    await aprobar(usuario);

    expect(screen.getByText("El monto no puede pasar de S/ 40.00, lo que falta pagar.")).toBeInTheDocument();
    expect(pagarReserva).not.toHaveBeenCalled();
  });

  it("un pago rechazado muestra el motivo y se puede reintentar", async () => {
    const usuario = await mostrar();
    resuelto("PENDIENTE_DE_PAGO", false, "La tarjeta fue rechazada. Prueba con otra tarjeta o con Yape.");
    await aceptar(usuario);

    await usuario.click(screen.getByRole("button", { name: "Simular pago rechazado" }));

    expect(await screen.findByText("La tarjeta fue rechazada. Prueba con otra tarjeta o con Yape.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Simular pago aprobado/ })).toBeEnabled();
  });

  it("el último de los pagos permitidos viene fijo con lo que falta", async () => {
    await mostrar(vistaDelPagoDePrueba({ cobrosAprobados: 2, falta: { ADELANTO: "5.00", TOTAL: "45.00" } }));

    expect(screen.getByLabelText("Monto de este pago")).toHaveAttribute("readonly");
    expect(screen.getByText("Este es tu último pago: completa lo que falta.")).toBeInTheDocument();
  });

  it("si el crédito cubre lo elegido, confirma sin cobrar", async () => {
    const usuario = await mostrar(vistaDelPagoDePrueba({ credito: "40.00", falta: { ADELANTO: "0.00", TOTAL: "40.00" } }));
    resuelto("CONFIRMADA");
    await aceptar(usuario);

    await usuario.click(screen.getByRole("button", { name: "Confirmar con mi crédito" }));

    expect(pagarReserva).toHaveBeenCalledWith("7K3Q9X", expect.objectContaining({ token: "", objetivo: "ADELANTO" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Pago recibido: tu reserva está confirmada.");
  });

  it("si la reserva ya no se puede pagar, dice por qué", async () => {
    vi.mocked(consultarPago).mockResolvedValue({ tipo: "error", mensaje: "La reserva venció. Crea una nueva." });

    render(<PagoEnLinea reserva={RESERVA} />, { wrapper: ProveedorDeAvisos });

    expect(await screen.findByRole("alert")).toHaveTextContent("La reserva venció. Crea una nueva.");
  });

  it("un error del server en un campo se muestra junto a ese campo", async () => {
    const usuario = await mostrar();
    vi.mocked(pagarReserva).mockResolvedValue({ tipo: "error", mensaje: "Revisa los datos.", errores: { monto: "Con Yape se paga como máximo S/ 2000.00 por vez." } });
    await aceptar(usuario);

    await aprobar(usuario);

    expect(await screen.findByText("Con Yape se paga como máximo S/ 2000.00 por vez.")).toBeInTheDocument();
  });

  it("con Culqi pide la tarjeta o Yape en vez de simular, y no dice que es una prueba", async () => {
    const usuario = await mostrar(vistaDelPagoDePrueba({ modo: "CULQI", credenciales: { llavePublica: "pk_test_publica" } }));

    expect(screen.queryByText("Modo de prueba: no se cobra dinero.")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Número de la tarjeta/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pagar S/ 40.00 con tarjeta" })).toBeInTheDocument();

    await usuario.click(screen.getByRole("radio", { name: "Yape" }));

    expect(screen.getByLabelText(/^Celular de tu Yape/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Número de la tarjeta/)).not.toBeInTheDocument();
  });

  it("con Culqi y sin aceptar la regla no crea el token de la tarjeta", async () => {
    const usuario = await mostrar(vistaDelPagoDePrueba({ modo: "CULQI", credenciales: { llavePublica: "pk_test_publica" } }));
    await usuario.type(screen.getByLabelText(/^Número de la tarjeta/), "4111111111111111");
    await usuario.type(screen.getByLabelText(/^Vence/), "0930");
    await usuario.type(screen.getByLabelText(/^CVV/), "123");
    const fetch = vi.spyOn(globalThis, "fetch");

    await usuario.click(screen.getByRole("button", { name: "Pagar S/ 40.00 con tarjeta" }));

    expect(screen.getByText("Acepta la regla de cancelación de esta reserva.")).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    expect(pagarReserva).not.toHaveBeenCalled();
  });

  it("con Culqi y un correo de cuenta de más de 50 caracteres, pide otro para el pago antes de crear el token", async () => {
    const largo = `${"a".repeat(45)}@correo.pe`;
    const usuario = await mostrar(vistaDelPagoDePrueba({ modo: "CULQI", credenciales: { llavePublica: "pk_test_publica" }, correo: largo, largoMaximoDelCorreo: 50 }));
    await aceptar(usuario);
    await usuario.type(screen.getByLabelText(/^Número de la tarjeta/), "4111111111111111");
    await usuario.type(screen.getByLabelText(/^Vence/), "0930");
    await usuario.type(screen.getByLabelText(/^CVV/), "123");
    const fetch = vi.spyOn(globalThis, "fetch");

    await usuario.click(screen.getByRole("button", { name: "Pagar S/ 40.00 con tarjeta" }));

    expect(screen.getByLabelText(/^Correo para este pago/)).toHaveAccessibleDescription(/Ingresa un correo para este pago\./);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("con un correo de cuenta aceptado no pide otro", async () => {
    await mostrar(vistaDelPagoDePrueba({ modo: "CULQI", credenciales: { llavePublica: "pk_test_publica" } }));

    expect(screen.queryByLabelText(/^Correo para este pago/)).not.toBeInTheDocument();
  });
});
