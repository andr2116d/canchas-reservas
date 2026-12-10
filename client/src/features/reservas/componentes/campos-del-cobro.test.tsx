import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { CamposDelCobro } from "./campos-del-cobro";

function Formulario({ children }: { children: ReactNode }) {
  const formulario = useForm({ defaultValues: { monto: "", metodo: "", numeroOperacion: "" } });
  return <FormProvider {...formulario}>{children}</FormProvider>;
}

const elegir = (metodo: string) => userEvent.selectOptions(screen.getByLabelText(/^Método de pago/), metodo);

describe("CamposDelCobro", () => {
  it("en efectivo dice cuánto cobrar cuando el saldo tiene céntimos que no existen en monedas", async () => {
    render(<Formulario><CamposDelCobro exacto={{ monto: "29.75", sentido: "COBRO" }} /></Formulario>);

    await elegir("EFECTIVO");

    expect(screen.getByRole("status")).toHaveTextContent("En efectivo se cobran S/ 29.70: los S/ 0.05 se redondean a favor del cliente.");
  });

  it("en efectivo dice cuánto entregar cuando la devolución tiene céntimos sueltos", async () => {
    render(<Formulario><CamposDelCobro exacto={{ monto: "37.75", sentido: "DEVOLUCION" }} /></Formulario>);

    await elegir("EFECTIVO");

    expect(screen.getByRole("status")).toHaveTextContent("En efectivo se entregan S/ 37.80: los S/ 0.05 se redondean a favor del cliente.");
  });

  it("no dice nada con Yape ni cuando el monto ya se da con monedas", async () => {
    const { rerender } = render(<Formulario><CamposDelCobro exacto={{ monto: "29.75", sentido: "COBRO" }} /></Formulario>);
    await elegir("YAPE");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    rerender(<Formulario><CamposDelCobro exacto={{ monto: "29.70", sentido: "COBRO" }} /></Formulario>);
    await elegir("EFECTIVO");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
