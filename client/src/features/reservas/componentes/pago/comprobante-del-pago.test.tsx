import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { consultarRuc } from "../../servicios/consulta-de-ruc.api";
import { BOLETA_INICIAL, type ComprobanteDelPlan } from "../../utilidades/comprobante-del-plan";
import { limpiarCacheDeRuc } from "../../hooks/use-consulta-del-ruc";
import { ComprobanteDelPago } from "./comprobante-del-pago";

vi.mock("../../servicios/consulta-de-ruc.api", () => ({ consultarRuc: vi.fn() }));

function Contenedor({ codigoReserva }: { codigoReserva?: string }) {
  const [comprobante, setComprobante] = useState<ComprobanteDelPlan>({ ...BOLETA_INICIAL, tipo: "FACTURA" });
  return (
    <ComprobanteDelPago
      comprobante={comprobante}
      topeSinDocumento="700.00"
      permiteSinDocumento
      codigoReserva={codigoReserva}
      errores={{}}
      alCambiar={setComprobante}
    />
  );
}

describe("ComprobanteDelPago · búsqueda de RUC", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    limpiarCacheDeRuc();
  });

  it("con un RUC 20 activo llena y bloquea razón social y dirección sin opción de corregir", async () => {
    const usuario = userEvent.setup();
    vi.mocked(consultarRuc).mockResolvedValue({
      tipo: "encontrado",
      razonSocial: "DEPORTES DEL NORTE S.A.C.",
      direccion: "AV. LARCO 450, TRUJILLO",
      condicion: "HABIDO",
    });
    render(<Contenedor codigoReserva="7K3Q9X" />);

    await usuario.type(screen.getByLabelText(/^RUC/), "20131312955");

    expect(await screen.findByDisplayValue("DEPORTES DEL NORTE S.A.C.")).toHaveAttribute("readonly");
    expect(screen.getByLabelText(/^Dirección fiscal/)).toHaveValue("AV. LARCO 450, TRUJILLO");
    expect(screen.getByLabelText(/^Dirección fiscal/)).toHaveAttribute("readonly");
    expect(screen.queryByRole("checkbox", { name: /corregir/i })).not.toBeInTheDocument();
    expect(consultarRuc).toHaveBeenCalledWith("20131312955", "7K3Q9X");

    // Al cambiar el RUC se borran los datos traídos del anterior.
    await usuario.type(screen.getByLabelText(/^RUC/), "{Backspace}");
    expect(screen.getByLabelText(/^Razón social/)).toHaveValue("");
    expect(screen.getByLabelText(/^Dirección fiscal/)).toHaveValue("");
  });

  it("con RUC 10 activo sin dirección bloquea razón social y deja dirección opcional editable", async () => {
    const usuario = userEvent.setup();
    vi.mocked(consultarRuc).mockResolvedValue({
      tipo: "encontrado",
      razonSocial: "VARGAS VILLANUEVA JOHEL ANDREE",
      direccion: null,
      condicion: "HABIDO",
    });
    render(<Contenedor />);

    await usuario.type(screen.getByLabelText(/^RUC/), "10609940463");

    expect(await screen.findByDisplayValue("VARGAS VILLANUEVA JOHEL ANDREE")).toHaveAttribute("readonly");
    expect(screen.getByLabelText(/^Dirección fiscal/)).not.toHaveAttribute("readonly");
  });

  it("bloquea la factura si el RUC no existe o está de baja en SUNAT", async () => {
    const usuario = userEvent.setup();
    vi.mocked(consultarRuc).mockResolvedValueOnce({ tipo: "no-encontrado" }).mockResolvedValueOnce({
      tipo: "inactivo",
      estado: "BAJA DEFINITIVA",
    });
    render(<Contenedor />);

    await usuario.type(screen.getByLabelText(/^RUC/), "20999999990");
    expect(await screen.findByText("No encontramos este RUC en SUNAT. Revisa el número.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Razón social/)).toHaveAttribute("readonly");

    await usuario.clear(screen.getByLabelText(/^RUC/));
    await usuario.type(screen.getByLabelText(/^RUC/), "20100047218");
    expect(await screen.findByText("Este RUC figura como BAJA DEFINITIVA en SUNAT y no puede recibir facturas.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Razón social/)).toHaveAttribute("readonly");
  });

  it("si la consulta no está disponible habilita escribir razón social y dirección a mano", async () => {
    const usuario = userEvent.setup();
    vi.mocked(consultarRuc).mockResolvedValue({ tipo: "no-disponible" });
    render(<Contenedor />);

    await usuario.type(screen.getByLabelText(/^RUC/), "20131312955");

    expect(await screen.findByText("No pudimos consultar el RUC ahora. Escribe la razón social a mano.")).toBeInTheDocument();
    const razon = screen.getByLabelText(/^Razón social/);
    expect(razon).not.toHaveAttribute("readonly");
    await usuario.type(razon, "Deportes del Norte S.A.C.");
    expect(razon).toHaveValue("Deportes del Norte S.A.C.");
  });
});
