import type { ReactNode } from "react";
import { NOMBRE_DEL_TIPO, type TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import { diaLargo } from "@/compartido/ui/textos-del-local";

interface FichaDelPartidoProps {
  tipo: TipoDeCancha;
  fecha: string;
  desde: string;
  hasta: string;
  /** Cuántos turnos seguidos abarca el horario; si es 1 o se omite no se muestra etiqueta extra. */
  turnos?: number;
  cancha: { nombre: string; tieneIluminacion: boolean };
  /** Los detalles de la cancha ya en palabras, como «Techada». */
  detalles?: string[];
  /** Lo que va al pie de la ficha, como cambiar de turno. */
  children?: ReactNode;
}

/**
 * El turno como una ficha del partido: sobre el césped de la cancha, la hora en grande y el número
 * de la cancha como un dorsal. La usan el pase al elegir, confirmar y el detalle de la reserva.
 */
export function FichaDelPartido({ tipo, fecha, desde, hasta, turnos, cancha, detalles = [], children }: FichaDelPartidoProps) {
  const dorsal = /(\d+)$/.exec(cancha.nombre)?.[1];
  return (
    <div className="ficha-del-partido">
      {dorsal && <span aria-hidden="true" className="ficha-del-partido__dorsal">{dorsal}</span>}
      <p className="ficha-del-partido__dia">{NOMBRE_DEL_TIPO[tipo]} · {diaLargo(fecha)}</p>
      <p className="ficha-del-partido__hora">{desde}–{hasta}</p>
      {turnos && turnos > 1 && <p className="ficha-del-partido__turnos">{turnos} turnos seguidos</p>}
      <p className="ficha-del-partido__cancha">{cancha.nombre}</p>
      <ul aria-label="Cómo es la cancha" className="ficha-del-partido__detalles">
        <li>{cancha.tieneIluminacion ? "Con luz" : "Solo luz natural"}</li>
        {detalles.map((detalle) => <li key={detalle}>{detalle}</li>)}
      </ul>
      {children}
    </div>
  );
}
