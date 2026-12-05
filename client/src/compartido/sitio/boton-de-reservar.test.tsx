import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BotonDeReservar } from "./boton-de-reservar";

const ruta = vi.hoisted(() => ({ actual: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => ruta.actual }));

describe("BotonDeReservar", () => {
  afterEach(cleanup);

  it("lleva a la página de reservar", () => {
    render(<BotonDeReservar />);

    expect(screen.getByRole("link", { name: "Reservar" })).toHaveAttribute("href", "/reservar");
    expect(screen.getByRole("link", { name: "Reservar" })).not.toHaveAttribute("aria-current");
  });

  it("se marca cuando ya se está en la página de reservar", () => {
    ruta.actual = "/reservar";
    render(<BotonDeReservar />);

    expect(screen.getByRole("link", { name: "Reservar" })).toHaveAttribute("aria-current", "page");
  });
});
