import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mapaDePrueba } from "../../../../../test/features/disponibilidad/mapa-de-prueba";
import type { CanchaDelClub } from "@/compartido/club/servicios/club";
import { escucharCambios } from "@/compartido/disponibilidad/avisos-de-cambios";
import { consultarMapa } from "../../servicios/disponibilidad.api";
import { ArmaTuPartido } from "../partido/arma-tu-partido";
import { ProveedorDelPartido } from "../partido/contexto-del-partido";
import type { EstadoDeLaEscena, MotorDelPlano } from "./motor-del-plano";
import { PlanoDelLocal } from "./plano-del-local";

vi.mock("../../servicios/disponibilidad.api", () => ({ consultarMapa: vi.fn() }));
vi.mock("@/compartido/disponibilidad/avisos-de-cambios", () => ({ escucharCambios: vi.fn() }));
const motor = vi.hoisted(() => ({ actual: null as MotorDelPlano | null }));
vi.mock("./motor-del-plano", () => ({ crearMotor: () => motor.actual }));

const CANCHAS: CanchaDelClub[] = [
  { id: 1, nombre: "Cancha 1", tipo: "FUTBOL_5", tieneIluminacion: true, caracteristicas: ["TECHADA"], nota: null },
  { id: 2, nombre: "Cancha 2", tipo: "FUTBOL_5", tieneIluminacion: false, caracteristicas: [], nota: null },
  { id: 3, nombre: "Cancha 3", tipo: "FUTBOL_7", tieneIluminacion: true, caracteristicas: [], nota: null },
];

/** Un motor que no dibuja: dice que cada cancha cae en (10 × id, 20) y recuerda lo que se le pidió. */
function motorFalso() {
  let ultimo: EstadoDeLaEscena | undefined;
  const falso = {
    mostrar: vi.fn((estado: EstadoDeLaEscena) => { ultimo = estado; }),
    medir: vi.fn(),
    posiciones: () => new Map((ultimo?.canchas ?? []).map((c) => [c.id, { x: c.id * 10, y: 20 }])),
    canchaEn: vi.fn(() => undefined),
    resaltar: vi.fn(),
    destruir: vi.fn(),
    ultimo: () => ultimo,
  };
  motor.actual = falso;
  return falso;
}

async function mostrar(conSesionDeJugador = false) {
  vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa: mapaDePrueba() });
  const resultado = render(
    <ProveedorDelPartido>
      <ArmaTuPartido />
      <PlanoDelLocal canchas={CANCHAS} encabezado={<h2>El local, desde arriba.</h2>} conSesionDeJugador={conSesionDeJugador} />
    </ProveedorDelPartido>,
  );
  await screen.findByText("mañana a las 17:00");
  await act(async () => { await new Promise((listo) => setTimeout(listo, 0)); });
  return resultado;
}

const canchas = () => screen.getByRole("list", { name: /^Canchas de fútbol 5/ });

