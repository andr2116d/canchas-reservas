import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { SelectorDeFecha, type SelectorDeFechaProps } from "./selector-de-fecha";

type Prueba = Partial<SelectorDeFechaProps> & { inicial?: string };

function Selector({ inicial = "", alCambiar, ...props }: Prueba) {
  const [valor, setValor] = useState(inicial);
  return (
    <>
      <label htmlFor="fecha">Fecha</label>
      <SelectorDeFecha
        id="fecha"
        etiqueta="Fecha"
        valor={valor}
        hoy="2026-12-06"
        alCambiar={(fecha) => {
          setValor(fecha);
          alCambiar?.(fecha);
        }}
        {...props}
      />
      <button type="button">Fuera</button>
    </>
  );
}

function mostrar(props: Prueba = {}) {
  const persona = userEvent.setup();
  const alCambiar = vi.fn();
  render(<Selector alCambiar={alCambiar} {...props} />);
  return { persona, alCambiar };
}

const campo = () => screen.getByRole("textbox", { name: "Fecha" });
const abrir = () => screen.getByRole("button", { name: "Elegir fecha en el calendario" });
const calendario = () => screen.getByRole("dialog", { name: "Calendario: Fecha" });
const dia = (nombre: string) => within(calendario()).getByRole("gridcell", { name: nombre });

