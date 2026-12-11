import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { guardarDatosDelLocal } from "../servicios/datos-del-local.api";
import type { VersionDelLocal } from "../servicios/datos-del-local";
import { FormularioDeDatosDelLocal } from "./formulario-de-datos-del-local";

const navegar = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navegar }));
vi.mock("../servicios/datos-del-local.api", () => ({ guardarDatosDelLocal: vi.fn() }));

const VIGENTE: VersionDelLocal = {
  razonSocial: "Inversiones La Previa S.A.C.",
  ruc: "20131312955",
  direccion: "Av. América Sur 1234",
  distrito: "VICTOR_LARCO_HERRERA",
  celular: "987654321",
  fijo: null,
  correo: "contacto@laprevia.pe",
  horarioDeOficina: { dias: ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES"], abre: "08:00", cierra: "16:00" },
  version: 3,
  guardadaEn: "2026-11-29T15:10:00.000Z",
  guardadaPor: "Valeria León",
};

function mostrar(vigente: VersionDelLocal | null = VIGENTE) {
  render(<FormularioDeDatosDelLocal vigente={vigente} />, { wrapper: ProveedorDeAvisos });
}

const campo = (etiqueta: string) => screen.getByLabelText(new RegExp(`^${etiqueta}`));
const previa = () => screen.getByRole("region", { name: "Así se verá en la web" });
const guardar = () => screen.getByRole("button", { name: "Guardar datos del local" });

describe("FormularioDeDatosDelLocal", () => {
  beforeEach(() => vi.resetAllMocks());

  it("muestra los datos vigentes, quién los guardó y el enlace a sus cambios", () => {
    mostrar();

    expect(campo("Razón social")).toHaveValue("Inversiones La Previa S.A.C.");
    expect(campo("RUC")).toHaveValue("20131312955");
    expect(campo("Distrito")).toHaveValue("VICTOR_LARCO_HERRERA");
    expect(screen.getByText(/Vigente desde/)).toHaveTextContent("por Valeria León");
    expect(screen.getByRole("link", { name: "Ver cambios" })).toHaveAttribute("href", "/administracion/historial?categoria=DATOS_DEL_LOCAL");
  });

  it("sin datos guardados avisa que la web aún no los muestra", () => {
    mostrar(null);

    expect(campo("RUC")).toHaveValue("");
    expect(screen.getByText("Sin guardar: la web muestra «se configura en administración» en su lugar.")).toBeInTheDocument();
  });

  it("el RUC solo deja escribir números y no más de 11", async () => {
    const usuario = userEvent.setup();
    mostrar(null);

    await usuario.type(campo("RUC"), "20a13-13129 55999");

    expect(campo("RUC")).toHaveValue("20131312955");
  });

  it("la razón social descarta al escribir los caracteres que no le corresponden", async () => {
    const usuario = userEvent.setup();
    mostrar(null);

    await usuario.type(campo("Razón social"), "La <Previa>; S.A.C.");

    expect(campo("Razón social")).toHaveValue("La Previa S.A.C.");
  });

  it("el teléfono fijo se agrega solo si se pide y se puede quitar", async () => {
    const usuario = userEvent.setup();
    mostrar();
    expect(screen.queryByLabelText(/^Teléfono fijo/)).not.toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Agregar teléfono fijo" }));
    expect(screen.getByText("Basta con uno: celular o fijo.")).toBeInTheDocument();
    await usuario.type(campo("Teléfono fijo"), "044123456");
    expect(within(previa()).getByText("(044) 123456")).toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Quitar teléfono fijo" }));
    expect(screen.queryByLabelText(/^Teléfono fijo/)).not.toBeInTheDocument();
    expect(within(previa()).queryByText("(044) 123456")).not.toBeInTheDocument();
  });

  it("la vista previa arma la dirección completa y los teléfonos legibles", () => {
    mostrar();

    expect(previa()).toHaveTextContent("Inversiones La Previa S.A.C. · RUC 20131312955");
    expect(previa()).toHaveTextContent("Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad");
    expect(previa()).toHaveTextContent("987 654 321");
  });

  it("no guarda un RUC con el dígito verificador equivocado y dice por qué", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.clear(campo("RUC"));
    await usuario.type(campo("RUC"), "20131312954");
    await usuario.click(guardar());

    expect(await screen.findByText("El RUC no es válido: revisa sus dígitos.")).toBeInTheDocument();
    expect(guardarDatosDelLocal).not.toHaveBeenCalled();
  });

  it("sin datos guardados propone de lunes a viernes, de 08:00 a 16:00, como horario de oficina", () => {
    mostrar(null);

    expect(screen.getByRole("button", { name: "Atiende el lunes" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Atiende el sábado" })).toHaveAttribute("aria-pressed", "false");
    expect(previa()).toHaveTextContent("Lunes a viernes, de 08:00 a 16:00");
  });

  it("el horario de oficina se elige con los días y el marcador, y se ve en la vista previa", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(screen.getByRole("button", { name: "Atiende el sábado" }));

    expect(previa()).toHaveTextContent("Lunes a sábado, de 08:00 a 16:00");
  });

  it("no guarda un horario de oficina sin días", async () => {
    const usuario = userEvent.setup();
    mostrar();

    for (const dia of ["lunes", "martes", "miércoles", "jueves", "viernes"]) await usuario.click(screen.getByRole("button", { name: `Atiende el ${dia}` }));
    await usuario.click(guardar());

    expect(await screen.findByText("Elige al menos un día de atención.")).toBeInTheDocument();
    expect(guardarDatosDelLocal).not.toHaveBeenCalled();
  });

  it("pide al menos un teléfono", async () => {
    const usuario = userEvent.setup();
    mostrar();

    await usuario.clear(campo("Celular"));
    await usuario.click(guardar());

    expect(await screen.findByText("Ingresa al menos un teléfono: celular o fijo.")).toBeInTheDocument();
  });

  it("guarda, confirma con un aviso flotante y refresca", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarDatosDelLocal).mockResolvedValue({ tipo: "guardado", cambio: true, version: null });
    mostrar();

    await usuario.click(guardar());

    expect(guardarDatosDelLocal).toHaveBeenCalledWith(expect.objectContaining({ ruc: "20131312955", fijo: "" }), 3);
    expect(await screen.findByRole("status")).toHaveTextContent("Datos del local guardados.");
    expect(navegar.refresh).toHaveBeenCalled();
  });

  it("si otra persona cambió los datos, lo dice para todo el formulario, conserva lo escrito y reintenta sobre la versión nueva", async () => {
    const conflicto = "Los datos del local cambiaron mientras se editaban: otra persona guardó otros. Revísalos y guarda otra vez.";
    vi.mocked(guardarDatosDelLocal)
      .mockResolvedValueOnce({ tipo: "cambio-mientras-se-editaba", version: 4, mensaje: conflicto, errores: {} })
      .mockResolvedValueOnce({ tipo: "guardado", cambio: true, version: 5 });
    const usuario = userEvent.setup();
    mostrar();

    await usuario.click(guardar());
    expect(await screen.findByText(conflicto)).toBeInTheDocument();
    await usuario.click(guardar());

    expect(vi.mocked(guardarDatosDelLocal).mock.lastCall?.[1]).toBe(4);
  });

  it("muestra junto a su campo lo que rechaza el server", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarDatosDelLocal).mockResolvedValue({ tipo: "datos-rechazados", errores: { distrito: "Elige un distrito de la provincia de Trujillo." } });
    mostrar();

    await usuario.click(guardar());

    expect(await screen.findByText("Elige un distrito de la provincia de Trujillo.")).toBeInTheDocument();
    expect(campo("Distrito")).toHaveAttribute("aria-invalid", "true");
  });

  it("si no hay conexión lo dice y no pierde lo escrito", async () => {
    const usuario = userEvent.setup();
    vi.mocked(guardarDatosDelLocal).mockResolvedValue({ tipo: "error", mensaje: "No hay conexión. Revisa tu internet y vuelve a intentarlo." });
    mostrar();

    await usuario.click(guardar());

    expect(await screen.findByText("No hay conexión. Revisa tu internet y vuelve a intentarlo.")).toBeInTheDocument();
    expect(campo("RUC")).toHaveValue("20131312955");
  });
});
