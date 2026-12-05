"use client";

import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import type { TarifaDelClub } from "@/compartido/club/servicios/club";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { cuentaDelTurno, type FranjaDelPrecio, jugadoresPermitidos } from "../utilidades/cuenta-del-turno";

/** Cuántos juegan, con un botón para uno menos y otro para uno más, de 2 a 30. */
function Jugadores({ cantidad, alCambiar }: { cantidad: number; alCambiar: (cantidad: number) => void }) {
  const menos = jugadoresPermitidos(cantidad - 1);
  const mas = jugadoresPermitidos(cantidad + 1);
  return (
    <div className="cuenta-por-persona__jugadores">
      <span id="cuantos-juegan">¿Cuántos juegan?</span>
      <div role="group" aria-labelledby="cuantos-juegan" className="cuenta-por-persona__contador">
        <button type="button" aria-label="Un jugador menos" disabled={menos === cantidad} onClick={() => alCambiar(menos)}>−</button>
        <output key={cantidad} className="tabular-nums">{cantidad}</output>
        <button type="button" aria-label="Un jugador más" disabled={mas === cantidad} onClick={() => alCambiar(mas)}>+</button>
      </div>
    </div>
  );
}

interface CuentaPorPersonaProps {
  tarifa: TarifaDelClub;
  franja: FranjaDelPrecio;
  jugadores: number;
  alCambiarJugadores: (cantidad: number) => void;
}

/**
 * El precio que se tocó en el marcador, dividido entre los que juegan, con lo que pone cada uno para
 * separarlo. El precio y el adelanto son los que da el server: aquí solo se reparten.
 */
export function CuentaPorPersona({ tarifa, franja, jugadores, alCambiarJugadores }: CuentaPorPersonaProps) {
  const cuenta = cuentaDelTurno(tarifa, franja, jugadores);
  return (
    <section aria-label="¿Cuánto pone cada uno?" className="cuenta-por-persona">
      <p className="cuenta-por-persona__eleccion">{NOMBRE_DEL_TIPO[tarifa.tipo]} {franja === "DIA" ? "de día" : "de noche"}</p>
      <Jugadores cantidad={jugadores} alCambiar={alCambiarJugadores} />
      <div role="status" aria-label="Lo que pone cada uno" className="cuenta-por-persona__resultado">
        <p className="cuenta-por-persona__cada-uno">
          <strong key={cuenta.porPersona} className="tabular-nums">{enSoles(cuenta.porPersona)}</strong> cada uno
        </p>
        <dl>
          <dt>Turno completo</dt>
          <dd className="tabular-nums">{enSoles(cuenta.precio)}</dd>
          <dt>Para separar</dt>
          <dd className="tabular-nums">{cuenta.adelanto ? `${enSoles(cuenta.adelanto)} · ${enSoles(cuenta.adelantoPorPersona ?? "")} cada uno` : "Adelanto por definir"}</dd>
        </dl>
      </div>
    </section>
  );
}
