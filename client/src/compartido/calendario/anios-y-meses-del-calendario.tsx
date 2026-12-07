"use client";

import { useEffect, useRef, useState } from "react";
import { CabeceraDelCalendario } from "./cabecera-del-calendario";
import type { RangoPermitido } from "./fechas-del-calendario";
import { nombreDelMes } from "./nombres-del-calendario";
import type { EstadoDelCalendario } from "./use-calendario";

const ANIOS_POR_PAGINA = 12;
const OPCION =
  "rounded-xl py-3 font-semibold text-tinta transition-colors hover:bg-tiza focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-botella " +
  "aria-pressed:bg-botella aria-pressed:text-papel disabled:cursor-not-allowed disabled:text-grava/35 disabled:line-through disabled:hover:bg-transparent";

interface VistaProps {
  calendario: EstadoDelCalendario;
  permitido: RangoPermitido;
}

/** Enfoca la opción marcada cada vez que cambia `clave`, para seguir con el teclado. */
function useEnfocarLaMarcada(clave: number) {
  const marcada = useRef<HTMLButtonElement>(null);
  useEffect(() => marcada.current?.focus(), [clave]);
  return marcada;
}

/** La página que muestra `anio`; si llega al último año permitido, termina en él para no mostrar años tachados. */
function primeraPagina(anio: number, maximo: number): number {
  const alineada = anio - (anio % ANIOS_POR_PAGINA);
  return alineada + ANIOS_POR_PAGINA - 1 > maximo && anio <= maximo ? maximo - ANIOS_POR_PAGINA + 1 : alineada;
}

/** Doce años por página; el del día enfocado queda marcado. Los que no se permiten no se tocan. */
export function AniosDelCalendario({ calendario, permitido }: VistaProps) {
  const minimo = permitido.minimo ? Number(permitido.minimo.slice(0, 4)) : -Infinity;
  const maximo = permitido.maximo ? Number(permitido.maximo.slice(0, 4)) : Infinity;
  const [inicio, setInicio] = useState(() => primeraPagina(calendario.anio, maximo));
  const marcada = useEnfocarLaMarcada(inicio);
  const fuera = (anio: number) => anio < minimo || anio > maximo;
  const anios = Array.from({ length: ANIOS_POR_PAGINA }, (_, indice) => inicio + indice);

  return (
    <>
      <CabeceraDelCalendario
        titulo={`${inicio} – ${inicio + ANIOS_POR_PAGINA - 1}`}
        anterior={{ nombre: "Años anteriores", alTocar: () => setInicio(inicio - ANIOS_POR_PAGINA), deshabilitado: inicio - 1 < minimo }}
        siguiente={{ nombre: "Años siguientes", alTocar: () => setInicio(inicio + ANIOS_POR_PAGINA), deshabilitado: inicio + ANIOS_POR_PAGINA > maximo }}
      />
      <div className="grid grid-cols-4 gap-1.5 p-3">
        {anios.map((anio) => (
          <button
            key={anio}
            ref={anio === calendario.anio ? marcada : undefined}
            type="button"
            disabled={fuera(anio)}
            aria-pressed={anio === calendario.anio}
            onClick={() => calendario.elegirAnio(anio)}
            className={`${OPCION} font-titular text-xl tabular-nums`}
          >
            {anio}
          </button>
        ))}
      </div>
    </>
  );
}

/** Los doce meses del año elegido; tocar uno vuelve a los días. */
export function MesesDelCalendario({ calendario, permitido }: VistaProps) {
  const marcada = useEnfocarLaMarcada(calendario.anio);
  const mesCon = (anio: number, mes: number) => `${anio}-${String(mes).padStart(2, "0")}`;
  const fuera = (mes: number) => {
    const elegido = mesCon(calendario.anio, mes);
    return Boolean((permitido.minimo && elegido < permitido.minimo.slice(0, 7)) || (permitido.maximo && elegido > permitido.maximo.slice(0, 7)));
  };

  return (
    <>
      <CabeceraDelCalendario
        titulo={String(calendario.anio)}
        accionDelTitulo={{ nombre: "Elegir otro año", alTocar: calendario.verAnios }}
        anterior={{ nombre: "Año anterior", alTocar: () => calendario.cambiarDeMes(-12), deshabilitado: Boolean(permitido.minimo && calendario.anio <= Number(permitido.minimo.slice(0, 4))) }}
        siguiente={{ nombre: "Año siguiente", alTocar: () => calendario.cambiarDeMes(12), deshabilitado: Boolean(permitido.maximo && calendario.anio >= Number(permitido.maximo.slice(0, 4))) }}
      />
      <div className="grid grid-cols-3 gap-1.5 p-3">
        {Array.from({ length: 12 }, (_, indice) => indice + 1).map((mes) => (
          <button
            key={mes}
            ref={mes === calendario.mes ? marcada : undefined}
            type="button"
            disabled={fuera(mes)}
            aria-pressed={mes === calendario.mes}
            onClick={() => calendario.elegirMes(mes)}
            className={`${OPCION} text-sm`}
          >
            {nombreDelMes(mes)}
          </button>
        ))}
      </div>
    </>
  );
}
