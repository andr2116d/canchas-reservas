import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useEffect } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { CampoDeTexto, type CampoDeTextoProps } from "./campo-de-texto";
import { digitosHasta } from "./filtros-de-entrada";

function Formulario({ children, error }: { children: ReactNode; error?: string }) {
  const formulario = useForm({ defaultValues: { cantidad: "" } });
  useEffect(() => {
    if (error) formulario.setError("cantidad", { message: error });
  }, [error, formulario]);
  return <FormProvider {...formulario}>{children}</FormProvider>;
}

function mostrar(props: Partial<CampoDeTextoProps> = {}, error?: string) {
  render(
    <Formulario error={error}>
      <CampoDeTexto nombre="cantidad" etiqueta="Minutos para pagar" {...props} />
    </Formulario>,
  );
  return screen.getByLabelText(/^Minutos para pagar/);
}

describe("CampoDeTexto", () => {
  it("asocia la etiqueta, la ayuda y el campo obligatorio", () => {
    const campo = mostrar({ ayuda: "De 1 a 1440." });

    expect(campo).toBeRequired();
    expect(campo).toHaveAccessibleDescription("De 1 a 1440.");
  });

  it("muestra la unidad dentro del campo, sin que se lea dos veces", () => {
    const campo = mostrar({ sufijo: "min" });

    expect(screen.getByText("min")).toHaveAttribute("aria-hidden", "true");
    expect(campo.parentElement).toContainElement(screen.getByText("min"));
    expect(campo).toHaveClass("pr-14");
  });

  it("destaca la cifra cuando es el único dato de la regla", () => {
    expect(mostrar({ destacado: true })).toHaveClass("text-4xl");
  });

  it("descarta lo que no pasa el filtro al escribir", async () => {
    const usuario = userEvent.setup();
    const campo = mostrar({ filtrarEntrada: digitosHasta(3) });

    await usuario.type(campo, "1a2b34");

    expect(campo).toHaveValue("123");
  });

  it("anuncia el error y marca el campo como inválido", async () => {
    const campo = mostrar({}, "Usa un número entero de minutos, de 1 a 1440.");

    await waitFor(() => expect(campo).toHaveAttribute("aria-invalid", "true"));
    expect(campo).toHaveAccessibleDescription("Usa un número entero de minutos, de 1 a 1440.");
  });
});
