import { TEXTO_DE_CARACTERISTICA } from "@/compartido/canchas/caracteristicas";
import { NOMBRE_DEL_TIPO, type TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { ClubPublico } from "@/compartido/club/servicios/club";
import { RUTA_DE_RESERVAR } from "@/compartido/sitio/rutas-del-sitio";

export interface FichaDeLaCancha {
  id: number;
  nombre: string;
  tipo: TipoDeCancha;
  descripcion: string;
  detalles: string[];
  /** Cuánto dura el turno que se paga; vacío si su tipo aún no tiene precio. */
  turno: string | null;
  precios: { franja: "De día" | "De noche"; monto: string }[];
  /** Lleva a reservar con la cancha elegida; vacío si aún no tiene precio. */
  enlace: string | null;
}

const enOrden = new Intl.Collator("es", { numeric: true });

/**
 * Una ficha por cancha para el catálogo: qué es, sus detalles y el precio de un turno de día y de
 * noche (solo de día si no tiene luz). Sin tarifa de su tipo no muestra precio ni ofrece reservar.
 */
export function fichasDeLasCanchas({ canchas, tarifas }: Pick<ClubPublico, "canchas" | "tarifas">): FichaDeLaCancha[] {
  return [...canchas]
    .sort((a, b) => enOrden.compare(a.nombre, b.nombre))
    .map((cancha) => {
      const tarifa = tarifas.find(({ tipo }) => tipo === cancha.tipo);
      const tipo = NOMBRE_DEL_TIPO[cancha.tipo].toLowerCase();
      const luz = cancha.tieneIluminacion ? "con luz para jugar de día y de noche." : "solo con luz natural: se juega de día.";
      return {
        id: cancha.id,
        nombre: cancha.nombre,
        tipo: cancha.tipo,
        descripcion: [`Cancha de ${tipo} ${luz}`, cancha.nota].filter(Boolean).join(" "),
        detalles: cancha.caracteristicas.map((caracteristica) => TEXTO_DE_CARACTERISTICA[caracteristica]),
        turno: tarifa ? `Turno de ${tarifa.duracionDelTurnoHoras} h, IGV incluido` : null,
        precios: !tarifa
          ? []
          : [
              { franja: "De día" as const, monto: tarifa.precioDia },
              ...(cancha.tieneIluminacion ? [{ franja: "De noche" as const, monto: tarifa.precioNoche }] : []),
            ],
        enlace: tarifa ? `${RUTA_DE_RESERVAR}?tipo=${cancha.tipo}&cancha=${cancha.id}` : null,
      };
    });
}
