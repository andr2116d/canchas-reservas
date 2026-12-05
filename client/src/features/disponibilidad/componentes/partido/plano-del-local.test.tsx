import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mapaDePrueba } from "../../../../../test/features/disponibilidad/mapa-de-prueba";
import { escucharCambios } from "@/compartido/disponibilidad/avisos-de-cambios";
import type { MapaDelDia } from "../../servicios/disponibilidad";
import { consultarMapa } from "../../servicios/disponibilidad.api";
import { ArmaTuPartido } from "./arma-tu-partido";
import { ProveedorDelPartido } from "./contexto-del-partido";
import { PlanoDelLocal } from "./plano-del-local";

vi.mock("../../servicios/disponibilidad.api", () => ({ consultarMapa: vi.fn() }));
vi.mock("@/compartido/disponibilidad/avisos-de-cambios", () => ({ escucharCambios: vi.fn() }));

function mostrar(mapa: MapaDelDia = mapaDePrueba()) {
  vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa });
  render(
    <ProveedorDelPartido>
      <ArmaTuPartido />
      <PlanoDelLocal caracteristicas={{ 1: ["TECHADA"] }} />
    </ProveedorDelPartido>,
  );
}

const plano = () => screen.findByRole("list", { name: /^Canchas del local/ });

describe("PlanoDelLocal", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(escucharCambios).mockReturnValue(() => undefined);
  });

  it("una cancha libre a la hora elegida lleva a reservarla; una que no está libre, no", async () => {
    mostrar();

    const lista = await plano();
    expect(within(lista).getByRole("link", { name: "Cancha 1, techada: libre a las 17:00. Reservarla" })).toHaveAttribute(
      "href",
      "/reservar?fecha=2026-11-25&tipo=FUTBOL_5&desde=17%3A00&cancha=1",
    );
    expect(within(lista).queryByRole("link", { name: /Cancha 2/ })).not.toBeInTheDocument();
    expect(within(lista).getByText("Cancha 2").closest("[aria-label]")).toHaveAttribute("aria-label", "Cancha 2, solo de día: pendiente a las 17:00");
  });

  it("las canchas del otro tamaño se ven atenuadas, sin estado", async () => {
    mostrar();

    const cancha3 = within(await plano()).getByText("Cancha 3").closest("[aria-label]");
    expect(cancha3).toHaveAttribute("aria-label", "Cancha 3: fútbol 7");
    expect(cancha3).toHaveAttribute("data-estado", "OTRO_TIPO");
  });

  it("cuenta las libres de cada tamaño y se actualiza al cambiar la hora en el panel", async () => {
    const usuario = userEvent.setup();
    mostrar();

    expect(await screen.findByText("1 de 2 canchas de fútbol 5 libres a las 17:00")).toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: /^De noche/ }));
    await usuario.click(screen.getByRole("button", { name: "18:00, 1 libre" }));

    expect(screen.getByText("1 de 2 canchas de fútbol 5 libres a las 18:00")).toBeInTheDocument();
    expect(within(await plano()).getByRole("link", { name: /Cancha 1, techada: libre a las 18:00/ })).toBeInTheDocument();
  });

  it("el tamaño elegido va adelante y en grande; el otro queda atrás, chico", async () => {
    mostrar();

    const lista = await plano();
    expect(within(lista).getByText("Cancha 1").closest("li[data-tipo]")).toHaveAttribute("data-elegido");
    expect(within(lista).getByText("Cancha 3").closest("li[data-tipo]")).not.toHaveAttribute("data-elegido");
  });

  it("al tocar el conteo de otro tamaño lo elige, también en el panel", async () => {
    const usuario = userEvent.setup();
    mostrar();
    const futbol7 = await screen.findByRole("button", { name: "1 cancha de fútbol 7" });

    await usuario.click(futbol7);

    expect(screen.getByRole("group", { name: "Cuántos juegan" })).toContainElement(screen.getByRole("button", { name: "Fútbol 7", pressed: true }));
    expect(screen.getByRole("button", { name: /canchas de fútbol 5$/ })).toHaveAttribute("aria-pressed", "false");
    expect(within(await plano()).getByText("Cancha 3").closest("li[data-tipo]")).toHaveAttribute("data-elegido");
  });

  it("sin canchas publicadas no dibuja el plano", async () => {
    mostrar(mapaDePrueba({ tipos: [] }));

    expect(await screen.findByText("Pronto publicaremos nuestras canchas.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: /^Canchas del local/ })).not.toBeInTheDocument();
  });
});
