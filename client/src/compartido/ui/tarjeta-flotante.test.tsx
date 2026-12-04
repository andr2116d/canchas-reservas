import { Activity } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TarjetaFlotante } from "./tarjeta-flotante";

describe("TarjetaFlotante", () => {
  it("se abre con su título y se cierra con el botón Cerrar", async () => {
    const alCerrar = vi.fn();
    render(
      <TarjetaFlotante titulo="Restablecer contraseña" abierta alCerrar={alCerrar}>
        <p>Contenido</p>
      </TarjetaFlotante>,
    );

    expect(screen.getByRole("dialog", { name: "Restablecer contraseña" })).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    expect(alCerrar).toHaveBeenCalled();
  });

  it("si la página se oculta al navegar, se cierra sin avisar y vuelve a abrirse al mostrarse", () => {
    const alCerrar = vi.fn();
    const pagina = (modo: "visible" | "hidden") => (
      <Activity mode={modo}>
        <TarjetaFlotante titulo="Editar cancha" abierta alCerrar={alCerrar}>
          <p>Contenido</p>
        </TarjetaFlotante>
      </Activity>
    );
    const { rerender, container } = render(pagina("visible"));
    const dialogo = container.querySelector("dialog")!;

    rerender(pagina("hidden"));
    expect(dialogo.open).toBe(false);
    expect(alCerrar).not.toHaveBeenCalled();

    rerender(pagina("visible"));
    expect(dialogo.open).toBe(true);
  });
});

