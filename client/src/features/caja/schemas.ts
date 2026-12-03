import { z } from "zod";
import { filtrarMonto } from "@/compartido/formulario/filtrar-monto";
import { reglaDeMonto } from "@/compartido/formulario/regla-de-monto";

export function leerConteo(texto: string): number | null {
  if (!/^\d{1,5}(?:[.,]\d{1,2})?$/.test(texto) || filtrarMonto(texto) !== texto) return null;
  const [soles, decimales = ""] = texto.split(/[.,]/);
  return Number(soles) * 100 + Number(decimales.padEnd(2, "0"));
}

export const esquemaDeConteo = (esperado: number) => z.object({
  efectivoContado: z.string().trim(),
  observacion: z.string().trim().max(300, "La observación permite hasta 300 caracteres."),
}).superRefine(({ efectivoContado, observacion }, contexto) => {
  const centimos = leerConteo(efectivoContado);
  if (centimos === null) {
    contexto.addIssue({
      code: "custom", path: ["efectivoContado"],
      message: reglaDeMonto(efectivoContado) ?? "Ingresa un monto de 0 a 99 999.99 soles con hasta dos decimales.",
    });
  } else if (centimos !== esperado && observacion.length < 10) {
    contexto.addIssue({
      code: "custom", path: ["observacion"],
      message: "Escribe una observación de 10 a 300 caracteres para explicar la diferencia.",
    });
  }
});

export const esquemaDeReapertura = z.object({
  motivo: z.string().trim().min(1, "Ingresa el motivo de reapertura."),
});
