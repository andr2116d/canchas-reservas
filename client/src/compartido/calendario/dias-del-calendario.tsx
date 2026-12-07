"use client";

import { useEffect, useRef } from "react";
import { CabeceraDelCalendario } from "./cabecera-del-calendario";
import { dentroDelRango, type RangoPermitido, semanasDelMes, sumarMeses } from "./fechas-del-calendario";
import { diasDeLaSemana, nombreDelDia, nombreDelMes } from "./nombres-del-calendario";
import type { EstadoDelCalendario } from "./use-calendario";

/** Días resaltados entre dos fechas, como un rango de filtros. */
export interface RangoResaltado {
  desde?: string;
  hasta?: string;
}

interface DiasDelCalendarioProps {
  calendario: EstadoDelCalendario;
  valor: string;
  hoy: string;
  permitido: RangoPermitido;
  resaltado?: RangoResaltado;
  alElegir: (fecha: string) => void;
}

const enResaltado = (fecha: string, { desde, hasta }: RangoResaltado = {}) => Boolean(desde && hasta && fecha >= desde && fecha <= hasta);

function claseDelDia({ delMes, elegido, esHoy, permitido, resaltado }: Record<string, boolean>) {
  const base = "mx-auto grid size-11 place-items-center rounded-full text-sm font-semibold tabular-nums transition-colors group-focus-visible:ring-3 group-focus-visible:ring-botella/50";
  if (!permitido) return `${base} cursor-not-allowed text-grava/35 line-through`;
  if (elegido) return `${base} cursor-pointer bg-botella text-papel`;
  const tono = delMes ? "text-tinta" : "text-grava/55";
  const marcaDeHoy = esHoy ? "font-black ring-2 ring-inset ring-botella/45" : "";
  return `${base} ${tono} ${marcaDeHoy} ${resaltado ? "bg-capitan/35" : ""} cursor-pointer hover:bg-tiza`;
}

interface CeldaDelDiaProps {
  fecha: string;
  mesALaVista: string;
  enfocada: boolean;
  elegida: boolean;
  esHoy: boolean;
  sePuede: boolean;
  resaltada: boolean;
  registrar: (fecha: string, celda: HTMLTableCellElement | null) => void;
  alElegir: (fecha: string) => void;
}

/** Un día de la cuadrícula: solo el enfocado entra con el tabulador, y el número va en un círculo. */
function CeldaDelDia({ fecha, mesALaVista, enfocada, elegida, esHoy, sePuede, resaltada, registrar, alElegir }: CeldaDelDiaProps) {
  return (
    <td
      ref={(celda) => registrar(fecha, celda)}
      role="gridcell"
      tabIndex={enfocada ? 0 : -1}
      aria-label={esHoy ? `${nombreDelDia(fecha)}, hoy` : nombreDelDia(fecha)}
      aria-selected={elegida}
      aria-disabled={!sePuede || undefined}
      aria-current={esHoy ? "date" : undefined}
      data-en-rango={resaltada || undefined}
      onClick={() => sePuede && alElegir(fecha)}
      className="group p-0.5 text-center outline-none"
    >
      <span className={claseDelDia({ delMes: fecha.slice(5, 7) === mesALaVista, elegido: elegida, esHoy, permitido: sePuede, resaltado: resaltada })}>{Number(fecha.slice(8))}</span>
    </td>
  );
}

/** Los días de un mes en una cuadrícula (patrón de WAI-ARIA): flechas, páginas e Intro para elegir. */
export function DiasDelCalendario({ calendario, valor, hoy, permitido, resaltado, alElegir }: DiasDelCalendarioProps) {
  const { anio, mes, enfocada, primerDia } = calendario;
  const celdas = useRef(new Map<string, HTMLTableCellElement>());
  const titulo = `${nombreDelMes(mes)} de ${anio}`;
  const primeroDelMes = `${anio}-${String(mes).padStart(2, "0")}-01`;
  const registrar = (fecha: string, celda: HTMLTableCellElement | null) => {
    if (celda) celdas.current.set(fecha, celda);
    else celdas.current.delete(fecha);
  };

  useEffect(() => celdas.current.get(enfocada)?.focus(), [enfocada]);

  return (
    <>
      <CabeceraDelCalendario
        titulo={titulo}
        accionDelTitulo={{ nombre: "Elegir el mes y el año", alTocar: calendario.verAnios }}
        anterior={{ nombre: "Mes anterior", alTocar: () => calendario.cambiarDeMes(-1), deshabilitado: Boolean(permitido.minimo && primeroDelMes <= permitido.minimo) }}
        siguiente={{ nombre: "Mes siguiente", alTocar: () => calendario.cambiarDeMes(1), deshabilitado: Boolean(permitido.maximo && sumarMeses(primeroDelMes, 1) > permitido.maximo) }}
      />
      <table role="grid" aria-label={titulo} onKeyDown={calendario.alPresionarEnLosDias} className="mx-2 my-2 w-[calc(100%-1rem)] table-fixed border-collapse">
        <thead>
          <tr>
            {diasDeLaSemana(primerDia).map(({ corto, largo }) => (
              <th key={largo} scope="col" abbr={largo} className="pb-1 text-xs font-semibold text-grava">
                {corto}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {semanasDelMes(anio, mes, primerDia).map((semana) => (
            <tr key={semana[0]}>
              {semana.map((fecha) => (
                <CeldaDelDia key={fecha} fecha={fecha} mesALaVista={primeroDelMes.slice(5, 7)} enfocada={fecha === enfocada} elegida={fecha === valor} esHoy={fecha === hoy} sePuede={dentroDelRango(fecha, permitido)} resaltada={enResaltado(fecha, resaltado)} registrar={registrar} alElegir={alElegir} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
