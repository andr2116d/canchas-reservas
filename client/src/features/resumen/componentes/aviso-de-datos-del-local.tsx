import Link from "next/link";
import { TARJETA } from "@/compartido/ui/estilos";

/** Mientras falten los datos del local, el Resumen recuerda completarlos: los pide la ley (Ley 29571, art. 2). */
export function AvisoDeDatosDelLocal({ hayDatos }: { hayDatos: boolean }) {
  if (hayDatos) return null;
  return (
    <section aria-labelledby="faltan-datos-del-local" className={`${TARJETA} flex flex-col gap-2 border-l-4 border-l-[#c98a1b] md:max-w-xl`}>
      <h2 id="faltan-datos-del-local" className="font-titular text-2xl leading-none font-black text-tinta">Faltan los datos del local</h2>
      <p className="text-sm text-grava">Sin razón social, RUC, dirección, teléfono y correo, la web dice «se configura en administración» en el pie, el contacto, las páginas legales y el Libro de Reclamaciones.</p>
      <Link href="/administracion/datos-del-local" className="w-fit text-sm font-bold text-botella underline decoration-botella/30 underline-offset-4 hover:decoration-botella">Completar los datos del local</Link>
    </section>
  );
}