describe("SelectorDeFecha", () => {
  it("se escribe con las barras puestas solas y entrega la fecha completa", async () => {
    const { persona, alCambiar } = mostrar();

    await persona.type(campo(), "14051998");

    expect(campo()).toHaveValue("14/05/1998");
    expect(alCambiar).toHaveBeenLastCalledWith("1998-05-14");
  });

  it("acepta una fecha pegada en otro formato", async () => {
    const { persona, alCambiar } = mostrar();
    await persona.click(campo());

    await persona.paste("1998-05-14");

    expect(campo()).toHaveValue("14/05/1998");
    expect(alCambiar).toHaveBeenLastCalledWith("1998-05-14");
  });

  it("mientras está incompleta no entrega nada, y al salir entrega lo escrito para que se revise", async () => {
    const { persona, alCambiar } = mostrar();

    await persona.type(campo(), "1405");
    expect(alCambiar).not.toHaveBeenCalled();
    await persona.tab();

    expect(alCambiar).toHaveBeenLastCalledWith("14/05");
  });

  it("abre el calendario en el mes de la fecha elegida, con ese día marcado y enfocado", async () => {
    const { persona } = mostrar({ inicial: "2026-12-10" });

    await persona.click(abrir());

    expect(within(calendario()).getByRole("heading", { name: "Diciembre de 2026" })).toBeVisible();
    expect(dia("10 de diciembre de 2026")).toHaveAttribute("aria-selected", "true");
    expect(dia("10 de diciembre de 2026")).toHaveFocus();
    expect(abrir()).toHaveAttribute("aria-expanded", "true");
  });

  it("sin fecha abre en hoy, que se distingue", async () => {
    const { persona } = mostrar();

    await persona.click(abrir());

    expect(dia("6 de diciembre de 2026, hoy")).toHaveFocus();
  });

  it("al tocar un día lo elige, cierra y devuelve el foco al botón", async () => {
    const { persona, alCambiar } = mostrar();
    await persona.click(abrir());

    await persona.click(dia("15 de diciembre de 2026"));

    expect(alCambiar).toHaveBeenLastCalledWith("2026-12-15");
    expect(campo()).toHaveValue("15/12/2026");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(abrir()).toHaveFocus();
  });

  it("se maneja con el teclado: flechas, cambio de mes y Enter", async () => {
    const { persona, alCambiar } = mostrar();
    await persona.click(abrir());

    await persona.keyboard("{ArrowRight}{ArrowDown}{PageDown}");
    expect(within(calendario()).getByRole("heading", { name: "Enero de 2027" })).toBeVisible();
    await persona.keyboard("{Enter}");

    expect(alCambiar).toHaveBeenLastCalledWith("2027-01-14");
  });

  it("Escape cierra sin elegir y devuelve el foco", async () => {
    const { persona, alCambiar } = mostrar();
    await persona.click(abrir());

    await persona.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(abrir()).toHaveFocus();
    expect(alCambiar).not.toHaveBeenCalled();
  });

  it("se cierra al tocar fuera", async () => {
    const { persona } = mostrar();
    await persona.click(abrir());

    await persona.click(screen.getByRole("button", { name: "Fuera" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("cambia de mes con sus flechas", async () => {
    const { persona } = mostrar();
    await persona.click(abrir());

    await persona.click(within(calendario()).getByRole("button", { name: "Mes anterior" }));

    expect(within(calendario()).getByRole("heading", { name: "Noviembre de 2026" })).toBeVisible();
  });

  it("no deja elegir días fuera del rango ni pasar a meses sin días permitidos", async () => {
    const { persona, alCambiar } = mostrar({ minimo: "2026-12-06", maximo: "2026-12-31" });
    await persona.click(abrir());

    expect(dia("5 de diciembre de 2026")).toHaveAttribute("aria-disabled", "true");
    await persona.click(dia("5 de diciembre de 2026"));
    expect(alCambiar).not.toHaveBeenCalled();
    expect(within(calendario()).getByRole("button", { name: "Mes anterior" })).toBeDisabled();
    expect(within(calendario()).getByRole("button", { name: "Mes siguiente" })).toBeDisabled();
  });

  it("del mes pasa al año: se elige el año, luego el mes y luego el día", async () => {
    const { persona, alCambiar } = mostrar();
    await persona.click(abrir());

    await persona.click(within(calendario()).getByRole("button", { name: /elegir el mes y el año/i }));
    await persona.click(within(calendario()).getByRole("button", { name: "Años anteriores" }));
    await persona.click(within(calendario()).getByRole("button", { name: "2010" }));
    await persona.click(within(calendario()).getByRole("button", { name: "Mayo" }));
    await persona.click(dia("14 de mayo de 2010"));

    expect(alCambiar).toHaveBeenLastCalledWith("2010-05-14");
  });

  it("para una fecha de nacimiento abre eligiendo el año, cerca del máximo", async () => {
    const { persona } = mostrar({ maximo: "2008-12-06", empezarPorElAnio: true });

    await persona.click(abrir());

    expect(within(calendario()).getByRole("button", { name: "2008" })).toHaveFocus();
    expect(within(calendario()).getByRole("button", { name: "1997" })).toBeEnabled();
    expect(within(calendario()).queryByRole("button", { name: "2009" })).not.toBeInTheDocument();
  });

  it("«Hoy» elige el día de hoy si se puede", async () => {
    const { persona, alCambiar } = mostrar();
    await persona.click(abrir());

    await persona.click(within(calendario()).getByRole("button", { name: "Hoy" }));

    expect(alCambiar).toHaveBeenLastCalledWith("2026-12-06");
  });

  it("el campo opcional se puede vaciar desde el calendario", async () => {
    const { persona, alCambiar } = mostrar({ inicial: "2026-12-10", opcional: true });
    await persona.click(abrir());

    await persona.click(within(calendario()).getByRole("button", { name: "Borrar" }));

    expect(alCambiar).toHaveBeenLastCalledWith("");
    expect(campo()).toHaveValue("");
  });

  it("resalta los días de un rango", async () => {
    const { persona } = mostrar({ inicial: "2026-12-10", rango: { desde: "2026-12-03", hasta: "2026-12-10" } });
    await persona.click(abrir());

    expect(dia("5 de diciembre de 2026")).toHaveAttribute("data-en-rango", "true");
    expect(dia("11 de diciembre de 2026")).not.toHaveAttribute("data-en-rango");
  });

  it("si cambia la fecha desde fuera, el campo la muestra", () => {
    const { rerender } = render(<SelectorDeFecha id="f" etiqueta="Fecha" valor="2026-12-10" hoy="2026-12-06" alCambiar={vi.fn()} />);

    rerender(<SelectorDeFecha id="f" etiqueta="Fecha" valor="2026-12-11" hoy="2026-12-06" alCambiar={vi.fn()} />);

    expect(screen.getByRole("textbox")).toHaveValue("11/12/2026");
  });
});
