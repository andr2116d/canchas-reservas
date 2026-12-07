"use client";

import { type ChangeEvent, type KeyboardEvent, useCallback, useRef, useState } from "react";
import { diaEnLima } from "@/compartido/ui/fecha-en-lima";
import { Calendario } from "./calendario";
import type { RangoResaltado } from "./dias-del-calendario";
import { escribirConBarras, esFechaReal, leerFechaEscrita, type RangoPermitido, textoDeLaFecha } from "./fechas-del-calendario";
import { useVentanaDelCalendario } from "./use-ventana-del-calendario";

export interface SelectorDeFechaProps extends RangoPermitido {
  id: string;
  /** Nombre del campo, para el botón y el calendario («Elegir fecha de nacimiento en el calendario»). */
  etiqueta: string;
  /** La fecha como `AAAA-MM-DD`, o lo escrito si aún no es una fecha. */
  valor: string;
  alCambiar: (valor: string) => void;
  /** Hoy, como `AAAA-MM-DD`; por defecto, el día de Lima al abrir el calendario. */
  hoy?: string;
  /** Límites que dependen del día de hoy (como los 18 años), calculados al abrir el calendario. */
  permitidoSegunHoy?: (hoy: string) => RangoPermitido;
  /** Abre eligiendo el año: para fechas lejanas, como la de nacimiento. */
  empezarPorElAnio?: boolean;
  opcional?: boolean;
  rango?: RangoResaltado;
  invalido?: boolean;
  descripcion?: string;
  /** Nombre del dato en un formulario que se envía sin JavaScript de por medio. */
  nombre?: string;
  className?: string;
}

const ENTRADA =
  "w-full rounded-lg border border-linea bg-papel py-2.5 pr-14 pl-3.5 text-base text-tinta tabular-nums outline-none transition-colors placeholder:text-grava/60 " +
  "focus-visible:border-botella focus-visible:ring-3 focus-visible:ring-botella/25 aria-invalid:border-error aria-invalid:focus-visible:ring-error/20";
const BOTON =
  "absolute inset-y-1 right-1 grid w-11 place-items-center rounded-md text-botella transition-colors hover:bg-tiza aria-expanded:bg-botella aria-expanded:text-papel " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-botella";
const VENTANA =
  "fixed inset-auto m-0 w-[21rem] overflow-hidden rounded-2xl border-0 bg-papel p-0 text-tinta shadow-[0_24px_48px_-16px_rgb(0_0_0/0.45)] ring-1 ring-linea " +
  "max-sm:inset-x-0 max-sm:top-auto max-sm:bottom-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)] backdrop:bg-tinta/40 sm:backdrop:bg-transparent " +
  "motion-safe:animate-[entrar-desde-abajo_160ms_ease-out]";

/** Si el navegador tiene la capa superior (`popover`); sin ella, la ventana igual flota fija. */
const conCapaSuperior = () => typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype;

function IconoDeCalendario() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5">
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Lo que se ve en el campo: la fecha como «dd/mm/aaaa», o lo que se va escribiendo. */
function useTextoDelCampo(valor: string, alCambiar: (valor: string) => void) {
  const [texto, setTexto] = useState(() => textoDeLaFecha(valor) || valor);
  const [ultimoValor, setUltimoValor] = useState(valor);
  if (valor !== ultimoValor) {
    setUltimoValor(valor);
    if (valor === "" || (esFechaReal(valor) && leerFechaEscrita(texto) !== valor)) setTexto(textoDeLaFecha(valor));
  }
  const alEscribir = (evento: ChangeEvent<HTMLInputElement>) => {
    const fecha = leerFechaEscrita(evento.target.value);
    const nuevo = fecha ? textoDeLaFecha(fecha) : escribirConBarras(evento.target.value);
    setTexto(nuevo);
    if (fecha || nuevo === "") alCambiar(fecha ?? "");
    else if (nuevo.length === 10) alCambiar(nuevo);
  };
  // Lo incompleto se entrega al salir, para que el formulario diga qué falta.
  const alSalir = () => texto !== textoDeLaFecha(valor) && !leerFechaEscrita(texto) && alCambiar(texto);
  return { texto, alEscribir, alSalir };
}

/**
 * Campo de fecha de La Previa: se escribe como «dd/mm/aaaa» (las barras se ponen solas, y se puede
 * pegar) o se elige en el calendario propio, que se abre con el botón y se maneja con el teclado.
 */
export function SelectorDeFecha({ id, etiqueta, valor, alCambiar, hoy, minimo, maximo, permitidoSegunHoy, empezarPorElAnio = false, opcional = false, rango, invalido, descripcion, nombre, className = "" }: SelectorDeFechaProps) {
  const [abierto, setAbierto] = useState<{ hoy: string; permitido: RangoPermitido } | null>(null);
  const campo = useRef<HTMLDivElement>(null);
  const ventana = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const cerrar = useCallback(() => setAbierto(null), []);
  const posicion = useVentanaDelCalendario(Boolean(abierto), campo, ventana, cerrar);
  const { texto, alEscribir, alSalir } = useTextoDelCampo(valor, alCambiar);
  const cerrarYVolver = () => {
    cerrar();
    boton.current?.focus();
  };
  const elegir = (fecha: string) => {
    alCambiar(fecha);
    cerrarYVolver();
  };
  const abrirOCerrar = () => {
    if (abierto) return cerrar();
    const hoyAlAbrir = hoy ?? diaEnLima(new Date());
    setAbierto({ hoy: hoyAlAbrir, permitido: { minimo, maximo, ...permitidoSegunHoy?.(hoyAlAbrir) } });
  };
  const alPresionarEnLaVentana = (evento: KeyboardEvent) => {
    if (evento.key !== "Escape") return;
    evento.preventDefault();
    evento.stopPropagation();
    cerrarYVolver();
  };

  return (
    <div ref={campo} className={`relative ${className}`}>
      <input id={id} type="text" inputMode="numeric" autoComplete="off" placeholder="dd/mm/aaaa" maxLength={10} value={texto} onChange={alEscribir} onBlur={alSalir} required={!opcional} aria-invalid={invalido || undefined} aria-describedby={descripcion} className={ENTRADA} />
      {nombre && <input type="hidden" name={nombre} value={esFechaReal(valor) ? valor : ""} />}
      <button ref={boton} type="button" aria-label={`Elegir ${etiqueta.toLowerCase()} en el calendario`} title="Abrir el calendario" aria-haspopup="dialog" aria-expanded={Boolean(abierto)} onClick={abrirOCerrar} className={BOTON}>
        <IconoDeCalendario />
      </button>
      {abierto && (
        <div ref={ventana} popover={conCapaSuperior() ? "manual" : undefined} role="dialog" aria-label={`Calendario: ${etiqueta}`} onKeyDown={alPresionarEnLaVentana} style={posicion} className={VENTANA}>
          <Calendario valor={esFechaReal(valor) ? valor : ""} hoy={abierto.hoy} permitido={abierto.permitido} resaltado={rango} empezarPorElAnio={empezarPorElAnio} opcional={opcional} alElegir={elegir} alCerrar={cerrarYVolver} />
        </div>
      )}
    </div>
  );
}
