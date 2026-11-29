import { beforeEach, describe, expect, it, vi } from "vitest";

const socket = vi.hoisted(() => {
  const manejadores = new Map<string, () => void>();
  return {
    manejadores,
    on: vi.fn((evento: string, manejador: () => void) => manejadores.set(evento, manejador)),
    close: vi.fn(),
    emitir: (evento: string) => manejadores.get(evento)?.(),
  };
});
const io = vi.hoisted(() => vi.fn(() => socket));
vi.mock("socket.io-client", () => ({ io }));

const { escucharAvisos } = await import("./canal-de-avisos");

describe("canal de avisos de la persona", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    socket.manejadores.clear();
  });

  it("cada pieza oye solo su evento: avisos o reservas", () => {
    const alAvisar = vi.fn();
    const alCambiarReservas = vi.fn();
    const dejarAvisos = escucharAvisos(alAvisar);
    const dejarReservas = escucharAvisos(alCambiarReservas, "reservas");

    socket.emitir("reservas");

    expect(alCambiarReservas).toHaveBeenCalledTimes(1);
    expect(alAvisar).not.toHaveBeenCalled();
    dejarAvisos();
    dejarReservas();
  });

  it("todas comparten un solo socket, que se cierra cuando nadie escucha", () => {
    const dejarUno = escucharAvisos(vi.fn());
    const dejarOtro = escucharAvisos(vi.fn(), "reservas");

    dejarUno();
    expect(socket.close).not.toHaveBeenCalled();
    dejarOtro();

    expect(io).toHaveBeenCalledTimes(1);
    expect(socket.close).toHaveBeenCalledTimes(1);
  });

  it("al conectarse, todas vuelven a pedir por si algo llegó antes", () => {
    const alAvisar = vi.fn();
    const alCambiarReservas = vi.fn();
    const dejarAvisos = escucharAvisos(alAvisar);
    const dejarReservas = escucharAvisos(alCambiarReservas, "reservas");

    socket.emitir("connect");

    expect(alAvisar).toHaveBeenCalledTimes(1);
    expect(alCambiarReservas).toHaveBeenCalledTimes(1);
    dejarAvisos();
    dejarReservas();
  });
});
