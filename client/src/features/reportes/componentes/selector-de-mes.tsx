"use client";

import Form from "next/form";
import { useState } from "react";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import type { Indicador } from "../utilidades/indicadores";

const FECHA_MINIMA = "1000-01-01";

export function SelectorDeMes({ mes, hoy, indicador }: { mes: string; hoy: string; indicador?: Indicador }) {
  const inicial = mes === hoy.slice(0, 7) ? hoy : `${mes}-01`;
  const [fecha, setFecha] = useState(inicial);
  const futura = fecha > hoy;
  const fechaValida = /^\d{4}-\d{2}-\d{2}$/.test(fecha) && fecha >= FECHA_MINIMA && !futura;

  return (
    <Form action="/administracion" className="flex flex-col gap-2">
      <input type="hidden" name="periodo" value="mes" />
      {indicador && <input type="hidden" name="indicador" value={indicador} />}
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm font-semibold text-tinta">
          Fecha del mes
          <input
            type="date"
            name="fecha"
            min={FECHA_MINIMA}
            max={hoy}
            required
            defaultValue={inicial}
            aria-invalid={futura}
            aria-describedby={futura ? "error-del-mes" : "ayuda-del-mes"}
            onInput={(evento) => setFecha(evento.currentTarget.value)}
            className="min-h-11 rounded-xl border border-linea bg-papel px-3 text-base font-semibold text-tinta focus-visible:outline-2 focus-visible:outline-botella"
          />
        </label>
        <button type="submit" className={BOTON_SECUNDARIO} disabled={!fechaValida}>Aplicar mes</button>
      </div>
      <p id="ayuda-del-mes" className="text-sm text-grava">Elige un día para consultar su mes completo.</p>
      {futura && <p id="error-del-mes" role="alert" className="text-sm text-error">Elige hoy o una fecha anterior.</p>}
    </Form>
  );
}
