"use client";

import { useState } from "react";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { cerrarCaja, consultarCaja, corregirCaja, type Pendiente } from "../api";
import { useConsulta } from "@/compartido/api/use-consulta";
import { FormularioDeCierre } from "./formulario-de-cierre";
import { fechaHora, ResumenDeCaja } from "./resumen-de-caja";

function CorreccionPendiente({ abierta, volver, alGuardar }: {
  abierta: Pendiente; volver: () => void; alGuardar: () => void;
}) {
  return (
    <section className="space-y-4">
      <button type="button" className={BOTON_SECUNDARIO} onClick={volver}>Volver a mi caja actual</button>
      <h2 className="text-xl font-bold">Cierre #{abierta.cierreId} · {fechaHora.format(new Date(abierta.cerradoEn))}</h2>
      <p>Motivo de reapertura: {abierta.motivo}</p>
      <ResumenDeCaja resumen={abierta} />
      <FormularioDeCierre esperado={abierta.efectivoEsperado} correccion
        inicial={{ efectivoContado: abierta.efectivoContado, observacion: abierta.observacion ?? "" }}
        guardar={(datos) => corregirCaja(abierta.id, datos)} alGuardar={alGuardar} />
    </section>
  );
}

export function CajaDeRecepcion() {
  const { respuesta, recargar } = useConsulta(consultarCaja);
  const [aviso, setAviso] = useState("");
  const [seleccion, setSeleccion] = useState<number | null>(null);
  const guardado = (mensaje: string) => {
    setAviso(mensaje);
    setSeleccion(null);
    recargar();
  };

  if (!respuesta) return <CargaDeContenido texto="Cargando la caja…" />;
  if (respuesta.tipo !== "aceptado") return (
    <div className="space-y-3"><p role="alert">{respuesta.mensaje}</p><button className={BOTON_SECUNDARIO} onClick={recargar}>Reintentar</button></div>
  );

  const caja = respuesta.cuerpo;
  const abierta = caja.pendientes.find(({ id }) => id === seleccion);

  return (
    <div className="space-y-6">
      {aviso && <p role="status">{aviso}</p>}
      {caja.pendientes.length > 0 && (
        <section aria-label="Cierres reabiertos" className="space-y-3">
          <h2 className="text-xl font-bold">Cierres reabiertos</h2>
          <div className="flex flex-wrap gap-2">
            {caja.pendientes.map(({ id, cierreId }) => (
              <button type="button" key={id} className={BOTON_SECUNDARIO} aria-pressed={seleccion === id}
                onClick={() => setSeleccion(id)}>Corregir cierre #{cierreId}</button>
            ))}
          </div>
        </section>
      )}
      {abierta ? (
        <CorreccionPendiente key={abierta.id} abierta={abierta} volver={() => setSeleccion(null)}
          alGuardar={() => guardado("Corrección guardada.")} />
      ) : (
        <>
          <button type="button" className={BOTON_SECUNDARIO} onClick={recargar}>Actualizar resumen</button>
          <ResumenDeCaja resumen={caja} />
          <FormularioDeCierre key={caja.version} esperado={caja.efectivoEsperado}
            guardar={(datos) => cerrarCaja({ ...datos, version: caja.version })}
            alGuardar={() => guardado("Caja cerrada.")} />
        </>
      )}
    </div>
  );
}
