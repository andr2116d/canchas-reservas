import Link from "next/link";
import { PasosDeLaReserva } from "./pasos-de-la-reserva";

interface EncabezadoDeLaReservaProps {
  titulo: string;
  /** El paso de la reserva en que se está; sin él, no se muestran los pasos. */
  paso?: 1 | 2 | 3;
  /** A dónde volver, como cambiar de turno. */
  volver?: { href: string; texto: string };
}

/** El encabezado oscuro de cada paso de la reserva: volver, en qué paso se está y el título. */
export function EncabezadoDeLaReserva({ titulo, paso, volver }: EncabezadoDeLaReservaProps) {
  return (
    <header className="encabezado-de-la-reserva">
      <div className="encabezado-de-la-reserva__contenido envoltura-del-sitio flex flex-col gap-4 pt-(--espacio-de-la-marca) pb-6 md:pt-28">
        {volver && <Link href={volver.href} className="encabezado-de-la-reserva__volver"><span aria-hidden="true">‹</span> {volver.texto}</Link>}
        {paso && <PasosDeLaReserva paso={paso} />}
        <h1 className="font-titular text-[clamp(2.75rem,7vw,4.5rem)] leading-[0.9] font-black text-balance text-papel">{titulo}</h1>
      </div>
    </header>
  );
}
