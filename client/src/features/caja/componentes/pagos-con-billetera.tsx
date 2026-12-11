"use client";

import { useCallback, useState, type FormEvent } from "react";
import { useConsulta } from "@/compartido/api/use-consulta";
import { SelectorDeFecha } from "@/compartido/calendario/selector-de-fecha";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { listarPagosConBilletera, rutaDeEvidenciaDePago, type EstadoDeRevision, type PagoConBilletera } from "../pagos-digitales.api";
import { RevisarPagoConBilletera } from "./revisar-pago-con-billetera";
import { fechaHora } from "./resumen-de-caja";

const ESTADOS: Record<EstadoDeRevision, string> = {
  PENDIENTE: "Pendiente de revisión",
  VERIFICADO: "Verificado",
  OBSERVADO: "Observado",
};
const FILTRO_INICIAL = { estado: "PENDIENTE", desde: "", hasta: "", pagina: 1 };

function FiltrosDePagos({ alFiltrar }: { alFiltrar: (filtros: typeof FILTRO_INICIAL) => void }) {
  const [rango, fijarRango] = useState({ desde: "", hasta: "" });
  function filtrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    alFiltrar({ ...rango, estado: String(datos.get("estado") ?? ""), pagina: 1 });
  }
  return (
    <form onSubmit={filtrar} className="flex flex-wrap items-end gap-3" aria-label="Filtros de pagos con billetera">
      <label className="grid gap-1 text-sm font-semibold">Estado
        <select defaultValue={FILTRO_INICIAL.estado} name="estado" className="min-h-11 rounded-lg border border-linea bg-papel px-3">
          <option value="">Todos</option>
          {Object.entries(ESTADOS).map(([estado, texto]) => <option key={estado} value={estado}>{texto}</option>)}
        </select>
      </label>
      {(["desde", "hasta"] as const).map((extremo) => {
        const id = `billetera-${extremo}`;
        const etiqueta = extremo === "desde" ? "Desde" : "Hasta";
        return (
          <div key={extremo} className="grid gap-1 text-sm font-semibold">
            <label htmlFor={id}>{etiqueta}</label>
            <SelectorDeFecha id={id} etiqueta={etiqueta} valor={rango[extremo]}
              alCambiar={(fecha) => fijarRango({ ...rango, [extremo]: fecha })} opcional rango={rango} className="w-44 max-w-full" />
          </div>
        );
      })}
      <button className={BOTON_SECUNDARIO}>Filtrar pagos</button>
    </form>
  );
}

function FilaDePago({ pago, revisar }: { pago: PagoConBilletera; revisar: () => void }) {
  const { codigoReserva, cancha, metodo, monto, numeroOperacion, registradoPor, registradoEn } = pago;
  return (
    <li className="grid gap-3 border-t border-linea py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0 break-words text-sm">
        <p className="font-bold text-tinta">{metodo === "YAPE" ? "Yape" : "Plin"} · {enSoles(monto)} · {ESTADOS[pago.estadoDeVerificacion]}</p>
        <p>Operación {numeroOperacion ?? "sin número"} · Reserva {codigoReserva} · {cancha}</p>
        <p className="text-grava">{pago.cliente} · {fechaHora.format(new Date(registradoEn))} · Registró {registradoPor}</p>
        {pago.verificadoPor && <p className="text-grava">Revisó {pago.verificadoPor}</p>}
        {pago.observacionDeVerificacion && <p className="mt-1 text-tinta">{pago.observacionDeVerificacion}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {pago.tieneEvidencia ? (
          <a href={rutaDeEvidenciaDePago(pago.id)} target="_blank" rel="noopener noreferrer" className={BOTON_SECUNDARIO}
            aria-label={`Ver foto del pago ${numeroOperacion ?? codigoReserva} (otra pestaña)`}>Ver foto</a>
        ) : <span className="text-sm text-grava">Sin foto adjunta</span>}
        <button type="button" onClick={revisar} className={BOTON_SECUNDARIO}>Revisar pago</button>
      </div>
    </li>
  );
}

/** Revisión de pagos con billetera desde Caja de administración. */
export function PagosConBilletera() {
  const [filtros, fijarFiltros] = useState(FILTRO_INICIAL);
  const [seleccion, elegir] = useState<PagoConBilletera>();
  const [aviso, avisar] = useState("");
  const consultar = useCallback((senal: AbortSignal) => {
    const parametros = new URLSearchParams({ pagina: String(filtros.pagina) });
    for (const campo of ["estado", "desde", "hasta"] as const) {
      if (filtros[campo]) parametros.set(campo, filtros[campo]);
    }
    return listarPagosConBilletera(parametros, senal);
  }, [filtros]);
  const { respuesta, recargar } = useConsulta(consultar);
  const lista = respuesta?.tipo === "aceptado" ? respuesta.cuerpo : undefined;
  function revisionGuardada() {
    elegir(undefined);
    avisar("Revisión guardada.");
    if (filtros.pagina > 1 && lista?.pagos.length === 1) fijarFiltros({ ...filtros, pagina: filtros.pagina - 1 });
    else recargar();
  }

  return (
    <section className={`${TARJETA} grid gap-4`} aria-label="Pagos con billetera">
      <FiltrosDePagos alFiltrar={(nuevos) => { avisar(""); fijarFiltros(nuevos); }} />
      <p className="text-sm text-botella empty:hidden" role="status">{aviso}</p>
      {!respuesta && <CargaDeContenido texto="Cargando pagos con billetera…" />}
      {respuesta && respuesta.tipo !== "aceptado" && <ErrorGeneral mensaje={respuesta.tipo === "rechazado" ? Object.values(respuesta.errores)[0] ?? respuesta.mensaje : respuesta.mensaje} />}
      {lista && (
        <>
          <p className="text-sm text-grava tabular-nums">{lista.resumen.pendientes} por revisar · {lista.resumen.verificados} con verificación · {lista.resumen.observados} con observación</p>
          {lista.pagos.length ? <ul>{lista.pagos.map((pago) => <FilaDePago key={pago.id} pago={pago} revisar={() => elegir(pago)} />)}</ul>
            : <p>No hay pagos para estos filtros.</p>}
          {(lista.paginas > 1 || lista.pagina > 1) && (
            <nav aria-label="Páginas de pagos" className="flex flex-wrap items-center gap-2">
              <button className={BOTON_SECUNDARIO} disabled={lista.pagina <= 1} onClick={() => fijarFiltros({ ...filtros, pagina: lista.pagina - 1 })}>Anterior</button>
              <span>Página {lista.pagina} de {lista.paginas}</span>
              <button className={BOTON_SECUNDARIO} disabled={lista.pagina >= lista.paginas} onClick={() => fijarFiltros({ ...filtros, pagina: lista.pagina + 1 })}>Siguiente</button>
            </nav>
          )}
        </>
      )}
      {seleccion && <RevisarPagoConBilletera pago={seleccion} cerrar={() => elegir(undefined)} alGuardar={revisionGuardada} />}
    </section>
  );
}
