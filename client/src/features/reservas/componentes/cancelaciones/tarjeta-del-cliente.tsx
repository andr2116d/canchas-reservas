import type { ReactNode } from "react";
import { enlaceDeTelefono, telefonoLegible } from "@/compartido/club/utilidades/telefonos";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import type { ClienteParaLlamar } from "../../servicios/cancelaciones";

/** Una reserva por atender, encabezada por el cliente y su celular para llamarlo. */
export function TarjetaDelCliente({ codigo, cliente, children }: { codigo: string; cliente: ClienteParaLlamar; children: ReactNode }) {
  return (
    <article aria-label={`Reserva ${codigo}, ${cliente.nombre}`} className="flex flex-col gap-3 rounded-2xl border border-white/80 bg-papel/90 p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-bold text-tinta">{cliente.nombre}</p>
        {cliente.celular && <a href={enlaceDeTelefono(cliente.celular)} className="inline-block py-0.5 text-sm font-semibold text-botella underline-offset-4 hover:underline">{telefonoLegible(cliente.celular)}</a>}
      </div>
      {children}
    </article>
  );
}

/** Lo que va en lugar de la lista mientras carga, si falló o si está vacía; nada si hay que mostrarla. */
export function avisoEnLugarDeLaLista(lista: unknown[] | undefined, error: string | undefined, textos: { carga: string; vacia: string }): ReactNode {
  if (!lista && error) return <p role="alert" className="rounded-lg bg-error-fondo px-4 py-3 text-sm text-error">{error}</p>;
  if (!lista) return <CargaDeContenido texto={textos.carga} />;
  if (lista.length === 0) return <p className="text-grava">{textos.vacia}</p>;
  return null;
}
