import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { escucharAvisos } from "@/compartido/avisos/canal-de-avisos";
import { consultarMiCredito } from "../servicios/mis-reservas.api";
import { CreditoDisponible } from "./credito-disponible";

vi.mock("@/compartido/avisos/canal-de-avisos", () => ({ escucharAvisos: vi.fn(() => () => undefined) }));
vi.mock("../servicios/mis-reservas.api", async (original) => ({
  ...(await original<typeof import("../servicios/mis-reservas.api")>()),
  consultarMiCredito: vi.fn(),
}));

describe("CreditoDisponible", () => {
  beforeEach(() => vi.clearAllMocks());

  it("con crédito dice cuánto tiene, que no vence y para qué sirve", async () => {
    vi.mocked(consultarMiCredito).mockResolvedValue("40.00");

    render(<CreditoDisponible />);

    expect(await screen.findByText("Tienes S/ 40.00 de crédito para tu próxima reserva. No vence.")).toBeInTheDocument();
  });

  it("sin crédito no muestra nada", async () => {
    vi.mocked(consultarMiCredito).mockResolvedValue("0.00");

    const { container } = render(<CreditoDisponible />);

    await act(async () => undefined);
    expect(container).toBeEmptyDOMElement();
  });

  it("vuelve a pedirlo cuando cambian sus reservas", async () => {
    vi.mocked(consultarMiCredito).mockResolvedValueOnce("0.00").mockResolvedValueOnce("40.00");
    render(<CreditoDisponible />);
    await act(async () => undefined);
    const [alCambiar, evento] = vi.mocked(escucharAvisos).mock.lastCall!;

    await act(async () => alCambiar());

    expect(evento).toBe("reservas");
    expect(await screen.findByText(/Tienes S\/ 40.00 de crédito/)).toBeInTheDocument();
  });
});
