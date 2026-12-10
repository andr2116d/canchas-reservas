import { Activity } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { mapaDePrueba } from "../../../../../test/features/disponibilidad/mapa-de-prueba";
import { escucharCambios } from "@/compartido/disponibilidad/avisos-de-cambios";
import type { MapaDelDia } from "../../servicios/disponibilidad";
import { consultarMapa } from "../../servicios/disponibilidad.api";
import type { ContextoDelMapa } from "../tu-turno";
import { ElegirTurno, type ElegirTurnoProps } from "./elegir-turno";

vi.mock("../../servicios/disponibilidad.api", () => ({ consultarMapa: vi.fn() }));
vi.mock("@/compartido/disponibilidad/avisos-de-cambios", () => ({ escucharCambios: vi.fn() }));

function mostrar(mapa: MapaDelDia = mapaDePrueba(), contexto: ContextoDelMapa = "publico", extra: Partial<ElegirTurnoProps> = {}) {
  vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa });
  render(<ElegirTurno contexto={contexto} {...extra} />);
}

const horas = () => screen.getByRole("group", { name: "Hora de inicio" });
const canchas = () => screen.getByRole("group", { name: /^Canchas a las/ });
const tuTurno = () => screen.getByRole("complementary", { name: "Tu turno" });
const TURNO_EN_LA_DIRECCION = "cancha=1&fecha=2026-11-25&desde=17%3A00";

