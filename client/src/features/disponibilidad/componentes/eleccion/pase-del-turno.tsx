import { TEXTO_DE_CARACTERISTICA, type Caracteristica } from "@/compartido/canchas/caracteristicas";
import { FichaDelPartido } from "@/compartido/reservas/ficha-del-partido";
import { enSoles } from "@/compartido/ui/textos-del-local";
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
          <FichaDelPartido
            tipo={elegido.tipo} fecha={fecha} desde={elegido.turno.desde} hasta={elegido.turno.hasta}
            cancha={elegido.cancha} detalles={detalles.map((detalle) => TEXTO_DE_CARACTERISTICA[detalle])}
          />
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
