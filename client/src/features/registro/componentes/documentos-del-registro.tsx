import Link from "next/link";
import type { ReactNode } from "react";
import { type NombreDelTrazo, TrazoDelRegistro } from "./trazos-del-registro";

interface Punto {
  trazo: NombreDelTrazo;
  titulo: string;
  texto: string;
}

const TERMINOS: Punto[] = [
  { trazo: "titular", titulo: "Tu cuenta es tuya", texto: "El titular de la reserva debe tener 18 años cumplidos. Usa tus datos reales y cuida tu contraseña." },
  { trazo: "documento", titulo: "Tu DNI se valida en la cancha", texto: "En tu primer check-in, recepción mira tu documento para validar tu cuenta. No lo copia." },
  { trazo: "precio", titulo: "Precio final, sin sorpresas", texto: "Ves el precio con IGV antes de pagar, redondeado a tu favor a 10 céntimos. Separas con el adelanto o pagas todo en el plazo; si no, la reserva vence." },
  { trazo: "reloj", titulo: "Cancelar tiene reglas claras", texto: "Lo que vuelve depende de con cuánta anticipación cancelas (hora por hora si reservas varios turnos), y lo ves en soles antes de pagar." },
  { trazo: "balon", titulo: "El material se cuida", texto: "Si algo prestado se pierde o se rompe, se cobra el precio por unidad que ves antes, solo si lo aceptas." },
  { trazo: "escudo", titulo: "Si el local falla, eliges", texto: "Devolución del 100 %, otra cancha o crédito para otro día; lo no jugado se devuelve." },
];

const PRIVACIDAD: Punto[] = [
  { trazo: "candado", titulo: "Tus datos, cifrados", texto: "Usamos tus nombres, apellidos y documento para identificar al titular y emitir la boleta a tu nombre cuando corresponde. La fecha de nacimiento sirve para comprobar tu edad." },
  { trazo: "documento", titulo: "Tu DNI, solo para buscar", texto: "Con tu DNI buscamos tus nombres en APIs Perú. No guardamos lo que responde." },
  { trazo: "decides", titulo: "Tú decides", texto: "Los avisos de tus reservas llegan por correo y WhatsApp; puedes apagar WhatsApp en Mi cuenta. Puedes vincular reservas anteriores y ver, corregir o pedir borrar tus datos." },
];

const ENLACE = "font-semibold text-botella underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-botella";

/** Abre el documento completo en otra pestaña para no perder lo escrito en el formulario. */
function EnlaceAlDocumento({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" className={ENLACE}>
      {children}
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </Link>
  );
}

/** Un grupo de puntos con su dibujo, su título corto y una línea que lo explica. */
function PuntosDelResumen({ titulo, puntos }: { titulo: string; puntos: Punto[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-titular text-lg font-extrabold text-cancha">{titulo}</h3>
      <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {puntos.map(({ trazo, titulo: tituloDelPunto, texto }) => (
          <li key={tituloDelPunto} className="flex gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-papel text-botella ring-1 ring-linea">
              <TrazoDelRegistro nombre={trazo} />
            </span>
            <div>
              <h4 className="font-semibold text-tinta">{tituloDelPunto}</h4>
              <p className="text-sm text-grava">{texto}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Términos y privacidad en puntos cortos, plegados junto a la casilla de aceptación. */
export function DocumentosDelRegistro() {
  return (
    <details className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 focus-visible:outline-2 focus-visible:outline-botella [&::-webkit-details-marker]:hidden">
        <TrazoDelRegistro nombre="reglamento" className="size-6 shrink-0 text-botella" />
        <span className="flex-1">
          <span className="block font-semibold text-botella">Leer términos y privacidad</span>
          <span className="block text-grava">Lo importante en 9 puntos. Se lee en un minuto.</span>
        </span>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5 shrink-0 text-grava transition-transform group-open:rotate-180 motion-reduce:transition-none">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="flex flex-col gap-6 border-t border-linea bg-tiza px-4 py-5 leading-relaxed text-pretty">
        <PuntosDelResumen titulo="Términos y condiciones" puntos={TERMINOS} />
        <PuntosDelResumen titulo="Política de privacidad" puntos={PRIVACIDAD} />
        <p className="flex flex-wrap gap-x-4 gap-y-2 border-t border-linea pt-4">
          <EnlaceAlDocumento href="/legal/terminos">Leer los términos completos</EnlaceAlDocumento>
          <EnlaceAlDocumento href="/legal/privacidad">Leer la política de privacidad completa</EnlaceAlDocumento>
          <EnlaceAlDocumento href="/legal/cancelaciones">Ver la política de cancelaciones</EnlaceAlDocumento>
        </p>
      </div>
    </details>
  );
}
