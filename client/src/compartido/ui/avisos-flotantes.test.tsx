import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos, useAvisar } from "./avisos-flotantes";

function BotonQueAvisa({ texto }: { texto: string }) {
  const avisar = useAvisar();
  return <button onClick={() => avisar(texto)}>{`Avisar ${texto}`}</button>;
}

function mostrar() {
  render(
    <ProveedorDeAvisos>
      <BotonQueAvisa texto="Plazo guardado." />
      <BotonQueAvisa texto="Ventana guardada." />
    </ProveedorDeAvisos>,
  );
  return screen.getByRole("status");
}

describe("ProveedorDeAvisos", () => {
  afterEach(() => vi.useRealTimers());

  it("empieza escondido y sin texto", () => {
    const aviso = mostrar();

    expect(aviso).toHaveAttribute("data-visible", "false");
    expect(aviso).toBeEmptyDOMElement();
  });

  it("muestra el aviso sobre vidrio y lo anuncia al lector de pantalla", async () => {
    const usuario = userEvent.setup();
    const aviso = mostrar();

    await usuario.click(screen.getByRole("button", { name: "Avisar Plazo guardado." }));

    expect(aviso).toHaveAttribute("data-visible", "true");
    expect(aviso).toHaveTextContent("Plazo guardado.");
    expect(aviso.firstElementChild).toHaveClass("vidrio-verde");
  });

  it("un aviso nuevo reemplaza al anterior", async () => {
    const usuario = userEvent.setup();
    const aviso = mostrar();

    await usuario.click(screen.getByRole("button", { name: "Avisar Plazo guardado." }));
    await usuario.click(screen.getByRole("button", { name: "Avisar Ventana guardada." }));

    expect(aviso).toHaveTextContent("Ventana guardada.");
    expect(aviso).not.toHaveTextContent("Plazo guardado.");
  });

  it("se esconde solo a los pocos segundos", () => {
    vi.useFakeTimers();
    const aviso = mostrar();

    act(() => screen.getByRole("button", { name: "Avisar Plazo guardado." }).click());
    act(() => vi.advanceTimersByTime(3500));

    expect(aviso).toHaveAttribute("data-visible", "false");
  });

  it("sin proveedor, avisar falla con un mensaje claro", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<BotonQueAvisa texto="Nada" />)).toThrow("Los avisos necesitan un ProveedorDeAvisos.");
  });
});
