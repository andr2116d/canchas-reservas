import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { miReservaDePrueba } from "../../../../test/features/reservas/mi-reserva-de-prueba";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { consultarMiReservaEnVivo } from "../servicios/mis-reservas.api";
import { MiReservaEnVivo } from "./mi-reserva-en-vivo";

vi.mock("@/compartido/avisos/canal-de-avisos", () => ({ escucharAvisos: () => () => undefined }));
vi.mock("../servicios/mis-reservas.api", async (original) => ({
  ...(await original<typeof import("../servicios/mis-reservas.api")>()),
  consultarMiReservaEnVivo: vi.fn(),
}));

describe("MiReservaEnVivo", () => {
  it("empieza con la reserva que trajo la página y muestra la que llega después", async () => {
    vi.mocked(consultarMiReservaEnVivo).mockResolvedValue({ tipo: "consultado", valor: miReservaDePrueba({ estado: "CONFIRMADA", venceEn: null, acciones: ["CANCELAR"] }) });

    render(<MiReservaEnVivo inicial={miReservaDePrueba()} direccion={null} />, { wrapper: ProveedorDeAvisos });

    expect(screen.getByRole("heading", { name: "Turno separado" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Reserva confirmada" })).toBeInTheDocument();
  });
});
