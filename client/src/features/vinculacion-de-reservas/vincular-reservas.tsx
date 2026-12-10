"use client";

import Link from "next/link";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { ACCION_DE_VINCULACION, FormulariosDelCodigo } from "./formularios-del-codigo";
import { MIS_RESERVAS } from "./rutas-de-vinculacion";
import { useVincularReservas } from "./use-vincular-reservas";

export function VincularReservas() {
  const flujo = useVincularReservas();
  if (flujo.estado?.estado === "VINCULADA") return (
    <section className="grid gap-3 rounded-2xl bg-tiza p-5 text-cancha">
      <p role="status">Tus reservas anteriores están vinculadas.</p>
      <Link className="w-fit font-bold underline" href={MIS_RESERVAS}>Ver mis reservas</Link>
    </section>
  );
  return (
    <section className="grid max-w-xl gap-5 rounded-2xl bg-tiza p-5 text-cancha">
      {flujo.estado?.estado === "POR_CODIGO" && <FormulariosDelCodigo {...flujo} estado={flujo.estado} />}
      {flujo.estado && (
        <div className="grid gap-3">
          {flujo.clave ? (
            <>
              <p>En recepción, muestra esta clave y tu documento físico. La clave vence en 30 minutos.</p>
              <output className="font-mono font-bold tracking-wide">{flujo.clave}</output>
            </>
          ) : (
            <>
              <p>Para proteger tu historial, recepción comprueba tu documento físico.</p>
              <button type="button" className={ACCION_DE_VINCULACION} disabled={flujo.enviando} onClick={flujo.abrir}>
                Generar clave para recepción
              </button>
            </>
          )}
        </div>
      )}
      <button className="w-fit underline" type="button" disabled={flujo.enviando} onClick={flujo.actualizar}>
        Actualizar estado
      </button>
      {flujo.enviando && <p role="status">Un momento…</p>}
      <ErrorGeneral mensaje={flujo.error} />
      <Link href="/legal/privacidad#reservas-anteriores" target="_blank" rel="noopener noreferrer" className="w-fit text-sm underline">
        Cómo cuidamos tus datos al vincular
      </Link>
    </section>
  );
}
