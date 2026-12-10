import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { guardarTope } from "../servicios/tope-de-turnos.api";
import type { TopeConsultado } from "../servicios/tope-de-turnos";
import { AjusteDelTope } from "./ajuste-del-tope";

const navegar = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navegar }));
vi.mock("../servicios/tope-de-turnos.api", () => ({ guardarTope: vi.fn() }));

const POR_DEFECTO: TopeConsultado = { turnos: 4, version: null, guardadaEn: null, guardadaPor: null };
const GUARDADO: TopeConsultado = { turnos: 3, version: 7, guardadaEn: "2026-12-10T15:10:00.000Z", guardadaPor: "Valeria León" };
const TIPOS = [{ tipo: "FUTBOL_5", horas: 1 }, { tipo: "FUTBOL_7", horas: 2 }] as const;

function mostrar(consultado: TopeConsultado = GUARDADO, tipos = [...TIPOS]) {
  return render(<AjusteDelTope consultado={consultado} tipos={tipos} />, { wrapper: ProveedorDeAvisos });
}

const campo = () => screen.getByRole("textbox", { name: /^Turnos seguidos/ });
const guardar = () => screen.getByRole("button", { name: "Guardar turnos" });
const loQueSignifica = () => within(screen.getByRole("region", { name: "Turnos seguidos por reserva" })).getByRole("status");
const conflicto = "El tope cambió mientras se editaba: ahora es de 2 turnos. Revísalo y guarda otra vez.";

describe("AjusteDelTope", () => {
  beforeEach(() => vi.resetAllMocks());

  it("dice qué decide, muestra el tope vigente con quién lo guardó y cuántas horas son en cada tipo", () => {
    mostrar();

    expect(screen.getByRole("region", { name: "Turnos seguidos por reserva" })).toHaveTextContent("Recepción no tiene este límite");
    expect(campo()).toHaveValue("3");
    expect(campo()).toHaveAccessibleDescription("De 1 a 24.");
    expect(screen.getByText(/Vigente desde/)).toHaveTextContent("por Valeria León");
    expect(loQueSignifica()).toHaveTextContent("Hasta 3 turnos seguidos: 3 h en fútbol 5 · 6 h en fútbol 7.");
  });

  it("sin tope guardado dice que rige el de por defecto", () => {
    mostrar(POR_DEFECTO);

    expect(campo()).toHaveValue("4");
    expect(screen.getByText("Rige el tope por defecto: 4 turnos.")).toBeInTheDocument();
  });

  it("las horas cambian mientras se escribe y desaparecen si el valor no sirve", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "1");
    expect(loQueSignifica()).toHaveTextContent("Hasta 1 turno seguido: 1 h en fútbol 5 · 2 h en fútbol 7.");
    await usuario.clear(campo());
    await usuario.type(campo(), "0");
    expect(loQueSignifica()).toBeEmptyDOMElement();
  });

  it("sin tarifas no inventa horas", () => {
    mostrar(GUARDADO, []);

    expect(loQueSignifica()).toHaveTextContent("Hasta 3 turnos seguidos.");
  });

  it("no envía un tope fuera de rango y dice por qué", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "25");
    await usuario.click(guardar());

    expect(await screen.findByText("Usa un número entero de turnos, de 1 a 24.")).toBeInTheDocument();
    expect(guardarTope).not.toHaveBeenCalled();
  });

  it("guarda sobre la versión que se editó, confirma con un aviso y refresca, una sola vez aunque se pulse dos veces", async () => {
    const usuario = userEvent.setup();
    let responder: (resultado: Awaited<ReturnType<typeof guardarTope>>) => void = () => undefined;
    vi.mocked(guardarTope).mockReturnValue(new Promise((listo) => (responder = listo)));
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "6");
    await usuario.dblClick(guardar());
    responder({ tipo: "guardado", cambio: true, version: 8 });

    expect(await screen.findByText("Turnos guardados. Rigen para las reservas nuevas; las ya hechas no cambian.")).toBeInTheDocument();
    expect(guardarTope).toHaveBeenCalledTimes(1);
    expect(guardarTope).toHaveBeenCalledWith({ turnos: "6", versionLeida: 7 });
    expect(navegar.refresh).toHaveBeenCalled();
  });

  it("si otra persona lo cambió, lo dice junto al campo y el siguiente intento se guarda sobre la versión nueva", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarTope)
      .mockResolvedValueOnce({ tipo: "cambio-mientras-se-editaba", turnos: 2, version: 9, errores: { turnos: conflicto } })
      .mockResolvedValueOnce({ tipo: "guardado", cambio: true, version: 10 });
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "6");
    await usuario.click(guardar());
    expect(await screen.findByText(conflicto)).toBeInTheDocument();
    expect(campo()).toHaveValue("6");
    expect(navegar.refresh).toHaveBeenCalled();

    await usuario.click(guardar());

    expect(guardarTope).toHaveBeenLastCalledWith({ turnos: "6", versionLeida: 9 });
  });

  it("sin conexión muestra un mensaje general y no pierde lo escrito", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarTope).mockResolvedValue({ tipo: "error", mensaje: "No pudimos conectar con La Previa." });
    mostrar();

    await usuario.clear(campo());
    await usuario.type(campo(), "6");
    await usuario.click(guardar());

    expect(await screen.findByText("No pudimos conectar con La Previa.")).toBeInTheDocument();
    expect(campo()).toHaveValue("6");
  });
});
