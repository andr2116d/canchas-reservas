import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { guardarPlazo } from "../servicios/plazo-de-pago.api";
import type { PlazoConsultado } from "../servicios/plazo-de-pago";
import { AjusteDelPlazo } from "./ajuste-del-plazo";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";

const navegar = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navegar }));
vi.mock("../servicios/plazo-de-pago.api", () => ({ guardarPlazo: vi.fn() }));

const VIGENTE = { minutos: 30, version: 6, guardadaEn: "2026-11-28T15:10:00.000Z", guardadaPor: "Valeria León" };
const ANTERIOR = { minutos: 20, version: 5, guardadaEn: "2026-11-27T15:10:00.000Z", guardadaPor: "Valeria León" };

function mostrar(consultado: Partial<PlazoConsultado> = {}) {
  render(<AjusteDelPlazo consultado={{ vigente: VIGENTE, historial: [VIGENTE, ANTERIOR], porDefecto: 15, ...consultado }} />, { wrapper: ProveedorDeAvisos });
}

const campo = () => screen.getByLabelText(/^Minutos para pagar/);
const guardar = () => screen.getByRole("button", { name: "Guardar plazo" });

describe("AjusteDelPlazo", () => {
  beforeEach(() => vi.resetAllMocks());

  it("muestra el plazo vigente, quién lo guardó y cuánto queda guardado un turno", () => {
    mostrar();

    expect(screen.getByRole("heading", { name: "Plazo para pagar" })).toBeInTheDocument();
    expect(campo()).toHaveValue("30");
    expect(screen.getByText(/Vigente desde/)).toHaveTextContent("por Valeria León");
    expect(screen.getByText(/El turno espera el pago/)).toHaveTextContent("El turno espera el pago 30 minutos, o hasta que empiece si es antes.");
  });

  it("sin plazo guardado dice que rigen 15 minutos por defecto", () => {
    mostrar({ vigente: undefined, historial: [] });

    expect(campo()).toHaveValue("15");
    expect(screen.getByText("Rige el plazo por defecto: 15 minutos.")).toBeInTheDocument();
  });

  it("solo deja escribir números y escribe las horas para leerlas sin calcular", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "9a0m");

    expect(campo()).toHaveValue("90");
    expect(screen.getByText(/El turno espera el pago/)).toHaveTextContent("1 h 30 min");
    await usuario.clear(campo());
    await usuario.type(campo(), "1440");
    expect(screen.getByText(/El turno espera el pago/)).toHaveTextContent("24 h,");
  });

  it("no guarda minutos fuera de 1 a 1440 y dice por qué", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "1441");
    await usuario.click(guardar());

    expect(await screen.findByText("Usa un número entero de minutos, de 1 a 1440.")).toBeInTheDocument();
    expect(guardarPlazo).not.toHaveBeenCalled();
  });

  it("guarda sobre la versión vigente, avisa que rige para las reservas nuevas y refresca", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarPlazo).mockResolvedValue({ tipo: "guardado", cambio: true, version: 7 });
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "45");
    await usuario.click(guardar());

    expect(guardarPlazo).toHaveBeenCalledWith({ minutos: "45" }, 6);
    expect(await screen.findByRole("status")).toHaveTextContent("Plazo guardado. Rige para las reservas nuevas; las ya separadas vencen a su hora.");
    expect(navegar.refresh).toHaveBeenCalled();
  });

  it("sin plazo guardado, guarda sobre la versión vacía", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarPlazo).mockResolvedValue({ tipo: "guardado", cambio: true, version: 1 });
    mostrar({ vigente: undefined, historial: [] });

    await usuario.clear(campo());
    await usuario.type(campo(), "45");
    await usuario.click(guardar());

    expect(guardarPlazo).toHaveBeenCalledWith({ minutos: "45" }, null);
  });

  it("si otra persona cambió el plazo, lo dice junto al campo sin perder lo escrito", async () => {
    const usuario = userEvent.setup();
    const conflicto = "El plazo cambió mientras se editaba: ahora es de 20 minutos. Revísalo y guarda otra vez.";
    vi.mocked(guardarPlazo).mockResolvedValueOnce({ tipo: "cambio-mientras-se-editaba", version: 8, mensaje: conflicto, errores: { minutos: conflicto } }).mockResolvedValueOnce({ tipo: "guardado", cambio: true, version: 9 });
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "45");
    await usuario.click(guardar());
    expect(await screen.findByText(conflicto)).toBeInTheDocument();
    expect(campo()).toHaveValue("45");
    await usuario.click(guardar());

    expect(guardarPlazo).toHaveBeenLastCalledWith({ minutos: "45" }, 8);
  });

  it("guardar el mismo valor avisa que no había cambios", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarPlazo).mockResolvedValue({ tipo: "guardado", cambio: false, version: null });
    mostrar();

    await usuario.click(guardar());

    expect(await screen.findByRole("status")).toHaveTextContent("No había cambios: el plazo sigue igual.");
  });

  it("muestra junto al campo el error que devuelve el server", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarPlazo).mockResolvedValue({ tipo: "datos-rechazados", errores: { minutos: "Usa un número entero de minutos, de 1 a 1440." } });
    mostrar();

    await usuario.click(guardar());

    expect(await screen.findByText("Usa un número entero de minutos, de 1 a 1440.")).toBeInTheDocument();
  });

  it("enlaza a los cambios del plazo en el historial, en vez de listarlos aquí", () => {
    mostrar();

    expect(screen.getByRole("link", { name: "Ver cambios" })).toHaveAttribute("href", "/administracion/historial?categoria=PLAZO_DE_PAGO");
    expect(screen.queryByText(/anteriores/)).not.toBeInTheDocument();
  });
});
