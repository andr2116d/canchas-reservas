import type { Caracteristica } from "@/compartido/canchas/caracteristicas";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import type { CanchaEnElTablero, EstadoEnElPlano } from "../../utilidades/plano-del-local";
import { TEXTO_DEL_ESTADO } from "../../utilidades/textos-del-mapa";

export type Detalles = Partial<Record<number, Caracteristica[]>>;

function nombreConDetalles(cancha: CanchaEnElTablero, detalles: Detalles): string {
  const partes = [cancha.nombre];
  if (detalles[cancha.id]?.includes("TECHADA")) partes.push("techada");
  if (!cancha.tieneIluminacion) partes.push("solo de día");
  return partes.join(", ");
}

/** Lo que dice de una cancha quien usa lector de pantalla: su nombre, sus detalles y su estado a esa hora. */
function etiquetaDe(cancha: CanchaEnElTablero, estado: EstadoEnElPlano, detalles: Detalles, desde?: string): string {
  if (estado === "OTRO_TIPO") return `${cancha.nombre}: ${NOMBRE_DEL_TIPO[cancha.tipo].toLowerCase()}`;
  if (estado === "SIN_HORA" || !desde) return nombreConDetalles(cancha, detalles);
  return `${nombreConDetalles(cancha, detalles)}: ${TEXTO_DEL_ESTADO[estado].toLowerCase()} a las ${desde}`;
}

/** Lo que se lee junto al nombre: el estado de las que no están libres y el precio de la elegida si lo está. */
const DETALLE: Partial<Record<EstadoEnElPlano, string>> = {
  PENDIENTE: "por pagar",
  OCUPADO: "ocupada",
  MANTENIMIENTO: "en mantenimiento",
  SIN_LUZ: "sin luz",
  YA_EMPEZO: "ya empezó",
};

interface CanchaDelPlanoProps {
  cancha: CanchaEnElTablero;
  estado: EstadoEnElPlano;
  detalles: Detalles;
  desde?: string;
  /** La que se ve en la tarjeta: se destaca y, si está libre, lleva su precio. */
  elegida: boolean;
  precio?: string;
  alTocar: (id: number) => void;
  alSenalar: (id: number | undefined) => void;
}

/** Una cancha del plano con su nombre: al tocarla se elige y la tarjeta cuenta cómo está y si se reserva. */
export function CanchaDelPlano({ cancha, estado, detalles, desde, elegida, precio, alTocar, alSenalar }: CanchaDelPlanoProps) {
  const detalle = elegida && estado === "DISPONIBLE" && precio ? `libre · ${precio}` : DETALLE[estado];
  const resaltar = () => alSenalar(cancha.id);
  const soltar = () => alSenalar(undefined);
  return (
    <button
      type="button"
      data-cancha={cancha.id}
      data-estado={estado}
      data-elegida={elegida ? "" : undefined}
      aria-pressed={elegida}
      aria-label={etiquetaDe(cancha, estado, detalles, desde)}
      className="cancha-del-plano"
      onClick={() => alTocar(cancha.id)}
      onMouseEnter={resaltar}
      onMouseLeave={soltar}
      onFocus={resaltar}
      onBlur={soltar}
    >
      <span className="cancha-del-plano__nombre">{cancha.nombre}</span>
      {detalle && <small className="cancha-del-plano__detalle">{detalle}</small>}
    </button>
  );
}
