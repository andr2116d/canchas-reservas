import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { enviarJson } from "@/compartido/api/enviar-json";
import { PagosConBilletera } from "./pagos-con-billetera";

vi.mock("@/compartido/api/enviar-json", () => ({ enviarJson: vi.fn() }));

describe("PagosConBilletera", () => {
  it("muestra la evidencia y pide un motivo antes de observar el cobro", async () => {
    const usuario = userEvent.setup();
    vi.mocked(enviarJson).mockResolvedValue({
      tipo: "aceptado",
      cuerpo: {
        pagos: [{
          id: 12, codigoReserva: "K9DFRS", cancha: "Cancha 1", cliente: "Nombre de prueba",
          metodo: "YAPE", monto: "50.00", numeroOperacion: "01234567", tieneEvidencia: true,
          registradoEn: "2026-12-11T03:00:00Z", registradoPor: "Recepción",
          estadoDeVerificacion: "PENDIENTE",
        }],
        resumen: { pendientes: 1, verificados: 0, observados: 0 },
        pagina: 1, paginas: 1,
      },
    });
    render(<PagosConBilletera />);

    expect(await screen.findByRole("link", { name: /Ver foto del pago/ })).toHaveAttribute("href", "/api/recepcion/pagos/12/evidencia");
    await usuario.click(screen.getByRole("button", { name: "Revisar pago" }));
    await usuario.click(screen.getByRole("radio", { name: "Observado" }));
    await usuario.click(screen.getByRole("button", { name: "Guardar revisión" }));
    expect(await screen.findByText("Indica por qué observas este pago.")).toBeVisible();
    expect(enviarJson).toHaveBeenCalledTimes(1);

    await usuario.type(screen.getByLabelText("Motivo de la observación"), "No figura el abono.");
    await usuario.click(screen.getByRole("button", { name: "Guardar revisión" }));

    expect(enviarJson).toHaveBeenCalledWith("/api/administracion/caja/pagos-digitales/12/verificacion", "POST", {
      estado: "OBSERVADO", observacion: "No figura el abono.",
    });
  });
});
