import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { elegirAvisosPorWhatsapp } from "../servicios/cuenta.api";
import type { PermisoDeWhatsapp } from "../servicios/cuenta.servidor";
import { AvisosPorWhatsapp } from "./avisos-por-whatsapp";

const navegar = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navegar }));
vi.mock("../servicios/cuenta.api", () => ({ elegirAvisosPorWhatsapp: vi.fn() }));

const sinAceptar: PermisoDeWhatsapp = { acepta: false, desde: null, celular: "•••••8729" };
const mostrar = (permiso: PermisoDeWhatsapp = sinAceptar) =>
  render(
    <ProveedorDeAvisos>
      <AvisosPorWhatsapp permiso={permiso} />
    </ProveedorDeAvisos>,
  );

describe("AvisosPorWhatsapp", () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(cleanup);

  it("empieza apagado, dice a qué celular y quién lo envía, y al aceptar avisa", async () => {
    vi.mocked(elegirAvisosPorWhatsapp).mockResolvedValue({ tipo: "hecho" });
    mostrar();

    const interruptor = screen.getByRole("switch", { name: "Recibir por WhatsApp los avisos de mis reservas" });
    expect(interruptor).toHaveAttribute("aria-checked", "false");
    expect(screen.getByText(/•••••8729/)).toBeInTheDocument();
    expect(screen.getByText(/WhatsApp \(Meta\)/)).toBeInTheDocument();
    await userEvent.click(interruptor);

    expect(elegirAvisosPorWhatsapp).toHaveBeenCalledWith(true);
    expect(await screen.findByRole("status")).toHaveTextContent("Te avisaremos por WhatsApp.");
    expect(navegar.refresh).toHaveBeenCalled();
  });

  it("encendido, se puede dejar de recibir", async () => {
    vi.mocked(elegirAvisosPorWhatsapp).mockResolvedValue({ tipo: "hecho" });
    mostrar({ acepta: true, desde: "2026-12-04T20:00:00.000Z", celular: "•••••8729" });

    await userEvent.click(screen.getByRole("switch", { name: /Recibir por WhatsApp/ }));

    expect(elegirAvisosPorWhatsapp).toHaveBeenCalledWith(false);
    expect(await screen.findByRole("status")).toHaveTextContent("Ya no te escribiremos por WhatsApp.");
  });

  it("si el server lo rechaza, dice por qué", async () => {
    vi.mocked(elegirAvisosPorWhatsapp).mockResolvedValue({ tipo: "error", mensaje: "No pudimos conectar con el servidor." });
    mostrar();

    await userEvent.click(screen.getByRole("switch", { name: /Recibir por WhatsApp/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos conectar con el servidor.");
  });

  it("sin celular en la cuenta, no se puede encender y dice qué hacer", () => {
    mostrar({ acepta: false, desde: null, celular: null });

    expect(screen.getByRole("switch", { name: /Recibir por WhatsApp/ })).toBeDisabled();
    expect(screen.getByText("Agrega tu celular en Mis datos para recibir WhatsApp.")).toBeInTheDocument();
  });
});
