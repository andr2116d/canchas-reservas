import { describe, expect, it, vi } from "vitest";
import { cobrarPlan, type ResultadoDeLaParte } from "./cobrar-plan";

const aprobada: ResultadoDeLaParte = { tipo: "aprobada", confirmada: false };
const PARTES = [
  { medio: "YAPE" as const, monto: "20.00" },
  { medio: "TARJETA" as const, monto: "20.00" },
  { medio: "BILLETERA" as const, monto: "20.00" },
];

describe("cobrarPlan", () => {
  it("cobra cada parte en orden y avisa el avance de cada una", async () => {
    const avances: string[] = [];
    const cobrarParte = vi.fn<(medio: string) => Promise<ResultadoDeLaParte>>().mockResolvedValueOnce(aprobada).mockResolvedValueOnce(aprobada).mockResolvedValueOnce({ tipo: "esperaQr" });

    const final = await cobrarPlan(PARTES, { cobrarParte: (parte) => cobrarParte(parte.medio), alAvanzar: (medio, estado) => avances.push(`${medio} ${estado}`) });

    expect(cobrarParte.mock.calls.map(([medio]) => medio)).toEqual(["YAPE", "TARJETA", "BILLETERA"]);
    expect(avances).toEqual(["YAPE PAGANDO", "YAPE PAGADA", "TARJETA PAGANDO", "TARJETA PAGADA", "BILLETERA PAGANDO", "BILLETERA ESPERANDO_QR"]);
    expect(final).toEqual({ tipo: "esperaQr" });
  });

  it("se detiene en la parte que falla y no cobra las siguientes", async () => {
    const cobrarParte = vi.fn<() => Promise<ResultadoDeLaParte>>().mockResolvedValueOnce(aprobada).mockResolvedValueOnce({ tipo: "rechazada", mensaje: "Fondos insuficientes." });
    const avances: string[] = [];

    const final = await cobrarPlan(PARTES, { cobrarParte, alAvanzar: (medio, estado) => avances.push(`${medio} ${estado}`) });

    expect(cobrarParte).toHaveBeenCalledTimes(2);
    expect(avances.at(-1)).toBe("TARJETA RECHAZADA");
    expect(final).toEqual({ tipo: "rechazada", medio: "TARJETA", mensaje: "Fondos insuficientes." });
  });

  it("si una parte confirma la reserva, termina", async () => {
    const cobrarParte = vi.fn<() => Promise<ResultadoDeLaParte>>().mockResolvedValue({ tipo: "aprobada", confirmada: true });

    const final = await cobrarPlan(PARTES.slice(0, 1), { cobrarParte, alAvanzar: () => undefined });

    expect(final).toEqual({ tipo: "completo", confirmada: true });
  });

  it("los errores de los datos llegan con su medio", async () => {
    const cobrarParte = vi.fn<() => Promise<ResultadoDeLaParte>>().mockResolvedValue({ tipo: "invalida", mensaje: "Revisa el monto.", errores: { monto: "Revisa el monto." } });

    const final = await cobrarPlan(PARTES, { cobrarParte, alAvanzar: () => undefined });

    expect(final).toEqual({ tipo: "invalida", medio: "YAPE", mensaje: "Revisa el monto.", errores: { monto: "Revisa el monto." } });
  });
});
