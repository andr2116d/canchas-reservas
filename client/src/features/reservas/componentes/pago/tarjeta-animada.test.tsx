import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TarjetaAnimada } from "./tarjeta-animada";

const VACIA = { numero: "", vencimiento: "", cvv: "" };

describe("TarjetaAnimada", () => {
  it("dibuja lo que se escribe: el número con puntos hasta su largo, el vencimiento y cuánto se paga", () => {
    render(<TarjetaAnimada datos={{ ...VACIA, numero: "4111 11", vencimiento: "08/29" }} deEspaldas={false} monto="40.00" />);

    expect(screen.getByText("Paga S/ 40.00 en La Previa")).toBeInTheDocument();
    expect(screen.getByText("08/29")).toBeInTheDocument();
    expect(document.querySelector(".tarjeta-animada__numero")).toHaveTextContent("4111 11•• •••• ••••");
  });

  it("reconoce la marca por los primeros números", () => {
    render(<TarjetaAnimada datos={{ ...VACIA, numero: "5555 4444" }} deEspaldas={false} />);

    expect(screen.getByRole("img", { name: "Mastercard", hidden: true })).toBeInTheDocument();
  });

  it("es un dibujo: los lectores de pantalla leen los campos, no la tarjeta", () => {
    const { container } = render(<TarjetaAnimada datos={VACIA} deEspaldas={false} />);

    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });

  it("se da vuelta para el CVV y nunca muestra sus números", () => {
    const { container } = render(<TarjetaAnimada datos={{ ...VACIA, numero: "4111", cvv: "123" }} deEspaldas />);

    expect(container.firstElementChild).toHaveAttribute("data-de-espaldas");
    expect(screen.getByText("•••")).toBeInTheDocument();
    expect(screen.queryByText("123")).not.toBeInTheDocument();
  });

  it("una American Express no se da vuelta: su código va al frente", () => {
    const { container } = render(<TarjetaAnimada datos={{ ...VACIA, numero: "3782 822463", cvv: "12" }} deEspaldas />);

    expect(container.firstElementChild).not.toHaveAttribute("data-de-espaldas");
    expect(screen.getByText("Código ••")).toBeInTheDocument();
  });
});
