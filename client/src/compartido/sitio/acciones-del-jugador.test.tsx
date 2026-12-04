import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cerrarSesion } from "../sesion/sesion.api";
import { AccionesDelJugador } from "./acciones-del-jugador";

vi.mock("@/compartido/avisos/canal-de-avisos", () => ({ escucharAvisos: () => () => undefined }));
vi.mock("next/navigation", () => ({ usePathname: () => "/reservar", useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("../sesion/sesion.api", () => ({ cerrarSesion: vi.fn(), consultarTiempoRestante: vi.fn() }));
const VENCE = new Date(Date.now() + 15 * 60_000).toISOString();

describe("AccionesDelJugador", () => {
  const reemplazar = vi.fn();
  const ubicacionOriginal = window.location;
  beforeEach(() => {
    reemplazar.mockReset();
    Object.defineProperty(window, "location", { configurable: true, value: { replace: reemplazar } });
  });
  afterEach(() => Object.defineProperty(window, "location", { configurable: true, value: ubicacionOriginal }));

  it("en la barra del sitio da los avisos y la cuenta del jugador, con cerrar sesión al final", async () => {
    const usuario = userEvent.setup();
    vi.mocked(cerrarSesion).mockResolvedValue(undefined);
    render(<AccionesDelJugador venceEn={VENCE} />);

    expect(screen.getByRole("button", { name: /Avisos/ })).toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Mi cuenta" }));

    expect(screen.getByRole("link", { name: "Ver mi cuenta" })).toHaveAttribute("href", "/inicio/cuenta");
    expect(screen.getByRole("link", { name: "Mis reclamos" })).toHaveAttribute("href", "/inicio/reclamos");
    expect(screen.queryByRole("link", { name: "Ver la página principal" })).not.toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Cerrar sesión" }));
    expect(cerrarSesion).toHaveBeenCalled();
    expect(reemplazar).toHaveBeenCalledWith("/");
  });

  it("si cierra la sesión en otra pestaña, vuelve a la página principal", () => {
    render(<AccionesDelJugador venceEn={VENCE} />);

    window.dispatchEvent(new StorageEvent("storage", { key: "la-previa:salida", newValue: "1" }));

    expect(reemplazar).toHaveBeenCalledWith("/");
  });
});
