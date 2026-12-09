"use client";

import { type KeyboardEvent, useState } from "react";
import { acercarAlRango, moverPorTecla, primerDiaDeLaSemana, type RangoPermitido, sumarMeses } from "./fechas-del-calendario";

export type VistaDelCalendario = "dias" | "meses" | "anios";

interface OpcionesDelCalendario {
  valor: string;
  hoy: string;
  permitido: RangoPermitido;
  empezarPorElAnio: boolean;
  alElegir: (fecha: string) => void;
}

const anioDe = (fecha: string) => Number(fecha.slice(0, 4));
const mesDe = (fecha: string) => Number(fecha.slice(5, 7));

/**
 * Lo que muestra el calendario: el día enfocado (que define el mes y el año a la vista) y si se
 * eligen días, meses o años. El foco nunca sale de lo permitido.
 */
export function useCalendario({ valor, hoy, permitido, empezarPorElAnio, alElegir }: OpcionesDelCalendario) {
  const [primerDia] = useState(primerDiaDeLaSemana);
  const [enfocada, setEnfocada] = useState(() => acercarAlRango(valor || hoy, permitido));
  const [vista, setVista] = useState<VistaDelCalendario>(empezarPorElAnio && !valor ? "anios" : "dias");
  const enfocar = (fecha: string) => setEnfocada(acercarAlRango(fecha, permitido));

  const alPresionarEnLosDias = (evento: KeyboardEvent) => {
    if (evento.key === "Enter" || evento.key === " ") {
      evento.preventDefault();
      return alElegir(enfocada);
    }
    const destino = moverPorTecla(enfocada, evento.key, evento.shiftKey, primerDia);
    if (!destino) return;
    evento.preventDefault();
    enfocar(destino);
  };

  return {
    primerDia,
    enfocada,
    vista,
    anio: anioDe(enfocada),
    mes: mesDe(enfocada),
    enfocar,
    cambiarDeMes: (meses: number) => enfocar(sumarMeses(enfocada, meses)),
    elegirAnio: (anio: number) => {
      enfocar(sumarMeses(enfocada, (anio - anioDe(enfocada)) * 12));
      setVista("meses");
    },
    elegirMes: (mes: number) => {
      enfocar(sumarMeses(enfocada, mes - mesDe(enfocada)));
      setVista("dias");
    },
    verAnios: () => setVista("anios"),
    alPresionarEnLosDias,
  };
}

export type EstadoDelCalendario = ReturnType<typeof useCalendario>;
