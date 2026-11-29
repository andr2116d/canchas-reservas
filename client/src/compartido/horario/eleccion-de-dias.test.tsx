import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import type { DiaDeLaSemana } from "./horario";
import { EleccionDeDias } from "./eleccion-de-dias";

function ConEstado({ inicial }: { inicial: DiaDeLaSemana[] }) {
  const [dias, setDias] = useState(inicial);
  return (
    <>
      <EleccionDeDias id="dias" etiqueta="Días de atención" accion="Atiende el" dias={dias} alCambiar={setDias} />
      <output>{dias.join(",")}</output>
    </>
  );
}

describe("EleccionDeDias", () => {
  it("marca los días elegidos y los nombra para el lector de pantalla", () => {
    render(<ConEstado inicial={["LUNES"]} />);

    expect(screen.getByRole("group", { name: "Días de atención" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Atiende el lunes" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Atiende el martes" })).toHaveAttribute("aria-pressed", "false");
  });

  it("al agregar un día lo deja en su lugar de la semana, y al tocarlo de nuevo lo quita", async () => {
    const usuario = userEvent.setup();
    render(<ConEstado inicial={["VIERNES"]} />);

    await usuario.click(screen.getByRole("button", { name: "Atiende el lunes" }));
    expect(screen.getByRole("status")).toHaveTextContent("LUNES,VIERNES");

    await usuario.click(screen.getByRole("button", { name: "Atiende el viernes" }));
    expect(screen.getByRole("status")).toHaveTextContent("LUNES");
  });

  it("los atajos eligen varios días de una vez", async () => {
    const usuario = userEvent.setup();
    render(<ConEstado inicial={[]} />);

    await usuario.click(screen.getByRole("button", { name: "Lunes a viernes" }));

    expect(screen.getByRole("status")).toHaveTextContent("LUNES,MARTES,MIERCOLES,JUEVES,VIERNES");
  });
});
