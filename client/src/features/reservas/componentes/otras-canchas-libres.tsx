import Link from "next/link";
import { conElTurno, RUTA_DE_CONFIRMACION, type TurnoElegido } from "@/compartido/sesion/turno-elegido";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import type { OtraCanchaLibre } from "../servicios/reservas";

interface OtrasCanchasLibresProps {
  turno: TurnoElegido;
  canchas?: OtraCanchaLibre[];
  /** Destino del enlace; por defecto la confirmación del jugador. */
  ruta?: string;
}

/** Enlaces de un toque a otras canchas del mismo tipo libres durante todo el horario pedido. */
export function OtrasCanchasLibres({ turno, canchas, ruta = RUTA_DE_CONFIRMACION }: OtrasCanchasLibresProps) {
  if (!canchas || canchas.length === 0) return null;
  return (
    <div className="otras-canchas-libres">
      <p className="text-sm font-semibold text-cancha">
        {canchas.length === 1 ? "Esta otra cancha sí está libre todo el horario:" : "Estas canchas sí están libres todo el horario:"}
      </p>
      <div className="otras-canchas-libres__lista">
        {canchas.map((otra) => (
          <Link
            key={otra.id}
            href={conElTurno(ruta, { ...turno, canchaId: otra.id })}
            className={BOTON_SECUNDARIO}
          >
            Probar en {otra.nombre}
          </Link>
        ))}
      </div>
    </div>
  );
}