describe("ElegirTurno", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(escucharCambios).mockReturnValue(() => undefined);
  });

  it("muestra cada hora con su precio y cuántas canchas quedan libres", async () => {
    mostrar();

    const hora17 = await within(await screen.findByRole("group", { name: "Hora de inicio" })).findByRole("button", { name: /^17:00/ });
    expect(hora17).toHaveAccessibleName("17:00 a 18:00 · S/ 60.00 · 1 de 2 canchas libres");
    expect(screen.queryByRole("group", { name: /^Canchas a las/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Tu turno" })).not.toBeInTheDocument();
  });

  it("avanza al elegir la hora y permite cambiarla sin salir de la reserva", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole("button", { name: /^18:00 a 19:00/ }));
    expect(canchas()).toHaveAccessibleName("Canchas a las 18:00");
    expect(screen.getByRole("heading", { name: "Elige la cancha" })).toHaveFocus();
    expect(screen.queryByRole("group", { name: "Hora de inicio" })).not.toBeInTheDocument();
    expect(tuTurno()).toHaveTextContent("18:00–19:00");

    await usuario.click(screen.getByRole("button", { name: "Cambiar horario" }));
    expect(screen.getByRole("heading", { name: "Horario" })).toHaveFocus();
    expect(within(horas()).getByRole("button", { name: /^18:00/ })).toHaveAttribute("aria-pressed", "true");

    await usuario.click(within(horas()).getByRole("button", { name: /^17:00/ }));
    expect(canchas()).toHaveAccessibleName("Canchas a las 17:00");
    expect(tuTurno()).toHaveTextContent("17:00–18:00");
  });

  it("si el título de las canchas queda bajo lo fijo de abajo, sube la elección para mostrarlo", async () => {
    const usuario = userEvent.setup();
    const desplazar = vi.fn();
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(600);
    document.documentElement.style.scrollPaddingBottom = "100px";
    onTestFinished(() => {
      document.documentElement.style.scrollPaddingBottom = "";
      vi.restoreAllMocks();
    });
    mostrar();
    const hora18 = await screen.findByRole("button", { name: /^18:00 a 19:00/ });
    const zona = hora18.closest<HTMLElement>(".eleccion-del-turno");
    if (zona) zona.scrollIntoView = desplazar;
    vi.spyOn(HTMLHeadingElement.prototype, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ y: 480, height: 30 }));

    await usuario.click(hora18);

    expect(desplazar).toHaveBeenCalledWith({ block: "start", behavior: "instant" });
  });

  it("desde un enlace con hora abre las canchas de ese turno y deja corregirlo", async () => {
    mostrar(mapaDePrueba(), "publico", { inicial: { desde: "18:00" } });

    expect(await screen.findByRole("group", { name: "Canchas a las 18:00" })).toBeVisible();
    expect(screen.queryByRole("group", { name: "Hora de inicio" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cambiar horario" }));
    expect(within(horas()).getByRole("button", { name: /^18:00/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("si la hora del enlace ya empezó, no ofrece reservar una hora distinta", async () => {
    mostrar(mapaDePrueba({ ahora: "2026-11-25T21:30:00.000Z" }), "publico", { inicial: { desde: "16:00" } });

    expect(await screen.findByText("Ese horario ya no está disponible.")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Ingresar para reservar" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cambiar horario" }));
    expect(horas()).toBeVisible();
  });

  it("agrupa las horas por franja, muestra sus precios y deja visibles las llenas", async () => {
    mostrar();

    await screen.findByRole("group", { name: "Hora de inicio" });
    const dia = within(horas()).getByRole("group", { name: "De día" });
    const noche = within(horas()).getByRole("group", { name: "De noche" });
    expect(within(dia).getByRole("button", { name: /^17:00/ })).toBeEnabled();
    expect(within(noche).getByRole("button", { name: /^18:00/ })).toBeEnabled();
    expect(within(noche).getByRole("button", { name: /^20:00/ })).toBeDisabled();
    expect(within(dia).getByText(/S\/ 60\.00/)).toBeVisible();
    expect(within(noche).getByText(/S\/ 80\.00/)).toBeVisible();
  });

  it.each([
    ["recupera la hora del enlace", { desde: "17:00" }, "17:00"],
    ["mantiene la hora elegida si el enlace no trae una", undefined, "18:00"],
  ] as const)("al volver a la página, %s", async (_caso, inicial, desde) => {
    vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa: mapaDePrueba() });
    const pagina = (modo: "visible" | "hidden") => (
      <Activity mode={modo}><ElegirTurno contexto="publico" inicial={inicial} /></Activity>
    );
    const { rerender } = render(pagina("visible"));
    if (inicial) await userEvent.click(await screen.findByRole("button", { name: "Cambiar horario" }));
    await userEvent.click(await screen.findByRole("button", { name: /^18:00 a 19:00/ }));
    expect(canchas()).toHaveAccessibleName("Canchas a las 18:00");

    rerender(pagina("hidden"));
    rerender(pagina("visible"));

    expect(await screen.findByRole("group", { name: `Canchas a las ${desde}` })).toBeVisible();
  });

  it("si el enlace cambia de día con la misma hora, parte de nuevo con lo que trae", async () => {
    const usuario = userEvent.setup();
    vi.mocked(consultarMapa).mockImplementation(async (fecha) => ({ tipo: "consultado", mapa: mapaDePrueba({ fecha: fecha ?? "2026-11-25" }) }));
    const { rerender } = render(<ElegirTurno contexto="publico" inicial={{ fecha: "2026-11-25", desde: "17:00" }} />);
    await usuario.click(await screen.findByRole("button", { name: "Cambiar horario" }));
    await usuario.click(within(horas()).getByRole("button", { name: /^18:00/ }));

    rerender(<ElegirTurno contexto="publico" inicial={{ fecha: "2026-11-26", desde: "17:00" }} />);

    expect(await screen.findByRole("group", { name: "Canchas a las 17:00" })).toBeVisible();
    expect(consultarMapa).toHaveBeenLastCalledWith("2026-11-26", expect.any(AbortSignal));
  });

  it("sugiere una cancha libre y la deja lista para reservar sin elegir nada más", async () => {
    mostrar(mapaDePrueba(), "publico", { inicial: { desde: "17:00" } });

    const sugerida = await within(await screen.findByRole("group", { name: "Canchas a las 17:00" })).findByRole("button", { name: /Cancha 1/ });
    expect(sugerida).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Te sugerimos la Cancha 1, la primera libre. Toca otra si la prefieres.")).toBeInTheDocument();
    expect(tuTurno()).toHaveTextContent("Cancha 1");
    expect(tuTurno()).toHaveTextContent("17:00–18:00");
    expect(tuTurno()).toHaveTextContent("S/ 60.00");
  });

  it("sin cuenta, lleva a ingresar o crear la cuenta con el turno elegido", async () => {
    mostrar(mapaDePrueba(), "publico", { inicial: { desde: "17:00" } });

    const ingresar = await within(await screen.findByRole("complementary", { name: "Tu turno" })).findByRole("link", { name: "Ingresar para reservar" });
    expect(ingresar).toHaveAttribute("href", `/iniciar-sesion?${TURNO_EN_LA_DIRECCION}`);
    expect(within(tuTurno()).getByRole("link", { name: "Crear cuenta" })).toHaveAttribute("href", `/registro?${TURNO_EN_LA_DIRECCION}`);
  });

  it("con la cuenta de jugador lleva a confirmar ese turno", async () => {
    mostrar(mapaDePrueba(), "jugador", { inicial: { desde: "17:00" } });

    const reservar = await within(await screen.findByRole("complementary", { name: "Tu turno" })).findByRole("link", { name: "Reservar Cancha 1 · 17:00–18:00" });
    expect(reservar).toHaveAttribute("href", `/inicio/reservar/confirmar?${TURNO_EN_LA_DIRECCION}`);
  });

  it("las canchas que no están libres se ven en el local y no se pueden elegir", async () => {
    const usuario = userEvent.setup();
    mostrar();
    await usuario.click(within(await screen.findByRole("group", { name: "Hora de inicio" })).getByRole("button", { name: /^18:00/ }));

    const sinLuz = within(canchas()).getByRole("button", { name: "Cancha 2, sin luz" });
    expect(sinLuz).toBeDisabled();
    expect(within(sinLuz).getByText("Cancha 2")).toBeVisible();
    expect(within(sinLuz).getByText("Sin luz")).toBeVisible();
    expect(within(canchas()).getByRole("button", { name: "Cancha 1, libre" })).toBeEnabled();
  });

  it("agrupa las canchas en techadas y al aire libre, como en el local", async () => {
    mostrar(mapaDePrueba(), "publico", { inicial: { desde: "17:00" }, caracteristicas: { 1: ["TECHADA"] } });

    const techadas = await within(await screen.findByRole("group", { name: /^Canchas a las/ })).findByRole("group", { name: "Techadas" });
    expect(within(techadas).getByRole("button", { name: /^Cancha 1,/ })).toBeInTheDocument();
    expect(within(canchas()).getByRole("group", { name: "Al aire libre" })).toContainElement(within(canchas()).getByRole("button", { name: /^Cancha 2,/ }));
  });

  it("el pase dice cómo es la cancha elegida: su luz y sus detalles", async () => {
    mostrar(mapaDePrueba(), "publico", { inicial: { desde: "17:00" }, caracteristicas: { 1: ["TECHADA"] } });

    expect(await within(await screen.findByRole("complementary", { name: "Tu turno" })).findByText("Techada")).toBeInTheDocument();
    expect(within(tuTurno()).getByText("Con luz")).toBeInTheDocument();
  });

  it("cuenta los turnos que ya empezaron en vez de mostrarlos", async () => {
    mostrar(mapaDePrueba({ ahora: "2026-11-25T21:30:00.000Z" }));

    expect(await screen.findByText("Ya empezó 1 turno de hoy.")).toBeInTheDocument();
    expect(within(horas()).queryByRole("button", { name: /^16:00/ })).not.toBeInTheDocument();
  });

  it("un día que el local no abre lo dice en vez de mostrar horas", async () => {
    mostrar(mapaDePrueba({ local: "CERRADO" }));

    expect(await screen.findByText("El local no abre este día. Elige otra fecha.")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Hora de inicio" })).not.toBeInTheDocument();
  });

  it("si ya no quedan turnos ese día, ofrece ver el día siguiente", async () => {
    const usuario = userEvent.setup();
    mostrar(mapaDePrueba({ ahora: "2026-11-26T03:00:00.000Z" }));

    expect(await screen.findByText("Ya no quedan turnos por jugar este día.")).toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Ver el día siguiente" }));

    expect(consultarMapa).toHaveBeenLastCalledWith("2026-11-26", expect.any(AbortSignal));
  });

  it("cada tamaño dice cuántas canchas tiene el local", async () => {
    mostrar();

    expect(await screen.findByRole("button", { name: "Fútbol 5, 2 canchas" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Fútbol 7, 1 cancha" })).toBeInTheDocument();
  });

  it("un tipo de cancha sin precio dice que aún no se puede reservar", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(await screen.findByRole("button", { name: /^Fútbol 7/ }));

    expect(screen.getByText("Fútbol 7 todavía no tiene precio: sus turnos aún no se pueden reservar.")).toBeInTheDocument();
  });

  it("si la consulta falla lo dice", async () => {
    vi.mocked(consultarMapa).mockResolvedValue({ tipo: "error", mensaje: "No hay conexión con el servidor." });
    render(<ElegirTurno contexto="publico" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("No hay conexión con el servidor.");
  });

  it("permite elegir varios turnos seguidos desde Horario, actualiza el mapa y lleva turnos en el enlace", async () => {
    const usuario = userEvent.setup();
    mostrar(mapaDePrueba(), "jugador", { topeDeTurnos: 4 });

    const selector = await screen.findByRole("group", { name: "Turnos seguidos" });
    await usuario.click(within(selector).getByRole("button", { name: /^2 turnos/ }));

    const bloque17 = within(horas()).getByRole("button", { name: /^17:00 a 19:00/ });
    expect(bloque17).toBeEnabled();
    expect(bloque17).toHaveAccessibleName("17:00 a 19:00 · S/ 140.00 · 1 de 2 canchas libres · termina de noche");
    expect(within(horas()).getByRole("button", { name: /^20:00/ })).toBeDisabled();

    await usuario.click(bloque17);

    expect(tuTurno()).toHaveTextContent("17:00–19:00");
    expect(tuTurno()).toHaveTextContent("2 turnos seguidos");
    expect(tuTurno()).toHaveTextContent("S/ 140.00");
    const reservar = within(tuTurno()).getByRole("link", { name: "Reservar Cancha 1 · 17:00–19:00" });
    expect(reservar).toHaveAttribute("href", `/inicio/reservar/confirmar?${TURNO_EN_LA_DIRECCION}&turnos=2`);
  });

  it("deja ajustar la duración desde Elige la cancha y muestra desde qué hora se bloquea cada cancha", async () => {
    const usuario = userEvent.setup();
    const mapa = mapaDePrueba();
    const tipo = mapa.tipos[0];
    if (tipo.estado === "CON_TURNOS") tipo.turnos[1].canchas[1].estado = "DISPONIBLE";
    mostrar(mapa, "publico", { inicial: { desde: "17:00" }, topeDeTurnos: 4 });

    await screen.findByRole("group", { name: /^Canchas a las 17:00/ });
    const selector = screen.getByRole("group", { name: "Turnos seguidos" });
    await usuario.click(within(selector).getByRole("button", { name: /^2 turnos/ }));

    expect(tuTurno()).toHaveTextContent("17:00–19:00");
    const cancha2 = within(canchas()).getByRole("button", { name: "Cancha 2, sin luz a las 18:00" });
    expect(cancha2).toBeDisabled();
    expect(within(cancha2).getByText("Sin luz a las 18:00")).toBeVisible();
  });

  it("oculta el selector de turnos cuando el tope es uno y usa un contador compacto si pasa de seis", async () => {
    vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa: mapaDePrueba() });
    const { rerender } = render(<ElegirTurno contexto="publico" topeDeTurnos={1} />);
    await screen.findByRole("group", { name: "Hora de inicio" });
    expect(screen.queryByRole("group", { name: "Turnos seguidos" })).not.toBeInTheDocument();

    rerender(<ElegirTurno contexto="publico" topeDeTurnos={10} />);
    const selector = await screen.findByRole("group", { name: "Turnos seguidos" });
    expect(within(selector).getByRole("button", { name: "Sumar un turno" })).toBeEnabled();
    expect(within(selector).getByRole("button", { name: "Quitar un turno" })).toBeDisabled();
  });
});
