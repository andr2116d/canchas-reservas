import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mapaDePrueba } from "../../../../test/features/disponibilidad/mapa-de-prueba";
import { escucharCambios } from "@/compartido/disponibilidad/avisos-de-cambios";
import type { AvisosDeCambios } from "@/compartido/disponibilidad/avisos-de-cambios";
import type { MapaDelDia } from "../servicios/disponibilidad";
import { consultarMapa } from "../servicios/disponibilidad.api";
import { type EleccionInicial, useEleccionDelTurno } from "./use-eleccion-del-turno";

vi.mock("../servicios/disponibilidad.api", () => ({ consultarMapa: vi.fn() }));
vi.mock("@/compartido/disponibilidad/avisos-de-cambios", () => ({ escucharCambios: vi.fn() }));

let avisar: AvisosDeCambios["alCambiar"] = () => undefined;

async function elegir(inicial?: EleccionInicial, mapa: MapaDelDia = mapaDePrueba()) {
  vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa });
  const vista = renderHook(() => useEleccionDelTurno(inicial));
  await waitFor(() => expect(vista.result.current.mapa).toBeDefined());
  return vista;
}

/** El mapa de prueba con otro estado para una cancha a una hora. */
function conEstado(desde: string, canchaId: number, estado: "DISPONIBLE" | "OCUPADO"): MapaDelDia {
  const mapa = mapaDePrueba();
  const tipo = mapa.tipos[0];
  if (tipo.estado !== "CON_TURNOS") throw new Error("El mapa de prueba cambió");
  const turno = tipo.turnos.find((t) => t.desde === desde)!;
  turno.canchas = turno.canchas.map((c) => (c.canchaId === canchaId ? { ...c, estado } : c));
  return mapa;
}

// La consulta en vivo pide como máximo una vez por segundo: se espera algo más que ese segundo.
const ESPERA_DE_LA_CONSULTA = { timeout: 3000 };

