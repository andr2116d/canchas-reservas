"use client";

import { useState, type FormEvent } from "react";
import { aCentimosExactos, enTextoDeSoles, haciaAbajo } from "@/compartido/dinero/redondeo";
import { BOTON_PRINCIPAL, TARJETA } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { registrarDevolucion, type DecisionDelCargo, type EntregaDeMaterial } from "../servicios/material-de-reserva.api";
import type { GestionarMaterial } from "./material-de-reserva";

export const CAMPO_MATERIAL = "rounded-lg border border-linea bg-papel px-3 py-2 text-tinta focus-visible:outline-botella";

type ConteoDeLaLinea = EntregaDeMaterial & { valor: string; faltantes: number; centimos: number };

function ConteoPorMaterial({ linea, alCambiar }: { linea: ConteoDeLaLinea; alCambiar: (valor: string) => void }) {
  const { adicionalId, nombre, cantidadEntregada, precioUnitario, valor, faltantes, centimos } = linea;
  return (
    <fieldset className="grid gap-2 rounded-xl border border-linea p-3">
      <legend className="px-1 font-semibold">{nombre}</legend>
      <p className="text-sm text-grava">{cantidadEntregada} entregadas · {enSoles(precioUnitario)} por unidad</p>
      <label className="grid gap-1 font-semibold">
        Devueltas en buen estado de {nombre}
        <input className={CAMPO_MATERIAL} required type="number" min={0} max={cantidadEntregada} value={valor} onChange={(evento) => alCambiar(evento.target.value)} />
      </label>
      {faltantes > 0 && (
        <>
          <p>Perdidas o rotas: {faltantes} · {enSoles(enTextoDeSoles(centimos))}</p>
          <label className="grid gap-1 font-semibold">
            Nota de {nombre} (opcional)
            <textarea name={`nota-${adicionalId}`} maxLength={200} rows={2} className={CAMPO_MATERIAL} />
          </label>
        </>
      )}
    </fieldset>
  );
}

export function DevolucionDeMaterial({ codigo, entregas, ejecutar }: { codigo: string; entregas: EntregaDeMaterial[]; ejecutar: GestionarMaterial }) {
  const [conteos, fijarConteos] = useState<Record<number, string>>({});
  const lineas = entregas.map((entrega) => {
    const valor = conteos[entrega.adicionalId] ?? String(entrega.cantidadEntregada);
    const faltantes = valor === "" ? 0 : Math.max(0, entrega.cantidadEntregada - Number(valor));
    // Como el server: cada línea se cobra a 10 céntimos hacia abajo.
    return { ...entrega, valor, faltantes, centimos: haciaAbajo(faltantes * aCentimosExactos(entrega.precioUnitario)) };
  });
  const total = lineas.reduce((suma, linea) => suma + linea.centimos, 0);

  function devolver(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const materiales = lineas.map(({ adicionalId, valor }) => {
      const nota = datos.get(`nota-${adicionalId}`);
      return { adicionalId, devueltasEnBuenEstado: Number(valor), nota: typeof nota === "string" && nota ? nota : undefined };
    });
    const decision = datos.get("decision") as DecisionDelCargo | null;
    ejecutar(() => registrarDevolucion(codigo, materiales, decision ?? undefined));
  }

  return (
    <section aria-labelledby="devolucion-material" className={`${TARJETA} grid gap-4`}>
      <h3 id="devolucion-material" className="text-xl font-bold text-cancha">Devolución</h3>
      <form onSubmit={devolver} className="grid gap-4">
        {lineas.map((linea) => (
          <ConteoPorMaterial key={linea.adicionalId} linea={linea} alCambiar={(valor) => fijarConteos({ ...conteos, [linea.adicionalId]: valor })} />
        ))}
        {lineas.length === 0 && <p>Esta reserva no tiene material entregado.</p>}
        <p aria-live="polite">Total estimado del cargo <strong>{enSoles(enTextoDeSoles(total))}</strong></p>
        {total > 0 && (
          <fieldset className="grid gap-2">
            <legend className="font-semibold">Decisión del cliente</legend>
            <label><input type="radio" required name="decision" value="ACEPTADO" /> Acepta el cargo</label>
            <label><input type="radio" required name="decision" value="RECHAZADO" /> Rechaza el cargo</label>
          </fieldset>
        )}
        <button type="submit" className={`${BOTON_PRINCIPAL} justify-self-start`}>Registrar devolución</button>
      </form>
    </section>
  );
}
