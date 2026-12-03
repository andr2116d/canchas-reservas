"use client";

import Form from "next/form";
import { useState } from "react";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import type { Indicador } from "../utilidades/indicadores";

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const ANIOS_RECIENTES = 10;
const ESTILO_SELECTOR = "min-h-11 rounded-xl border border-[#D5E0D8] bg-white px-3 text-base font-semibold text-[#0F3B28] focus-visible:outline-2 focus-visible:outline-botella";

export function SelectorDeMes({ mes, hoy, indicador }: { mes: string; hoy: string; indicador?: Indicador }) {
  const [anioActual, mesActual] = hoy.split("-").map(Number);
  const [seleccion, seleccionar] = useState(mes);
  const [anio, numeroDeMes] = seleccion.split("-").map(Number);
  const limiteDeMeses = anio === anioActual ? mesActual : MESES.length;
  const anios = Array.from({ length: ANIOS_RECIENTES }, (_, indice) => anioActual - indice);
  const anioConsultado = Number(mes.slice(0, 4));
  if (anioConsultado < anios[anios.length - 1]) anios.push(anioConsultado);

  function cambiarAnio(nuevoAnio: number) {
    const nuevoMes = nuevoAnio === anioActual ? Math.min(numeroDeMes, mesActual) : numeroDeMes;
    seleccionar(`${nuevoAnio}-${String(nuevoMes).padStart(2, "0")}`);
  }

  return (
    <Form action="/administracion" className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="periodo" value="mes" />
      {indicador && <input type="hidden" name="indicador" value={indicador} />}
      <label className="grid gap-1 text-sm font-semibold text-[#4A5F55]">
        Mes
        <select name="mes" value={seleccion} onChange={(evento) => seleccionar(evento.currentTarget.value)} className={ESTILO_SELECTOR}>
          {MESES.slice(0, limiteDeMeses).map((nombre, indice) => (
            <option key={nombre} value={`${anio}-${String(indice + 1).padStart(2, "0")}`}>{nombre}</option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold text-[#4A5F55]">
        Año
        <select value={anio} onChange={(evento) => cambiarAnio(Number(evento.currentTarget.value))} className={ESTILO_SELECTOR}>
          {anios.map((opcion) => <option key={opcion} value={opcion}>{opcion}</option>)}
        </select>
      </label>
      <button type="submit" className={BOTON_SECUNDARIO}>Aplicar</button>
    </Form>
  );
}
