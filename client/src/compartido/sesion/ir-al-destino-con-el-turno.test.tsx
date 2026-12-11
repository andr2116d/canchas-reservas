import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IrAlDestinoConElTurno } from "./ir-al-destino-con-el-turno";

const reemplazar = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: reemplazar }) }));

describe("IrAlDestinoConElTurno", () => {
  beforeEach(() => reemplazar.mockReset());

  it("lleva al jugador a confirmar el turno elegido en la dirección", () => {
    window.history.replaceState(null, "", "/iniciar-sesion?cancha=1&fecha=2026-12-11&desde=06%3A30");

    render(<IrAlDestinoConElTurno destino="/inicio" />);

    expect(reemplazar).toHaveBeenCalledWith("/inicio/reservar/confirmar?cancha=1&fecha=2026-12-11&desde=06%3A30");
  });

  it("sin turno en la dirección, o con una cuenta del personal, va a su panel", () => {
    window.history.replaceState(null, "", "/iniciar-sesion");
    render(<IrAlDestinoConElTurno destino="/inicio" />);
    window.history.replaceState(null, "", "/registro?cancha=1&fecha=2026-12-11&desde=06%3A30");
    render(<IrAlDestinoConElTurno destino="/recepcion" />);

    expect(reemplazar.mock.calls).toEqual([["/inicio"], ["/recepcion"]]);
  });
});
