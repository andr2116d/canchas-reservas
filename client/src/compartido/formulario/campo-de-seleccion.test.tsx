import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useEffect } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { CampoDeSeleccion } from "./campo-de-seleccion";

const OPCIONES = [
  { valor: "HUANCHACO", texto: "Huanchaco" },
  { valor: "MOCHE", texto: "Moche" },
];

function Formulario({ children, error }: { children: ReactNode; error?: string }) {
  const formulario = useForm({ defaultValues: { distrito: "" } });
  useEffect(() => {
    if (error) formulario.setError("distrito", { message: error });
  }, [error, formulario]);
  return <FormProvider {...formulario}>{children}</FormProvider>;
}

function mostrar(error?: string) {
  render(
    <Formulario error={error}>
      <CampoDeSeleccion nombre="distrito" etiqueta="Distrito" indicacion="Elige el distrito" opciones={OPCIONES} />
    </Formulario>,
  );
  return screen.getByRole("combobox", { name: /^Distrito/ });
}

describe("CampoDeSeleccion", () => {
  it("empieza en la indicación y ofrece las opciones", () => {
    const campo = mostrar();

    expect(campo).toHaveValue("");
    expect(campo).toBeRequired();
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Elige el distrito", "Huanchaco", "Moche"]);
  });

  it("deja elegir una opción", async () => {
    const usuario = userEvent.setup();
    const campo = mostrar();

    await usuario.selectOptions(campo, "Moche");

    expect(campo).toHaveValue("MOCHE");
  });

  it("anuncia el error y marca el campo", async () => {
    const campo = mostrar("Elige el distrito.");

    await waitFor(() => expect(campo).toHaveAttribute("aria-invalid", "true"));
    expect(campo).toHaveAccessibleDescription("Elige el distrito.");
  });
});
