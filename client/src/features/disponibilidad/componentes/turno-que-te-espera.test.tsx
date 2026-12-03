import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mapaDePrueba } from "../../../../test/features/disponibilidad/mapa-de-prueba";
import { escucharCambios } from "@/compartido/disponibilidad/avisos-de-cambios";
import type { TurnoElegido } from "@/compartido/sesion/turno-elegido";
import { useTurnoDeLaDireccion } from "@/compartido/sesion/use-turno-de-la-direccion";
import { consultarMapa } from "../servicios/disponibilidad.api";
import { TurnoQueTeEspera } from "./turno-que-te-espera";

vi.mock("../servicios/disponibilidad.api", () => ({ consultarMapa: vi.fn() }));
vi.mock("@/compartido/disponibilidad/avisos-de-cambios", () => ({ escucharCambios: vi.fn() }));
vi.mock("@/compartido/sesion/use-turno-de-la-direccion", () => ({ useTurnoDeLaDireccion: vi.fn() }));

function mostrar(turno: TurnoElegido | undefined) {
  vi.mocked(useTurnoDeLaDireccion).mockReturnValue(turno);
  vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa: mapaDePrueba() });
  render(<TurnoQueTeEspera sinTurno={<p>Te fichamos.</p>} />);
}

describe("TurnoQueTeEspera", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(escucharCambios).mockReturnValue(() => undefined);
  });

  it("muestra la cancha, el día, la hora y el precio del turno elegido", async () => {
    mostrar({ canchaId: 1, fecha: "2026-11-25", desde: "17:00" });

    const resumen = await screen.findByRole("region", { name: "Tu turno te espera" });
    expect(resumen).toHaveTextContent("Cancha 1");
    expect(resumen).toHaveTextContent("17:00–18:00");
    expect(resumen).toHaveTextContent(/miércoles, 25 de noviembre/i);
    expect(resumen).toHaveTextContent("S/ 60.00 · separas con S/ 30.00");
    expect(consultarMapa).toHaveBeenCalledWith("2026-11-25", expect.any(AbortSignal));
  });

  it("si el turno ya no está libre lo dice antes de ingresar", async () => {
    mostrar({ canchaId: 1, fecha: "2026-11-25", desde: "20:00" });

    expect(await screen.findByText("Ese turno ya no está libre. Al entrar eliges otro.")).toBeInTheDocument();
  });

  it("si la cancha no existe en ese día lo trata como no libre", async () => {
    mostrar({ canchaId: 77, fecha: "2026-11-25", desde: "17:00" });

    expect(await screen.findByText("Ese turno ya no está libre. Al entrar eliges otro.")).toBeInTheDocument();
  });

  it("sin turno en la dirección muestra lo que le pasan y no consulta nada", () => {
    mostrar(undefined);

    expect(screen.getByText("Te fichamos.")).toBeInTheDocument();
    expect(consultarMapa).not.toHaveBeenCalled();
  });
});
