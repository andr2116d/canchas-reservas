"use client";

import { useState } from "react";
import { NOMBRE_DEL_TIPO, type TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { TarifaDelClub } from "@/compartido/club/servicios/club";
import { JUGADORES } from "@/compartido/club/utilidades/precio-por-persona";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { cuentaDelTurno, type FranjaDelPrecio, jugadoresPermitidos } from "../utilidades/cuenta-del-turno";

const FRANJAS: { franja: FranjaDelPrecio; texto: string }[] = [
  { franja: "DIA", texto: "De día" },
  { franja: "NOCHE", texto: "De noche" },
];

function Opciones<T extends string>({ nombre, opciones, elegida, alElegir }: { nombre: string; opciones: { valor: T; texto: string }[]; elegida: T; alElegir: (valor: T) => void }) {
  return (
    <div role="group" aria-label={nombre} className="calculadora-del-turno__opciones">
      {opciones.map(({ valor, texto }) => (
        <button key={valor} type="button" aria-pressed={valor === elegida} onClick={() => alElegir(valor)} className="selector-de-tipo">{texto}</button>
      ))}
    </div>
  );
}

function Jugadores({ cantidad, alCambiar }: { cantidad: number; alCambiar: (cantidad: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span id="jugadores-de-la-calculadora" className="font-bold text-tinta">Entre cuántos lo dividen</span>
      <div role="group" aria-labelledby="jugadores-de-la-calculadora" className="calculadora-del-turno__contador">
        <button type="button" aria-label="Un jugador menos" disabled={cantidad === jugadoresPermitidos(cantidad - 1)} onClick={() => alCambiar(jugadoresPermitidos(cantidad - 1))}>−</button>
        <output className="font-titular text-3xl font-black tabular-nums">{cantidad}</output>
        <button type="button" aria-label="Un jugador más" disabled={cantidad === jugadoresPermitidos(cantidad + 1)} onClick={() => alCambiar(jugadoresPermitidos(cantidad + 1))}>+</button>
      </div>
    </div>
  );
}

/**
 * Cuánto pone cada uno: se elige el tipo, de día o de noche y entre cuántos se divide el turno.
 * El precio y el adelanto son los que da el server; aquí solo se reparten.
 */
export function CalculadoraDelTurno({ tarifas }: { tarifas: TarifaDelClub[] }) {
  const [tipo, setTipo] = useState<TipoDeCancha>(tarifas[0].tipo);
  const [franja, setFranja] = useState<FranjaDelPrecio>("NOCHE");
  const [jugadores, setJugadores] = useState(JUGADORES[tarifas[0].tipo]);
  const tarifa = tarifas.find((t) => t.tipo === tipo) ?? tarifas[0];
  const cuenta = cuentaDelTurno(tarifa, franja, jugadores);
  const elegirTipo = (elegido: TipoDeCancha) => { setTipo(elegido); setJugadores(JUGADORES[elegido]); };
  return (
    <section aria-labelledby="calculadora-titulo" className="tarjeta-del-sitio calculadora-del-turno">
      <h2 id="calculadora-titulo" className="font-titular text-3xl leading-none font-black text-tinta">¿Cuánto pone cada uno?</h2>
      {tarifas.length > 1 && <Opciones nombre="Cancha" opciones={tarifas.map((t) => ({ valor: t.tipo, texto: NOMBRE_DEL_TIPO[t.tipo] }))} elegida={tipo} alElegir={elegirTipo} />}
      <Opciones nombre="Hora" opciones={FRANJAS.map(({ franja: valor, texto }) => ({ valor, texto }))} elegida={franja} alElegir={setFranja} />
      <Jugadores cantidad={jugadores} alCambiar={setJugadores} />
      <div role="status" aria-label="Lo que pone cada uno" className="calculadora-del-turno__resultado">
        <p className="flex items-baseline gap-2">
          <strong className="font-titular text-5xl leading-none font-black text-cancha tabular-nums">{enSoles(cuenta.porPersona)}</strong>
          <span className="text-grava">cada uno</span>
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-grava">Turno completo</dt>
          <dd className="text-right font-bold tabular-nums">{enSoles(cuenta.precio)}</dd>
          <dt className="text-grava">Para separar</dt>
          <dd className="text-right font-bold tabular-nums">{cuenta.adelanto ? `${enSoles(cuenta.adelanto)} · ${enSoles(cuenta.adelantoPorPersona ?? "")} cada uno` : "Adelanto por definir"}</dd>
        </dl>
      </div>
    </section>
  );
}
