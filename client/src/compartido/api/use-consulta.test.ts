import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RespuestaDeLaApi } from "./enviar-json";
import { useConsulta } from "./use-consulta";

const aceptado = (cuerpo: string): RespuestaDeLaApi<string> => ({ tipo: "aceptado", cuerpo });

describe("useConsulta", () => {
  it("da la respuesta de la consulta", async () => {
    const consultar = vi.fn().mockResolvedValue(aceptado("primera"));
    const { result } = renderHook(() => useConsulta(consultar));

    await waitFor(() => expect(result.current.respuesta).toEqual(aceptado("primera")));
  });

  it("al cambiar la consulta cancela la anterior y no muestra su respuesta", async () => {
    const senales: AbortSignal[] = [];
    const lenta = vi.fn((senal: AbortSignal) => {
      senales.push(senal);
      return new Promise<RespuestaDeLaApi<string>>(() => undefined);
    });
    const rapida = vi.fn().mockResolvedValue(aceptado("nueva"));
    const { result, rerender } = renderHook(({ consultar }) => useConsulta(consultar), { initialProps: { consultar: lenta } });

    rerender({ consultar: rapida });

    expect(senales[0].aborted).toBe(true);
    await waitFor(() => expect(result.current.respuesta).toEqual(aceptado("nueva")));
  });

  it("al recargar conserva la respuesta anterior solo si se pide", async () => {
    const respuestas = [aceptado("antes"), aceptado("despues")];
    const consultar = vi.fn(() => new Promise<RespuestaDeLaApi<string>>((listo) => setTimeout(() => listo(respuestas.shift()!), 10)));
    const conservando = renderHook(() => useConsulta(consultar, true));
    await waitFor(() => expect(conservando.result.current.respuesta).toEqual(aceptado("antes")));

    act(() => conservando.result.current.recargar());

    expect(conservando.result.current.respuesta).toEqual(aceptado("antes"));
    await waitFor(() => expect(conservando.result.current.respuesta).toEqual(aceptado("despues")));
  });
});
