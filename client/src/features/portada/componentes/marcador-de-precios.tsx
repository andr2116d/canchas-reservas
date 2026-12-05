"use client";

import { useState } from "react";
import { NOMBRE_DEL_TIPO, type TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { ClubPublico, TarifaDelClub } from "@/compartido/club/servicios/club";
import { JUGADORES } from "@/compartido/club/utilidades/precio-por-persona";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { FranjaDelPrecio } from "../utilidades/cuenta-del-turno";
import { CuentaPorPersona } from "./cuenta-por-persona";

/** Un monto como en un tablero: «S/» y los céntimos chicos, los soles grandes. */
function Monto({ monto }: { monto: string }) {
  const [soles, centimos] = monto.split(".");
  return (
    <>
      <span className="marcador-de-precios__moneda">S/ </span>
      {soles}
      <span className="marcador-de-precios__centimos">.{centimos}</span>
    </>
  );
}

const enHoras = (n: number) => (n === 1 ? "1 hora" : `${n} horas`);

function Sol() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
}

function Luna() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>;
}

/** Desde qué hora es de noche: la misma todos los días, o las que haya, según el día. */
export function inicioDeLaNoche(horario: ClubPublico["horario"]): string {
  const noches = [...new Set(horario?.dias.map((d) => d.inicioDeLaNoche))].sort();
  if (noches.length === 0) return "";
  return noches.length === 1 ? `desde las ${noches[0]}` : `desde las ${noches.join(" o ")}, según el día`;
}

/** Al pie del marcador: de cuánto es el turno, si todos duran lo mismo; si no, lo dice cada fila. */
function PieDelMarcador({ tarifas }: { tarifas: TarifaDelClub[] }) {
  const duraciones = new Set(tarifas.map((t) => t.duracionDelTurnoHoras));
  const texto = duraciones.size === 1 ? `Turno completo de ${enHoras(tarifas[0].duracionDelTurnoHoras)}, con IGV.` : "Turno completo, con IGV.";
  return (
    <tfoot>
      <tr>
        <td colSpan={3}>{texto}</td>
      </tr>
    </tfoot>
  );
}

interface Precio {
  tipo: TipoDeCancha;
  franja: FranjaDelPrecio;
}

/** Un precio del marcador: al tocarlo, la cuenta de al lado lo reparte entre los que juegan. */
function CeldaDePrecio({ tarifa, franja, elegido, alElegir }: { tarifa: TarifaDelClub; franja: FranjaDelPrecio; elegido: boolean; alElegir: (precio: Precio) => void }) {
  const monto = franja === "DIA" ? tarifa.precioDia : tarifa.precioNoche;
  return (
    <td>
      <button type="button" aria-pressed={elegido} aria-label={`${NOMBRE_DEL_TIPO[tarifa.tipo]} ${franja === "DIA" ? "de día" : "de noche"}: ${enSoles(monto)}`} onClick={() => alElegir({ tipo: tarifa.tipo, franja })}>
        <Monto monto={monto} />
      </button>
    </td>
  );
}

/**
 * Los precios como el marcador de un estadio, un turno de cada tipo de día y de noche. Se toca un precio
 * y al lado se ve cuánto pone cada uno. Empieza en el primer tipo, de noche, entre los que entran.
 */
export function MarcadorDePrecios({ tarifas, horario }: Pick<ClubPublico, "tarifas" | "horario">) {
  const [elegido, setElegido] = useState<Precio>({ tipo: tarifas[0].tipo, franja: "NOCHE" });
  const [jugadores, setJugadores] = useState(JUGADORES[tarifas[0].tipo]);
  const tarifa = tarifas.find((t) => t.tipo === elegido.tipo) ?? tarifas[0];
  const elegir = (precio: Precio) => {
    if (precio.tipo !== elegido.tipo) setJugadores(JUGADORES[precio.tipo]);
    setElegido(precio);
  };
  const variasDuraciones = new Set(tarifas.map((t) => t.duracionDelTurnoHoras)).size > 1;
  return (
    <div className="precios-en-juego">
      <table className="marcador-de-precios">
        <caption className="sr-only">Precio de un turno por cancha, con IGV</caption>
        <thead>
          <tr>
            <td />
            <th scope="col"><span className="flex items-center gap-2"><Sol />De día</span></th>
            <th scope="col"><span className="flex items-center gap-2"><Luna />De noche</span><span className="marcador-de-precios__nota">{inicioDeLaNoche(horario)}</span></th>
          </tr>
        </thead>
        <tbody>
          {tarifas.map((t) => (
            <tr key={t.tipo}>
              <th scope="row">{NOMBRE_DEL_TIPO[t.tipo]}{variasDuraciones && <span className="marcador-de-precios__nota">{enHoras(t.duracionDelTurnoHoras)}</span>}</th>
              {(["DIA", "NOCHE"] as const).map((franja) => (
                <CeldaDePrecio key={franja} tarifa={t} franja={franja} elegido={elegido.tipo === t.tipo && elegido.franja === franja} alElegir={elegir} />
              ))}
            </tr>
          ))}
        </tbody>
        <PieDelMarcador tarifas={tarifas} />
      </table>
      <CuentaPorPersona tarifa={tarifa} franja={elegido.franja} jugadores={jugadores} alCambiarJugadores={setJugadores} />
    </div>
  );
}
