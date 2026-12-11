import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { ResultadoDeVersion } from "@/compartido/api/guardar-version";
import { ProveedorDeAvisos } from "@/compartido/ui/avisos-flotantes";
import { useFormularioDeVersion } from "./use-formulario-de-version";

const navegar = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navegar }));

const esquema = z.object({ minutos: z.string().regex(/^\d+$/, "Solo números.") });
const guardar = vi.fn<(datos: { minutos: string }, versionLeida: number | null) => Promise<ResultadoDeVersion>>();
const MENSAJES = { guardado: "Guardado.", sinCambios: "Sin cambios." };
const conflicto = "Cambió mientras se editaba: ahora es de 45 minutos.";

function Formulario({ version }: { version: number | null }) {
  const { formulario, enviar, errorGeneral } = useFormularioDeVersion({ esquema, valoresIniciales: { minutos: "30" }, guardar, mensajes: MENSAJES, version });
  return (
    <form onSubmit={enviar}>
      <label htmlFor="minutos">Minutos</label>
      <input id="minutos" {...formulario.register("minutos")} />
      <p>{formulario.formState.errors.minutos?.message}</p>
      {errorGeneral && <p role="alert">{errorGeneral}</p>}
      <button type="submit">Guardar</button>
    </form>
  );
}

const mostrar = (version: number | null = 7) => render(<Formulario version={version} />, { wrapper: ProveedorDeAvisos });
const boton = () => screen.getByRole("button", { name: "Guardar" });

describe("useFormularioDeVersion", () => {
  beforeEach(() => vi.resetAllMocks());

  it("guarda sobre la versión leída, avisa y refresca la pantalla", async () => {
    guardar.mockResolvedValue({ tipo: "guardado", cambio: true, version: 8 });
    mostrar();

    await userEvent.click(boton());

    expect(await screen.findByText("Guardado.")).toBeInTheDocument();
    expect(guardar).toHaveBeenCalledWith({ minutos: "30" }, 7);
    expect(navegar.refresh).toHaveBeenCalled();
  });

  it("sin versión guardada envía la versión vacía", async () => {
    guardar.mockResolvedValue({ tipo: "guardado", cambio: false, version: null });
    mostrar(null);

    await userEvent.click(boton());

    expect(await screen.findByText("Sin cambios.")).toBeInTheDocument();
    expect(guardar).toHaveBeenCalledWith({ minutos: "30" }, null);
  });

  it("un doble clic guarda una sola vez", async () => {
    let responder: (resultado: ResultadoDeVersion) => void = () => undefined;
    guardar.mockReturnValue(new Promise((listo) => (responder = listo)));
    mostrar();

    await userEvent.dblClick(boton());
    await act(async () => responder({ tipo: "guardado", cambio: true, version: 8 }));

    expect(guardar).toHaveBeenCalledTimes(1);
  });

  it("si otra persona guardó, lo marca en su campo, conserva lo escrito y reintenta sobre la versión nueva", async () => {
    guardar
      .mockResolvedValueOnce({ tipo: "cambio-mientras-se-editaba", version: 9, mensaje: conflicto, errores: { minutos: conflicto } })
      .mockResolvedValueOnce({ tipo: "guardado", cambio: true, version: 10 });
    mostrar();
    await userEvent.clear(screen.getByLabelText("Minutos"));
    await userEvent.type(screen.getByLabelText("Minutos"), "60");

    await userEvent.click(boton());
    expect(await screen.findByText(conflicto)).toBeInTheDocument();
    expect(screen.getByLabelText("Minutos")).toHaveValue("60");
    expect(navegar.refresh).toHaveBeenCalled();
    await userEvent.click(boton());

    expect(guardar).toHaveBeenLastCalledWith({ minutos: "60" }, 9);
  });

  it("un conflicto sin campo propio se muestra como mensaje general", async () => {
    guardar.mockResolvedValue({ tipo: "cambio-mientras-se-editaba", version: 9, mensaje: conflicto, errores: {} });
    mostrar();

    await userEvent.click(boton());

    expect(await screen.findByRole("alert")).toHaveTextContent(conflicto);
  });

  it("al refrescar con otra versión, el siguiente guardado parte de ella", async () => {
    guardar.mockResolvedValue({ tipo: "guardado", cambio: true, version: 12 });
    const { rerender } = mostrar(7);

    rerender(<Formulario version={11} />);
    await userEvent.click(boton());

    expect(guardar).toHaveBeenCalledWith({ minutos: "30" }, 11);
  });

  it("un rechazo del server se marca en su campo y sin conexión da un mensaje general", async () => {
    guardar.mockResolvedValueOnce({ tipo: "datos-rechazados", errores: { minutos: "De 1 a 1440." } }).mockResolvedValueOnce({ tipo: "error", mensaje: "Sin conexión." });
    mostrar();

    await userEvent.click(boton());
    expect(await screen.findByText("De 1 a 1440.")).toBeInTheDocument();
    await userEvent.click(boton());

    expect(await screen.findByRole("alert")).toHaveTextContent("Sin conexión.");
    expect(navegar.refresh).not.toHaveBeenCalled();
  });
});
