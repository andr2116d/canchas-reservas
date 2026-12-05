"use client";

import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { usePaginaActiva } from "@/compartido/formulario/use-pagina-activa";
import type { TipoDelMapa } from "../../servicios/disponibilidad";
import { nombreCorto, numeroDelDia } from "../../utilidades/fechas-de-la-tira";
import { horaVecina } from "../../utilidades/plano-del-local";
import { canchasALaHora } from "../../utilidades/turnos-por-hora";
import { usePartido } from "../partido/contexto-del-partido";

/** Cuántas libres tiene un tamaño a la hora que se mira; sin precio lo dice. */
function libresDe(tipo: TipoDelMapa, desde: string | undefined): string {
  if (tipo.estado === "SIN_TARIFA") return "sin precio";
  const libres = desde ? canchasALaHora(tipo, desde).filter((c) => c.estado === "DISPONIBLE").length : undefined;
  if (libres === undefined) return `${tipo.canchas.length} canchas`;
  return libres === 1 ? "1 libre" : `${libres} libres`;
}

function Flecha({ hacia }: { hacia: "antes" | "despues" }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5"><path d={hacia === "antes" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} /></svg>;
}

/** La hora que se ve en el plano, con flechas a la anterior y a la siguiente; cambia también en el panel. */
function SelectorDeHora() {
  const { mapa, horas, hora, elegirHora } = usePartido();
  if (!mapa || !hora) return null;
  const anterior = horaVecina(horas, hora.desde, -1);
  const siguiente = horaVecina(horas, hora.desde, 1);
  return (
    <div className="controles-del-plano__grupo controles-del-plano__hora">
      <button type="button" aria-label="Hora anterior" disabled={!anterior} onClick={() => anterior && elegirHora(anterior)}><Flecha hacia="antes" /></button>
      <span role="status" aria-label="Hora que se ve en el plano" className="tabular-nums">
        {nombreCorto(mapa.fecha, mapa.hoy)} {numeroDelDia(mapa.fecha)} · <strong>{hora.desde}</strong>
      </span>
      <button type="button" aria-label="Hora siguiente" disabled={!siguiente} onClick={() => siguiente && elegirHora(siguiente)}><Flecha hacia="despues" /></button>
    </div>
  );
}

/** Junto al título del plano: qué tamaño se mira, con sus libres, y a qué hora. Es la misma elección del panel. */
export function ControlesDelPlano() {
  const { mapa, tipo: elegido, hora, elegirTipo } = usePartido();
  // Los turnos llegan en el navegador: hasta hidratarse se dibuja lo mismo que el servidor, nada.
  if (!usePaginaActiva() || !mapa) return null;
  const tipos = mapa.tipos.filter((t) => t.canchas.length > 0);
  return (
    <div className="controles-del-plano">
      {tipos.length > 1 && (
        <div role="group" aria-label="Tamaño de cancha" className="controles-del-plano__grupo">
          {tipos.map((t) => {
            const libres = libresDe(t, hora?.desde);
            return (
              <button key={t.tipo} type="button" aria-pressed={t.tipo === elegido?.tipo} aria-label={`${NOMBRE_DEL_TIPO[t.tipo]}, ${libres}`} onClick={() => elegirTipo(t.tipo)} className="controles-del-plano__tipo">
                <span>{NOMBRE_DEL_TIPO[t.tipo]}</span> <span className="controles-del-plano__libres">{libres}</span>
              </button>
            );
          })}
        </div>
      )}
      <SelectorDeHora />
    </div>
  );
}
