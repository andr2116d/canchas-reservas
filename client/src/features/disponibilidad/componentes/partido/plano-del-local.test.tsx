import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mapaDePrueba } from "../../../../../test/features/disponibilidad/mapa-de-prueba";
import { escucharCambios } from "@/compartido/disponibilidad/avisos-de-cambios";
import type { CanchaDelClub } from "@/compartido/club/servicios/club";
import type { MapaDelDia } from "../../servicios/disponibilidad";
import { consultarMapa } from "../../servicios/disponibilidad.api";
import { ArmaTuPartido } from "./arma-tu-partido";
import { ProveedorDelPartido } from "./contexto-del-partido";
import { PlanoDelLocal } from "./plano-del-local";

vi.mock("../../servicios/disponibilidad.api", () => ({ consultarMapa: vi.fn() }));
vi.mock("@/compartido/disponibilidad/avisos-de-cambios", () => ({ escucharCambios: vi.fn() }));

/** Las canchas operativas que da el server con la página, las mismas del mapa de prueba. */
const CANCHAS: CanchaDelClub[] = [
  { id: 1, nombre: "Cancha 1", tipo: "FUTBOL_5", tieneIluminacion: true, caracteristicas: ["TECHADA"], nota: null },
  { id: 2, nombre: "Cancha 2", tipo: "FUTBOL_5", tieneIluminacion: false, caracteristicas: [], nota: null },
  { id: 3, nombre: "Cancha 3", tipo: "FUTBOL_7", tieneIluminacion: true, caracteristicas: [], nota: null },
];

function dibujar() {
  render(
    <ProveedorDelPartido>
      <ArmaTuPartido />
      <PlanoDelLocal canchas={CANCHAS} />
    </ProveedorDelPartido>,
  );
}

function mostrar(mapa: MapaDelDia = mapaDePrueba()) {
  vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa });
  dibujar();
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

  it("dibuja las canchas del local antes de que lleguen los turnos, para que la página no salte", () => {
    vi.mocked(consultarMapa).mockReturnValue(new Promise(() => undefined));
    dibujar();

    const lista = screen.getByRole("list", { name: /^Canchas del local/ });
    expect(within(lista).getByText("Cancha 1").closest("[aria-label]")).toHaveAttribute("aria-label", "Cancha 1, techada");
    expect(within(lista).getByText("Cancha 1").closest("li[data-tipo]")).toHaveAttribute("data-elegido");
    expect(within(lista).queryByRole("link")).not.toBeInTheDocument();
  });

  it("sin canchas publicadas no dibuja el plano", async () => {
    vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa: mapaDePrueba({ tipos: [] }) });
    render(
      <ProveedorDelPartido>
        <PlanoDelLocal canchas={[]} />
      </ProveedorDelPartido>,
    );

    expect(await screen.findByText("Pronto publicaremos nuestras canchas.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: /^Canchas del local/ })).not.toBeInTheDocument();
  });
});
