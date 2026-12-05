import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { clubDePrueba } from "../../../../test/compartido/club/club-de-prueba";
import { PaginaDeContacto } from "./pagina-de-contacto";
import { ResumenDeContacto } from "./resumen-de-contacto";
import { PreciosDelClub } from "./precios-del-club";

// La foto no importa en estas pruebas: basta con que la sección se arme.
vi.mock("next/image", () => ({ default: () => null }));

const club = clubDePrueba();

describe("Secciones de la portada", () => {
  it("el marcador de precios da el turno de día y de noche de cada tipo, desde qué hora es de noche y cuánto dura", () => {
    render(<PreciosDelClub tarifas={club.tarifas} horario={club.horario} />);

    const marcador = screen.getByRole("table", { name: "Precio de un turno por cancha, con IGV" });
    const futbol5 = within(marcador).getByRole("row", { name: /Fútbol 5/ });
    expect(within(futbol5).getAllByRole("cell").map((celda) => celda.textContent)).toEqual(["S/ 60.00", "S/ 80.00"]);
    expect(within(marcador).getByRole("columnheader", { name: /De noche/ })).toHaveTextContent("desde las 18:00");
    expect(within(futbol5).getByRole("rowheader")).toHaveTextContent("Fútbol 51 hora");
  });

  it("sin tarifas guardadas no inventa precios", () => {
    render(<PreciosDelClub tarifas={[]} horario={null} />);

    expect(screen.getByText("Pronto publicaremos nuestros precios.")).toBeInTheDocument();
  });

  it("el contacto muestra la dirección, cada teléfono para llamar y el correo para escribir", () => {
    render(<PaginaDeContacto club={{ horario: club.horario, local: club.local }} />);

    expect(screen.getByText("Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "987 654 321" })).toHaveAttribute("href", "tel:+51987654321");
    expect(screen.getByRole("link", { name: "(044) 123456" })).toHaveAttribute("href", "tel:+5144123456");
    expect(screen.getByRole("link", { name: "contacto@laprevia.pe" })).toHaveAttribute("href", "mailto:contacto@laprevia.pe");
  });

  it("el contacto da los datos del proveedor: razón social, RUC y el horario de oficina para reclamos", () => {
    render(<PaginaDeContacto club={{ horario: club.horario, local: club.local }} />);

    const proveedor = screen.getByRole("region", { name: "Datos del proveedor" });
    expect(proveedor).toHaveTextContent("Inversiones La Previa S.A.C.");
    expect(proveedor).toHaveTextContent("20131312955");
    expect(within(proveedor).getByText("Oficina").nextSibling).toHaveTextContent("Lunes a viernes, de 08:00 a 16:00, para atender reclamos");
  });

  it("el contacto dice a quién acudir según el caso", () => {
    render(<PaginaDeContacto club={{ horario: club.horario, local: club.local }} />);

    const casos = screen.getByRole("region", { name: "A quién acudir según el caso" });
    expect(within(casos).getByRole("link", { name: "Libro de Reclamaciones" })).toHaveAttribute("href", "/libro-de-reclamaciones");
    expect(within(casos).getByRole("link", { name: "Olvidé mi contraseña" })).toHaveAttribute("href", "/recuperar-contrasena");
    expect(casos).toHaveTextContent("En recepción, con tu documento: en efectivo, Yape o Plin.");
  });

  it("el contacto muestra legible una dirección guardada en mayúsculas", () => {
    const local = { ...club.local!, direccion: "AV. HONORIO DELGADO MZ Q LT 10, Trujillo, Trujillo, La Libertad" };
    render(<PaginaDeContacto club={{ horario: club.horario, local }} />);

    expect(screen.getByText("Av. Honorio Delgado Mz Q Lt 10, Trujillo, La Libertad")).toBeInTheDocument();
  });

  it("el resumen de la portada da la dirección, el teléfono y el horario, sin el correo", () => {
    render(<ResumenDeContacto horario={club.horario} local={club.local} />);

    expect(screen.getByText("Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "987 654 321" })).toHaveAttribute("href", "tel:+51987654321");
    expect(screen.getByText("Lunes").nextSibling).toHaveTextContent("08:00 – 23:00");
    expect(screen.queryByRole("link", { name: "contacto@laprevia.pe" })).not.toBeInTheDocument();
  });

  it("el resumen sin datos del local dice dónde se configuran", () => {
    render(<ResumenDeContacto horario={club.horario} local={null} />);

    expect(screen.getByText("La dirección y el teléfono se configuran en administración")).toBeInTheDocument();
  });

  it("con un solo teléfono muestra solo ese", () => {
    render(<PaginaDeContacto club={{ horario: club.horario, local: { ...club.local!, fijo: null } }} />);

    expect(screen.getAllByRole("link", { name: /^\d|^\(/ })).toHaveLength(1);
  });

  it("el contacto muestra el horario agrupado y dice qué datos faltan configurar", () => {
    render(<PaginaDeContacto club={{ horario: club.horario, local: null }} />);

    expect(screen.getByText("Lunes").nextSibling).toHaveTextContent("08:00 – 23:00");
    expect(screen.getByText("Martes a domingo").nextSibling).toHaveTextContent("Cerrado");
    expect(within(screen.getByRole("region", { name: "Llámanos o escríbenos" })).getAllByText("Se configura en administración")).toHaveLength(3);
    expect(within(screen.getByRole("region", { name: "Datos del proveedor" })).getAllByText("Se configura en administración")).toHaveLength(3);
  });
});