describe("PlanoDelLocal", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(escucharCambios).mockReturnValue(() => undefined);
    motor.actual = null;
  });
  afterEach(cleanup);

  it("sin WebGL2 dibuja el local en 2D, con cada cancha y su estado a esa hora", async () => {
    await mostrar();

    expect(within(canchas()).getByRole("button", { name: "Cancha 1, techada: libre a las 17:00" })).toHaveAttribute("aria-pressed", "true");
    expect(within(canchas()).getByRole("button", { name: "Cancha 2, solo de día: pendiente a las 17:00" })).toHaveAttribute("aria-pressed", "false");
  });

  it("tocar una cancha que no está libre dice por qué y lleva a la hora en que se libera, donde se reserva", async () => {
    const usuario = userEvent.setup();
    await mostrar();
    fireEvent.change(screen.getByRole("slider", { name: "Mover la hora del plano" }), { target: { value: "0" } });

    await usuario.click(within(canchas()).getByRole("button", { name: /^Cancha 1, techada: ya empezó/ }));

    const tarjeta = screen.getByRole("article", { name: "Cancha 1" });
    expect(tarjeta).toHaveTextContent("Ya empezó");
    expect(within(tarjeta).queryByRole("link")).not.toBeInTheDocument();
    await usuario.click(within(tarjeta).getByRole("button", { name: "Ver a las 17:00, cuando queda libre" }));
    expect(within(screen.getByRole("article", { name: "Cancha 1" })).getByRole("link", { name: "Reservar Cancha 1" })).toBeInTheDocument();
  });

  it("la cancha tocada se queda al mover la hora, aunque deje de estar libre", async () => {
    const usuario = userEvent.setup();
    await mostrar();

    await usuario.click(within(canchas()).getByRole("button", { name: /^Cancha 2/ }));
    await usuario.click(screen.getByRole("button", { name: "Hora siguiente" }));

    expect(screen.getByRole("article", { name: "Cancha 2" })).toHaveTextContent("Sin luz");
    expect(screen.queryByText("Te sugerimos")).not.toBeInTheDocument();
  });

  it("tocar en la escena una cancha del otro tamaño cambia a ese tamaño", async () => {
    const falso = motorFalso();
    falso.canchaEn.mockReturnValue(3 as never);
    const { container } = await mostrar();

    fireEvent.click(container.querySelector("canvas") as HTMLCanvasElement);

    expect(screen.getByRole("button", { name: "Fútbol 7, sin precio" })).toHaveAttribute("aria-pressed", "true");
  });

  it("con la escena 3D, cada cancha del tamaño elegido lleva su nombre encima, donde cae en el dibujo", async () => {
    motorFalso();
    await mostrar();

    const enlace = within(canchas()).getByRole("button", { name: /^Cancha 1, techada: libre/ });
    expect(enlace.closest("li")).toHaveStyle({ left: "10px", top: "20px" });
    expect(within(canchas()).queryByText("Cancha 3")).not.toBeInTheDocument();
  });

  it("al señalar o enfocar una cancha la resalta en la escena", async () => {
    const falso = motorFalso();
    await mostrar();

    await userEvent.setup().hover(within(canchas()).getByRole("button", { name: /^Cancha 2/ }));

    expect(falso.resaltar).toHaveBeenCalledWith(2);
  });

  it("la luz sigue a la hora: el turno que llega a la noche es el atardecer y después es de noche", async () => {
    const falso = motorFalso();
    await mostrar();
    expect(falso.ultimo()?.momento).toBe("ATARDECER");

    await userEvent.setup().click(screen.getByRole("button", { name: "Hora siguiente" }));

    expect(falso.ultimo()?.momento).toBe("NOCHE");
  });

  it("ofrece la cancha sugerida: levantada en la escena, con su precio, el adelanto y el botón para reservarla", async () => {
    const falso = motorFalso();
    await mostrar();

    const tarjeta = screen.getByRole("article", { name: "Cancha 1" });
    expect(tarjeta).toHaveTextContent("Te sugerimos");
    expect(tarjeta).toHaveTextContent("Fútbol 5 con luz, techada, mañana 25 de 17:00 a 18:00.");
    expect(tarjeta).toHaveTextContent("S/ 60.00separas con S/ 30.00");
    expect(within(tarjeta).getByRole("link", { name: "Reservar Cancha 1" })).toHaveAttribute("href", "/iniciar-sesion?cancha=1&fecha=2026-11-25&desde=17%3A00");
    expect(falso.ultimo()?.elegida).toBe(1);
  });

  it("si a esa hora no queda ninguna libre lo dice e invita a tocar una", async () => {
    await mostrar();

    fireEvent.change(screen.getByRole("slider", { name: "Mover la hora del plano" }), { target: { value: "3" } });

    expect(screen.getByText("A las 19:00 no quedan canchas de fútbol 5 libres. Toca una para ver cuándo se libera.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Reservar Cancha/ })).not.toBeInTheDocument();
  });

  it("con sesión de jugador, lleva directo a revisar la cancha y la hora de la tarjeta", async () => {
    await mostrar(true);
    await userEvent.setup().click(screen.getByRole("button", { name: "Hora siguiente" }));

    const tarjeta = screen.getByRole("article", { name: "Cancha 1" });
    expect(within(tarjeta).getByRole("link", { name: "Reservar Cancha 1" })).toHaveAttribute(
      "href", "/inicio/reservar/confirmar?cancha=1&fecha=2026-11-25&desde=18%3A00",
    );
  });

  it("la leyenda dice solo los estados que hay a esa hora, con cuántas", async () => {
    await mostrar();

    expect(screen.getByRole("list", { name: "Qué significa cada color" })).toHaveTextContent("1 libre1 separada por pagar");
  });
});

describe("La hora y el tamaño de la maqueta", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(escucharCambios).mockReturnValue(() => undefined);
  });
  afterEach(cleanup);

  it("las flechas cambian la hora, también en el panel, y en la última no siguen", async () => {
    const usuario = userEvent.setup();
    await mostrar();
    expect(screen.getByRole("status", { name: "Hora que se ve en el plano" })).toHaveTextContent("17:00");

    await usuario.click(screen.getByRole("button", { name: "Hora siguiente" }));
    await usuario.click(screen.getByRole("button", { name: "Hora siguiente" }));

    expect(screen.getByRole("status", { name: "Hora que se ve en el plano" })).toHaveTextContent("19:00");
    expect(await screen.findByText(/a las 19:00/, { selector: "span" })).toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Hora siguiente" }));
    expect(screen.getByRole("button", { name: "Hora siguiente" })).toBeDisabled();
  });

  it("la línea de la hora se mueve con el teclado o arrastrándola y cambia también el panel", async () => {
    await mostrar();
    const linea = screen.getByRole("slider", { name: "Mover la hora del plano" });
    expect(linea).toHaveAttribute("aria-valuetext", "a las 17:00, 1 libre");

    fireEvent.change(linea, { target: { value: "4" } });

    expect(screen.getByRole("status", { name: "Hora que se ve en el plano" })).toHaveTextContent("20:00");
    expect(await screen.findByText(/a las 20:00/, { selector: "span" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hora siguiente" })).toBeDisabled();
  });

  it("dice hasta cuándo va el turno, con qué luz se juega y cuántas canchas hay en cada estado", async () => {
    await mostrar();

    expect(screen.getByRole("status", { name: "Hora que se ve en el plano" })).toHaveTextContent("17:00 a 18:00");
    expect(screen.getByText("Atardecer: se encienden las luces")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Qué significa cada color" })).toHaveTextContent("1 libre1 separada por pagar");
  });

  it("las flechas del día cambian el día que se ve, sin pasar de hoy", async () => {
    const usuario = userEvent.setup();
    await mostrar();
    const dia = screen.getByRole("group", { name: "Día del plano" });
    expect(dia).toHaveTextContent("Mañana25");

    await usuario.click(within(dia).getByRole("button", { name: "Día anterior" }));

    expect(consultarMapa).toHaveBeenLastCalledWith("2026-11-24", expect.anything());
  });

  it("cada tamaño dice cuántas libres tiene a esa hora y al tocarlo lo elige", async () => {
    await mostrar();

    expect(screen.getByRole("button", { name: "Fútbol 5, 1 libre" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.setup().click(screen.getByRole("button", { name: "Fútbol 7, sin precio" }));

    expect(screen.getByRole("button", { name: "Fútbol 7, sin precio" })).toHaveAttribute("aria-pressed", "true");
  });
});
