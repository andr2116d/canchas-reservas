import Link from "next/link";

interface CamisetaDelJugadorProps {
  nombres: string;
  apellidos: string;
  dorsal?: number;
}

const iniciales = (nombres: string, apellidos: string) => `${nombres.trim()[0] ?? ""}${apellidos.trim()[0] ?? ""}`.toUpperCase();

/**
 * La camiseta del jugador con su dorsal en la espalda (o sus iniciales, si aún no eligió uno).
 * El número entra con el sello de la ficha del registro, solo si se aceptan movimientos.
 */
export function CamisetaDelJugador({ nombres, apellidos, dorsal }: CamisetaDelJugadorProps) {
  const nombre = `${nombres} ${apellidos}`;
  return (
    <figure className="camiseta-del-jugador">
      <svg viewBox="0 0 200 190" role="img" aria-label={dorsal ? `Camiseta de ${nombre} con el dorsal ${dorsal}` : `Camiseta de ${nombre}`}>
        <path d="M62 10 L20 32 L2 82 L36 96 L44 76 L44 182 L156 182 L156 76 L164 96 L198 82 L180 32 L138 10 Q100 34 62 10 Z" className="camiseta-del-jugador__tela" />
        <path d="M62 10 Q100 34 138 10" className="camiseta-del-jugador__cuello" />
        <text x="100" y="140" textAnchor="middle" className="camiseta-del-jugador__numero font-titular">{dorsal ?? iniciales(nombres, apellidos)}</text>
      </svg>
      <figcaption>
        <Link href="/inicio/cuenta" className="inline-block py-0.5 text-sm font-bold text-capitan underline underline-offset-4">{dorsal ? "Cambiar mi dorsal" : "Elegir mi dorsal"}</Link>
      </figcaption>
    </figure>
  );
}
