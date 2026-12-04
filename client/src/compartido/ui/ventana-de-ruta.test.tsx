import { Activity } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VentanaDeRuta } from "./ventana-de-ruta";

const volver = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: volver }) }));

function abrir() {
  render(
    <VentanaDeRuta etiqueta="Ingresa para reservar">
      <label>Correo<input /></label>
    </VentanaDeRuta>,
  );
  return screen.getByRole("dialog", { name: "Ingresa para reservar" });
}

describe("VentanaDeRuta", () => {
  beforeEach(() => volver.mockReset());

  it("se abre sola sobre la página con su contenido", () => {
    const ventana = abrir();

    expect(ventana).toHaveAttribute("open");
    expect(screen.getByLabelText("Correo")).toBeInTheDocument();
  });

  it("«Cerrar» vuelve a la página de la que vino", async () => {
    abrir();

    await userEvent.click(screen.getByRole("button", { name: "Cerrar y volver" }));

    expect(volver).toHaveBeenCalledTimes(1);
  });

  it("Escape la cierra igual que el botón", () => {
    const ventana = abrir();

    fireEvent(ventana, new Event("cancel"));
    fireEvent(ventana, new Event("close"));

    expect(volver).toHaveBeenCalledTimes(1);
  });

  it("un clic fuera de la tarjeta la cierra; uno dentro, no", async () => {
    const ventana = abrir();

    await userEvent.click(screen.getByLabelText("Correo"));
    expect(volver).not.toHaveBeenCalled();

    fireEvent.click(ventana);
    expect(volver).toHaveBeenCalledTimes(1);
  });

  it("si la página se oculta al navegar, se cierra sin volver atrás: el fondo no queda inerte", () => {
    const pagina = (modo: "visible" | "hidden") => (
      <Activity mode={modo}>
        <VentanaDeRuta etiqueta="Inicia sesión">
          <p>Formulario</p>
        </VentanaDeRuta>
      </Activity>
    );
    const { rerender, container } = render(pagina("visible"));
    const dialogo = container.querySelector("dialog")!;

    rerender(pagina("hidden"));

    expect(dialogo.open).toBe(false);
    expect(volver).not.toHaveBeenCalled();
  });
});

