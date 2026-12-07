"use client";

import { useFormContext, useWatch } from "react-hook-form";
import type { DatosRegistro } from "../esquemas/registro.schema";
import { MonogramaLaPrevia } from "@/compartido/ui/monograma-la-previa";

const NOMBRE_DEL_DOCUMENTO = { DNI: "DNI", CARNE_EXTRANJERIA: "Carné" } as const;

/** Muestra solo los últimos tres caracteres del documento, por si alguien mira la pantalla. */
function ocultarDocumento(numero: string): string {
  const limpio = numero.trim();
  if (limpio.length <= 3) return limpio;
  return "•".repeat(limpio.length - 3) + limpio.slice(-3);
}

/** Tamaños de la ficha: la de la página completa es más grande que la de la ventana. */
const TAMANOS = {
  normal: {
    ficha: "max-w-sm p-4 sm:p-5",
    logo: "h-7",
    marca: "text-lg",
    nombre: "text-4xl sm:text-5xl",
    apellidos: "text-lg",
    pie: "mt-5 text-sm",
    dorsal: "text-6xl sm:text-7xl",
  },
  grande: {
    ficha: "max-w-md p-6 lg:p-7",
    logo: "h-9",
    marca: "text-2xl",
    nombre: "text-5xl lg:text-6xl",
    apellidos: "text-xl",
    pie: "mt-7 text-base",
    dorsal: "text-7xl lg:text-8xl",
  },
};

type TamanoDeLaFicha = keyof typeof TAMANOS;

/** Número de camiseta grande, solo si ya es un dorsal válido. */
function DorsalDeLaFicha({ dorsal, tamano }: { dorsal: string; tamano: TamanoDeLaFicha }) {
  const limpio = dorsal.trim();
  const numero = Number(limpio);
  if (!/^\d{1,2}$/.test(limpio) || numero < 1) return null;
  return (
    <span
      data-testid="ficha-dorsal"
      className={`-mt-1 font-titular ${TAMANOS[tamano].dorsal} leading-none font-black text-botella tabular-nums`}
    >
      {numero}
    </span>
  );
}

/**
 * Ficha de jugador que se llena mientras la persona escribe. Es una vista previa
 * decorativa: los datos reales están en el formulario, por eso se oculta a lectores de pantalla.
 */
export function FichaJugador({ tamano = "normal" }: { tamano?: TamanoDeLaFicha }) {
  const medidas = TAMANOS[tamano];
  const { control, formState } = useFormContext<DatosRegistro>();
  const [nombres, apellidos, tipo, numero, dorsal] = useWatch({
    control,
    name: ["nombres", "apellidos", "tipoDocumento", "numeroDocumento", "dorsal"],
  });

  return (
    <div
      aria-hidden="true"
      className={`relative w-full ${medidas.ficha} -rotate-2 rounded-2xl bg-papel text-tinta shadow-[0_24px_48px_-16px_rgb(0_0_0/0.55)]`}
    >
      <div className="flex items-center justify-between border-b border-dashed border-linea pb-3">
        <div className="flex items-center gap-2">
          <MonogramaLaPrevia className={`${medidas.logo} w-auto`} />
          <span className={`font-titular ${medidas.marca} font-extrabold`}>La Previa</span>
        </div>
        <span className="text-xs font-semibold text-grava">Ficha de jugador</span>
      </div>
      <div className="mt-3 flex items-start justify-between gap-3 sm:mt-4">
        <div className="min-w-0">
          <p data-testid="ficha-nombres" className={`truncate font-titular ${medidas.nombre} leading-none font-black uppercase`}>
            {nombres.trim() || "Tu nombre"}
          </p>
          <p className={`mt-1 truncate ${medidas.apellidos} font-semibold text-grava`}>{apellidos.trim() || "Tus apellidos"}</p>
        </div>
        <DorsalDeLaFicha dorsal={dorsal} tamano={tamano} />
      </div>
      <div className={`${medidas.pie} flex items-end justify-between`}>
        <span className="tabular-nums">
          {NOMBRE_DEL_DOCUMENTO[tipo]} {ocultarDocumento(numero) || "—"}
        </span>
        <span className="text-grava">Trujillo</span>
      </div>
      {formState.isValid && (
        <span className="absolute -top-3 -right-3 rotate-6 rounded-full bg-capitan px-3 py-1.5 text-sm font-bold text-cancha shadow-md motion-safe:animate-[sello_240ms_ease-out]">
          Lista para jugar
        </span>
      )}
    </div>
  );
}
