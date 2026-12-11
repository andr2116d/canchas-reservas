import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { exigirPanel } from "@/compartido/sesion/sesion.servidor";
import { MarcoDelJugador } from "./marco-del-jugador";

vi.mock("@/compartido/sesion/sesion.servidor", () => ({ exigirPanel: vi.fn(), sesionDeLaVisita: vi.fn() }));
// La barra y el pie leen la sesión y el local en el server: aquí basta con su lugar.
vi.mock("./barra-del-sitio", () => ({ BarraDelSitio: () => <header>Barra del sitio</header> }));
vi.mock("./identidad-del-local", () => ({ IdentidadDelLocal: () => null, IdentidadDelLocalCargada: () => null, MediosDePagoCargados: () => null }));
vi.mock("./aviso-de-cookies", () => ({ AvisoDeCookies: () => null }));

describe("MarcoDelJugador", () => {
  it("exige la sesión de jugador y muestra su página dentro de la web, con la barra y el pie del sitio", async () => {
    render(await MarcoDelJugador({ children: <h1>Hola, Lucía.</h1> }));

    expect(exigirPanel).toHaveBeenCalledWith("JUGADOR");
    expect(screen.getByRole("banner")).toHaveTextContent("Barra del sitio");
    expect(screen.getByRole("main")).toContainElement(screen.getByRole("heading", { name: "Hola, Lucía." }));
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });
});
