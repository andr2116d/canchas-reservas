import Link from "next/link";
import type { CSSProperties } from "react";
import type { ClubPublico } from "@/compartido/club/servicios/club";
import { datosDelMarcador } from "../utilidades/datos-del-marcador";

/**
 * Bajo la foto, el local en cuatro cifras, como un marcador: cuántas canchas, desde cuánto el turno,
 * con cuánto se separa y con cuánta anticipación se cancela sin perder el adelanto. Cada una lleva a su página.
 */
export function MarcadorDelLocal({ club }: { club: ClubPublico }) {
  const datos = datosDelMarcador(club);
  if (datos.length === 0) return null;
  return (
    <section aria-label="El local en cifras" className="marcador-del-local">
      <ul className="marcador-del-local__datos envoltura-del-sitio" style={{ "--cantidad": datos.length } as CSSProperties}>
        {datos.map((dato) => (
          <li key={dato.titulo}>
            <Link href={dato.enlace} className="marcador-del-local__dato">
              <span className="marcador-del-local__cifra">{dato.cifra}</span>{" "}
              <span className="font-bold text-tinta">{dato.titulo}</span>{" "}
              <span className="text-sm text-grava">{dato.detalle}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
