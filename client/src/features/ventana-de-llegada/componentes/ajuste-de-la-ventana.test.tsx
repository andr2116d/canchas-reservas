import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { guardarVentanaDeLlegada } from "../servicios/ventana-de-llegada.api";
import type { VentanaConsultada } from "../servicios/ventana-de-llegada";
import { AjusteDeLaVentana } from "./ajuste-de-la-ventana";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";

const navegar = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navegar }));
vi.mock("../servicios/ventana-de-llegada.api", () => ({ guardarVentanaDeLlegada: vi.fn() }));

const VIGENTE = { minutosAntes: 30, minutosDespues: 15, version: 6, guardadaEn: "2026-11-28T15:10:00.000Z", guardadaPor: "Valeria León" };
const ANTERIOR = { minutosAntes: 20, minutosDespues: 10, version: 5, guardadaEn: "2026-11-27T15:10:00.000Z", guardadaPor: "Valeria León" };

function mostrar(consultada: Partial<VentanaConsultada> = {}) {
  render(<AjusteDeLaVentana consultada={{ inicial: { minutosAntes: 30, minutosDespues: 15 }, vigente: VIGENTE, historial: [VIGENTE, ANTERIOR], ...consultada }} />, { wrapper: ProveedorDeAvisos });
}

const antes = () => screen.getByLabelText(/^Antes del inicio/);
const despues = () => screen.getByLabelText(/^Después del inicio/);
const guardar = () => screen.getByRole("button", { name: "Guardar ventana" });
const ejemplo = () => screen.getByText(/Con un turno de las 20:00/);

describe("AjusteDeLaVentana", () => {
  beforeEach(() => vi.resetAllMocks());

  it("dice qué decide, muestra la ventana vigente y quién la guardó", () => {
    mostrar();

    expect(screen.getByRole("region", { name: "Ventana de check-in" })).toBeInTheDocument();
    expect(antes()).toHaveValue("30");
    expect(despues()).toHaveValue("15");
    expect(antes()).toHaveAccessibleDescription("Minutos, de 0 a 120.");
    expect(screen.getByText(/Vigente desde/)).toHaveTextContent("por Valeria León");
  });

  it("explica con un turno de ejemplo desde y hasta qué hora se hace el check-in", async () => {
    const usuario = userEvent.setup();
    mostrar();

    expect(ejemplo()).toHaveTextContent("Con un turno de las 20:00, el check-in se puede hacer de 19:30 a 20:15.");
    await usuario.clear(antes());
    await usuario.type(antes(), "90");
    expect(ejemplo()).toHaveTextContent("de 18:30 a 20:15.");
  });

  it("con cero minutos a cada lado, el check-in es solo a la hora de inicio", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.clear(antes());
    await usuario.type(antes(), "0");
    await usuario.clear(despues());
    await usuario.type(despues(), "0");

    expect(ejemplo()).toHaveTextContent("Con un turno de las 20:00, el check-in solo se puede hacer a las 20:00.");
  });

  it("sin ventana guardada empieza con la inicial y lo dice sin alarmar", () => {
    mostrar({ vigente: null, historial: [] });

    expect(antes()).toHaveValue("30");
    expect(screen.getByText("Rige la ventana inicial: 30 min antes y 15 min después.")).toBeInTheDocument();
  });

  it("solo deja escribir números y no guarda más de 120 minutos", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.clear(antes());
    await usuario.type(antes(), "1a21");
    expect(antes()).toHaveValue("121");
    await usuario.click(guardar());

    expect(await screen.findByText("Usa de 0 a 120 minutos.")).toBeInTheDocument();
    expect(guardarVentanaDeLlegada).not.toHaveBeenCalled();
  });

  it("guarda los minutos sobre la versión vigente, avisa que rige para las reservas nuevas y refresca", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarVentanaDeLlegada).mockResolvedValue({ tipo: "guardado", cambio: true, version: 7 });
    mostrar();

    await usuario.clear(despues());
    await usuario.type(despues(), "20");
    await usuario.click(guardar());

    expect(guardarVentanaDeLlegada).toHaveBeenCalledWith({ minutosAntes: "30", minutosDespues: "20" }, 6);
    expect(await screen.findByRole("status")).toHaveTextContent("Ventana guardada. Rige para las reservas nuevas; las ya hechas conservan la suya.");
    expect(navegar.refresh).toHaveBeenCalled();
  });

  it("sin ventana guardada, guarda sobre la versión vacía", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarVentanaDeLlegada).mockResolvedValue({ tipo: "guardado", cambio: true, version: 1 });
    mostrar({ vigente: null, historial: [] });

    await usuario.clear(despues());
    await usuario.type(despues(), "20");
    await usuario.click(guardar());

    expect(guardarVentanaDeLlegada).toHaveBeenCalledWith({ minutosAntes: "30", minutosDespues: "20" }, null);
  });

  it("si otra persona cambió la ventana, lo dice para todo el formulario sin perder lo escrito", async () => {
    const usuario = userEvent.setup();
    const conflicto = "La ventana cambió mientras se editaba: ahora es de 45 min antes y 10 min después. Revísala y guarda otra vez.";
    vi.mocked(guardarVentanaDeLlegada).mockResolvedValueOnce({ tipo: "cambio-mientras-se-editaba", version: 8, mensaje: conflicto, errores: {} }).mockResolvedValueOnce({ tipo: "guardado", cambio: true, version: 9 });
    mostrar();

    await usuario.clear(despues());
    await usuario.type(despues(), "20");
    await usuario.click(guardar());
    expect(await screen.findByText(conflicto)).toBeInTheDocument();
    expect(despues()).toHaveValue("20");
    expect(navegar.refresh).toHaveBeenCalled();
    await usuario.click(guardar());

    expect(guardarVentanaDeLlegada).toHaveBeenLastCalledWith({ minutosAntes: "30", minutosDespues: "20" }, 8);
  });

  it("guardar los mismos minutos avisa que no había cambios", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarVentanaDeLlegada).mockResolvedValue({ tipo: "guardado", cambio: false, version: null });
    mostrar();

    await usuario.click(guardar());

    expect(await screen.findByRole("status")).toHaveTextContent("No había cambios: la ventana sigue igual.");
  });

  it("muestra junto al campo el error que devuelve el server", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarVentanaDeLlegada).mockResolvedValue({ tipo: "datos-rechazados", errores: { minutosDespues: "Ingresa un número entero de 0 a 120." } });
    mostrar();

    await usuario.click(guardar());

    expect(await screen.findByText("Ingresa un número entero de 0 a 120.")).toBeInTheDocument();
    expect(despues()).toHaveAttribute("aria-invalid", "true");
  });

  it("enlaza a los cambios de la ventana en el historial, en vez de listarlos aquí", () => {
    mostrar();

    expect(screen.getByRole("link", { name: "Ver cambios" })).toHaveAttribute("href", "/administracion/historial?categoria=VENTANA_DE_LLEGADA");
    expect(screen.queryByText(/anteriores/)).not.toBeInTheDocument();
  });
});
