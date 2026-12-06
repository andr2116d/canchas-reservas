import { TEXTO_DE_CARACTERISTICA, type Caracteristica } from "@/compartido/canchas/caracteristicas";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { diaLargo, enSoles } from "@/compartido/ui/textos-del-local";
import { AccionesDelTurno, type ContextoDelMapa, type TurnoParaMostrar } from "../tu-turno";

interface PaseDelTurnoProps {
  contexto: ContextoDelMapa;
  fecha: string;
  elegido?: TurnoParaMostrar;
  detalles: Caracteristica[];
  /** Por qué cambió la cancha, como «ya no está libre». */
  aviso?: string;
  sinTurno: string;
}

/** La cancha elegida como en el local: su número en grande, como un dorsal, sobre el césped. */
function FichaDelTurno({ fecha, elegido, detalles }: { fecha: string; elegido: TurnoParaMostrar; detalles: Caracteristica[] }) {
  const { tipo, turno, cancha } = elegido;
  const numero = /(\d+)$/.exec(cancha.nombre)?.[1];
  return (
    <div className="pase-del-turno__ficha">
      {numero && <span aria-hidden="true" className="pase-del-turno__dorsal">{numero}</span>}
      <p className="pase-del-turno__dia first-letter:uppercase">{NOMBRE_DEL_TIPO[tipo]} · {diaLargo(fecha)}</p>
      <p className="pase-del-turno__hora">{turno.desde}–{turno.hasta}</p>
      <p className="pase-del-turno__cancha">{cancha.nombre}</p>
      <ul aria-label="Cómo es la cancha" className="pase-del-turno__detalles">
        <li>{cancha.tieneIluminacion ? "Con luz" : "Solo luz natural"}</li>
        {detalles.map((detalle) => <li key={detalle}>{TEXTO_DE_CARACTERISTICA[detalle]}</li>)}
      </ul>
    </div>
  );
}

/**
 * El turno elegido viaja en un pase: al costado en pantallas anchas y fijo abajo en el celular,
 * con el precio final, con cuánto se separa y lo que se puede hacer según quién mira.
 */
export function PaseDelTurno({ contexto, fecha, elegido, detalles, aviso, sinTurno }: PaseDelTurnoProps) {
  return (
    <aside aria-label="Tu turno" data-elegido={elegido ? "" : undefined} className="pase-del-turno">
      {aviso && <p aria-live="polite" className="pase-del-turno__aviso">{aviso}</p>}
      {elegido ? (
        <>
          <FichaDelTurno fecha={fecha} elegido={elegido} detalles={detalles} />
          <div className="pase-del-turno__cuenta">
            <p><strong className="tabular-nums">{enSoles(elegido.turno.precio)}</strong> precio final, con IGV</p>
            <p>{elegido.turno.adelanto ? <>Separas con <strong className="tabular-nums">{enSoles(elegido.turno.adelanto)}</strong></> : "Adelanto por definir"}</p>
          </div>
          <div className="pase-del-turno__acciones">
            <AccionesDelTurno contexto={contexto} fecha={fecha} elegido={elegido} />
          </div>
        </>
      ) : (
        <p className="pase-del-turno__vacio">{sinTurno}</p>
      )}
    </aside>
  );
}
