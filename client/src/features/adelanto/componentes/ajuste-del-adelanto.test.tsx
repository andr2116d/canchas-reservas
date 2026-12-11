import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { guardarAdelanto } from "../servicios/adelanto.api";
import type { AdelantoConsultado } from "../servicios/adelanto";
import { AjusteDelAdelanto } from "./ajuste-del-adelanto";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";

const navegar = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navegar }));
vi.mock("../servicios/adelanto.api", () => ({ guardarAdelanto: vi.fn() }));

const VIGENTE = { porcentaje: 50, version: 6, guardadaEn: "2026-11-24T15:10:00.000Z", guardadaPor: "Valeria León" };
const ANTERIOR = { porcentaje: 40, version: 5, guardadaEn: "2026-11-23T15:10:00.000Z", guardadaPor: "Valeria León" };

function mostrar(consultado: Partial<AdelantoConsultado> = {}) {
  render(<AjusteDelAdelanto consultado={{ vigente: VIGENTE, historial: [VIGENTE, ANTERIOR], propuesta: 50, ...consultado }} />, { wrapper: ProveedorDeAvisos });
}

const campo = () => screen.getByLabelText(/^Porcentaje del precio/);
const reparto = () => screen.getByText("En un turno de S/ 100").closest("figure");
const guardar = () => screen.getByRole("button", { name: "Guardar adelanto" });

describe("AjusteDelAdelanto", () => {
  beforeEach(() => vi.resetAllMocks());

  it("muestra el adelanto vigente, quién lo guardó y desde cuándo", () => {
    mostrar();

    expect(screen.getByRole("heading", { name: "Adelanto mínimo" })).toBeInTheDocument();
    expect(campo()).toHaveValue("50");
    expect(screen.getByText(/Vigente desde/)).toHaveTextContent("por Valeria León");
    expect(reparto()).toHaveTextContent(/S\/ 50 al separar\s*S\/ 50 en el local/);
  });

  it("sin adelanto guardado propone el valor del server y avisa que falta guardarlo", () => {
    mostrar({ vigente: undefined, historial: [], propuesta: 50 });

    expect(campo()).toHaveValue("50");
    expect(screen.getByText("Sin guardar, nadie puede reservar: guárdalo para empezar.")).toBeInTheDocument();
  });

  it("solo deja escribir números y actualiza el ejemplo", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "3a5%9");

    expect(campo()).toHaveValue("359");
    await usuario.clear(campo());
    await usuario.type(campo(), "30");
    expect(reparto()).toHaveTextContent(/S\/ 30 al separar\s*S\/ 70 en el local/);
  });

  it("con el 100 % no queda nada para pagar en el local", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "100");

    expect(reparto()).toHaveTextContent("S/ 100 al separar");
    expect(reparto()).not.toHaveTextContent("en el local");
  });

  it("muestra la unidad dentro del campo", () => {
    mostrar();

    expect(campo().parentElement).toHaveTextContent("%");
  });

  it("no guarda un porcentaje fuera de 1 a 100 y dice por qué", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "0");
    await usuario.click(guardar());

    expect(await screen.findByText("Usa un número entero de 1 a 100.")).toBeInTheDocument();
    expect(guardarAdelanto).not.toHaveBeenCalled();
  });

  it("guarda sobre la versión vigente, avisa que rige para las reservas nuevas y refresca", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarAdelanto).mockResolvedValue({ tipo: "guardado", cambio: true, version: 7 });
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "40");
    await usuario.click(guardar());

    expect(guardarAdelanto).toHaveBeenCalledWith({ porcentaje: "40" }, 6);
    expect(await screen.findByRole("status")).toHaveTextContent("Adelanto guardado. Rige para las reservas nuevas; las ya hechas no cambian.");
    expect(navegar.refresh).toHaveBeenCalled();
  });

  it("sin adelanto guardado, el primero se guarda sobre la versión vacía", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarAdelanto).mockResolvedValue({ tipo: "guardado", cambio: true, version: 1 });
    mostrar({ vigente: undefined, historial: [] });

    await usuario.click(guardar());

    expect(guardarAdelanto).toHaveBeenCalledWith({ porcentaje: "50" }, null);
  });

  it("si otra persona cambió el adelanto, lo dice junto al campo sin perder lo escrito", async () => {
    const usuario = userEvent.setup();
    const conflicto = "El adelanto cambió mientras se editaba: ahora es de 30 %. Revísalo y guarda otra vez.";
    vi.mocked(guardarAdelanto).mockResolvedValueOnce({ tipo: "cambio-mientras-se-editaba", version: 8, mensaje: conflicto, errores: { porcentaje: conflicto } }).mockResolvedValueOnce({ tipo: "guardado", cambio: true, version: 9 });
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "40");
    await usuario.click(guardar());
    expect(await screen.findByText(conflicto)).toBeInTheDocument();
    expect(campo()).toHaveValue("40");
    await usuario.click(guardar());

    expect(guardarAdelanto).toHaveBeenLastCalledWith({ porcentaje: "40" }, 8);
  });

  it("guardar el mismo valor avisa que no había cambios", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarAdelanto).mockResolvedValue({ tipo: "guardado", cambio: false, version: null });
    mostrar();

    await usuario.click(guardar());

    expect(await screen.findByRole("status")).toHaveTextContent("No había cambios: el adelanto sigue igual.");
  });

  it("muestra junto al campo el error que devuelve el server", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarAdelanto).mockResolvedValue({ tipo: "datos-rechazados", errores: { porcentaje: "Usa un número entero de 1 a 100." } });
    mostrar();

    await usuario.click(guardar());

    expect(await screen.findByText("Usa un número entero de 1 a 100.")).toBeInTheDocument();
  });

  it("enlaza a los cambios del adelanto en el historial, en vez de listarlos aquí", () => {
    mostrar();

    expect(screen.getByRole("link", { name: "Ver cambios" })).toHaveAttribute("href", "/administracion/historial?categoria=ADELANTO");
    expect(screen.queryByText(/anteriores/)).not.toBeInTheDocument();
  });
});