describe("useEleccionDelTurno", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(escucharCambios).mockImplementation((oyentes) => {
      avisar = oyentes.alCambiar;
      return () => undefined;
    });
  });

  it("empieza en el primer tipo, en la primera hora con canchas libres y con una cancha sugerida", async () => {
    const { result } = await elegir();

    expect(result.current.tipo?.tipo).toBe("FUTBOL_5");
    expect(result.current.hora?.desde).toBe("17:00");
    expect(result.current.elegida?.nombre).toBe("Cancha 1");
    expect(result.current.esSugerida).toBe(true);
  });

  it("al elegir otra hora sugiere una cancha libre de esa hora", async () => {
    const { result } = await elegir();

    act(() => result.current.elegirHora("18:00"));

    expect(result.current.hora?.desde).toBe("18:00");
    expect(result.current.elegida?.nombre).toBe("Cancha 1");
  });

  it("deja elegir una cancha libre y no una ocupada", async () => {
    const { result } = await elegir(undefined, conEstado("17:00", 2, "DISPONIBLE"));

    act(() => result.current.elegirCancha(2));
    expect(result.current.elegida?.nombre).toBe("Cancha 2");
    expect(result.current.esSugerida).toBe(false);

    act(() => result.current.elegirHora("20:00"));
    act(() => result.current.elegirCancha(1));
    expect(result.current.elegida).toBeUndefined();
  });

  it("si la cancha elegida se ocupa, sugiere otra y avisa por qué cambió", async () => {
    const { result } = await elegir(undefined, conEstado("17:00", 2, "DISPONIBLE"));
    act(() => result.current.elegirCancha(2));

    vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa: mapaDePrueba() });
    act(() => avisar());

    await waitFor(() => expect(result.current.aviso).toBe("La Cancha 2 se ocupó. Te dejamos la Cancha 1."), ESPERA_DE_LA_CONSULTA);
    expect(result.current.elegida?.nombre).toBe("Cancha 1");
  });

  it("si se ocupa la última cancha libre de esa hora, avisa que hay que elegir otra hora", async () => {
    const { result } = await elegir();
    act(() => result.current.elegirCancha(1));

    vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa: conEstado("17:00", 1, "OCUPADO") });
    act(() => avisar());

    await waitFor(() => expect(result.current.aviso).toBe("La Cancha 1 se ocupó. A las 17:00 ya no quedan canchas libres."), ESPERA_DE_LA_CONSULTA);
    expect(result.current.elegida).toBeUndefined();
  });

  it("empieza con el turno que trae la dirección", async () => {
    const { result } = await elegir({ fecha: "2026-11-25", tipo: "FUTBOL_5", desde: "18:00", canchaId: 1 });

    expect(consultarMapa).toHaveBeenCalledWith("2026-11-25", expect.any(AbortSignal));
    expect(result.current.hora?.desde).toBe("18:00");
    expect(result.current.esSugerida).toBe(false);
  });

  it("con una cancha sin hora (desde el catálogo), empieza en la primera hora en que esa cancha está libre", async () => {
    const { result } = await elegir({ tipo: "FUTBOL_5", canchaId: 2 }, conEstado("18:00", 2, "DISPONIBLE"));

    expect(result.current.hora?.desde).toBe("18:00");
    expect(result.current.elegida?.nombre).toBe("Cancha 2");
    expect(result.current.esSugerida).toBe(false);
    expect(result.current.aviso).toBeUndefined();
  });

  it("la cancha pedida se mantiene al cambiar de día", async () => {
    const { result } = await elegir({ tipo: "FUTBOL_5", canchaId: 2 }, conEstado("18:00", 2, "DISPONIBLE"));

    act(() => result.current.elegirFecha("2026-11-26"));

    await waitFor(() => expect(consultarMapa).toHaveBeenLastCalledWith("2026-11-26", expect.any(AbortSignal)));
    await waitFor(() => expect(result.current.elegida?.nombre).toBe("Cancha 2"));
    expect(result.current.hora?.desde).toBe("18:00");
  });

  it("si la cancha pedida no está libre a la hora elegida, sugiere otra y lo dice", async () => {
    const { result } = await elegir({ tipo: "FUTBOL_5", canchaId: 2 }, conEstado("18:00", 2, "DISPONIBLE"));

    act(() => result.current.elegirHora("17:00"));

    expect(result.current.elegida?.nombre).toBe("Cancha 1");
    expect(result.current.aviso).toBe("La Cancha 2 no está libre a las 17:00. Te sugerimos la Cancha 1.");
  });

  it("si la cancha pedida no tiene turnos libres ese día, lo dice y sugiere otra", async () => {
    const { result } = await elegir({ tipo: "FUTBOL_5", canchaId: 2 });

    expect(result.current.elegida?.nombre).toBe("Cancha 1");
    expect(result.current.aviso).toBe("La Cancha 2 no tiene turnos libres este día. Te sugerimos la Cancha 1.");
  });

  it("ignora una hora, un tipo o una cancha de la dirección que no existen", async () => {
    const { result } = await elegir({ tipo: "FUTBOL_7", desde: "03:00", canchaId: 99 });

    expect(result.current.tipo?.tipo).toBe("FUTBOL_7");
    expect(result.current.hora).toBeUndefined();
    expect(result.current.elegida).toBeUndefined();
  });

  it("cambiar de tipo vuelve a la primera hora con canchas libres de ese tipo", async () => {
    const { result } = await elegir();

    act(() => result.current.elegirTipo("FUTBOL_7"));

    expect(result.current.tipo?.tipo).toBe("FUTBOL_7");
    expect(result.current.horas).toEqual([]);
  });

  it("al cambiar de día pide ese día y empieza de nuevo la elección", async () => {
    const { result } = await elegir();
    act(() => result.current.elegirHora("18:00"));

    act(() => result.current.elegirFecha("2026-11-26"));

    await waitFor(() => expect(consultarMapa).toHaveBeenLastCalledWith("2026-11-26", expect.any(AbortSignal)));
    expect(result.current.hora?.desde).toBe("17:00");
  });

  it("si la consulta falla, dice el error", async () => {
    vi.mocked(consultarMapa).mockResolvedValue({ tipo: "error", mensaje: "No hay conexión con el servidor." });
    const { result } = renderHook(() => useEleccionDelTurno());

    await waitFor(() => expect(result.current.error).toBe("No hay conexión con el servidor."));
    expect(result.current.mapa).toBeUndefined();
  });

  it("permite elegir varios turnos seguidos, acotados al tope, y calcula el rango y precio del bloque", async () => {
    vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa: mapaDePrueba() });
    const { result } = renderHook(() => useEleccionDelTurno({ desde: "17:00", turnos: 5 }, 3));
    await waitFor(() => expect(result.current.mapa).toBeDefined());

    expect(result.current.turnosElegidos).toBe(3);
    expect(result.current.elegida).toBeUndefined();

    act(() => result.current.elegirTurnos(2));

    expect(result.current.turnosElegidos).toBe(2);
    expect(result.current.hora).toMatchObject({ desde: "17:00", hasta: "19:00", precio: "140.00", adelanto: "70.00", libres: 1 });
    expect(result.current.elegida?.nombre).toBe("Cancha 1");
  });

  it("si al subir la cantidad de turnos la cancha elegida se ocupa en la hora nueva, sugiere otra y avisa", async () => {
    const mapa = conEstado("17:00", 2, "DISPONIBLE");
    const { result } = await elegir({ desde: "17:00", canchaId: 2 }, mapa);
    expect(result.current.elegida?.nombre).toBe("Cancha 2");

    act(() => result.current.elegirTurnos(2));

    expect(result.current.elegida?.nombre).toBe("Cancha 1");
    expect(result.current.aviso).toBe("La Cancha 2 no está libre para 2 turnos seguidos. Te dejamos la Cancha 1.");
  });

  it("si se ocupa la segunda hora del bloque en vivo, avisa y suelta la cancha", async () => {
    const { result } = await elegir({ desde: "17:00", canchaId: 1, turnos: 2 });
    expect(result.current.elegida?.nombre).toBe("Cancha 1");

    vi.mocked(consultarMapa).mockResolvedValue({ tipo: "consultado", mapa: conEstado("18:00", 1, "OCUPADO") });
    act(() => avisar());

    await waitFor(() =>
      expect(result.current.aviso).toBe("La Cancha 1 se ocupó. Para 2 turnos desde las 17:00 ya no quedan canchas libres."),
      ESPERA_DE_LA_CONSULTA,
    );
    expect(result.current.elegida).toBeUndefined();
  });
});
