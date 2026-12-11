"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ListaDePestanas } from "@/compartido/ui/lista-de-pestanas";
import { IncidenciasDeCaja } from "./incidencias-de-caja";
import { PagosConBilletera } from "./pagos-con-billetera";
import { listarIncidenciasDeCaja } from "../incidencias.api";
import { SelectorDeFecha } from "@/compartido/calendario/selector-de-fecha";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { listarCierres, reabrirCaja, type Cierres } from "../api";
import { useConsulta } from "@/compartido/api/use-consulta";
import { useCorreccionesDeCaja } from "../hooks";
import { esquemaDeReapertura } from "../schemas";
import { dinero, fechaHora } from "./resumen-de-caja";

function Reapertura({ id, alGuardar, cancelar }: { id: number; alGuardar: () => void; cancelar: () => void }) {
  const formulario = useForm({ resolver: zodResolver(esquemaDeReapertura), defaultValues: { motivo: "" } });
  const { isSubmitting } = formulario.formState;
  const enviar = formulario.handleSubmit(async ({ motivo }) => {
    const respuesta = await reabrirCaja(id, motivo);
    if (respuesta.tipo === "aceptado") alGuardar();
    else if (respuesta.tipo === "rechazado" && respuesta.errores.motivo) {
      formulario.setError("motivo", { message: respuesta.errores.motivo });
    } else formulario.setError("root", { message: respuesta.mensaje });
  });
  return (
    <FormProvider {...formulario}>
      <form noValidate onSubmit={enviar} className="space-y-3">
        <CampoDeTexto nombre="motivo" etiqueta="Motivo de reapertura" />
        {formulario.formState.errors.root && <p role="alert" className="text-error">{formulario.formState.errors.root.message}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={BOTON_PRINCIPAL} disabled={isSubmitting}>Confirmar reapertura</button>
          <button type="button" className={BOTON_SECUNDARIO} disabled={isSubmitting} onClick={cancelar}>Cancelar</button>
        </div>
      </form>
    </FormProvider>
  );
}

function ConteoGuardado({ contado, esperado, observacion }: { contado: string; esperado: string; observacion: string | null }) {
  const centimos = Math.round(Number(contado) * 100);
  const diferencia = centimos - Math.round(Number(esperado) * 100);
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 tabular-nums">
      <dt>Efectivo esperado</dt><dd>{dinero(Math.round(Number(esperado) * 100))}</dd>
      <dt>Efectivo contado</dt><dd>{dinero(centimos)}</dd>
      <dt>{diferencia === 0 ? "Sin diferencia" : diferencia > 0 ? "Sobrante" : "Faltante"}</dt>
      <dd>{dinero(Math.abs(diferencia))}</dd>
      {observacion && <><dt>Observación</dt><dd className="break-words">{observacion}</dd></>}
    </dl>
  );
}

/** Desde y hasta con el calendario de La Previa; el formulario los lee por su nombre. */
function RangoDeFechas() {
  const [rango, setRango] = useState({ desde: "", hasta: "" });
  return (
    <>
      {(["desde", "hasta"] as const).map((extremo) => (
        <div key={extremo} className="grid gap-2">
          <label htmlFor={`cierres-${extremo}`}>{extremo === "desde" ? "Desde" : "Hasta"}</label>
          <SelectorDeFecha id={`cierres-${extremo}`} nombre={extremo} etiqueta={extremo === "desde" ? "Desde" : "Hasta"} valor={rango[extremo]} alCambiar={(fecha) => setRango({ ...rango, [extremo]: fecha })} opcional rango={rango} className="w-44" />
        </div>
      ))}
    </>
  );
}

function FiltrosDeCierres({ titulares, filtrar }: {
  titulares: Cierres["titulares"]; filtrar: (evento: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={filtrar} aria-label="Filtros de cierres" className={`${TARJETA} flex flex-wrap items-end gap-4`}>
      <label className="grid gap-2">Persona
        <select name="titular" className="min-h-11 rounded-lg border border-linea bg-papel px-3">
          <option value="">Todas</option>
          {titulares.map(({ id, nombre }) => <option key={id} value={id}>{nombre}</option>)}
        </select>
      </label>
      <RangoDeFechas />
      <button className={BOTON_SECUNDARIO}>Filtrar</button>
    </form>
  );
}

function CierreGuardado({ cierre, activo, activar, cancelar, alGuardar }: {
  cierre: Cierres["cierres"][number]; activo: boolean; activar: () => void;
  cancelar: () => void; alGuardar: () => void;
}) {
  return (
  <article className={`${TARJETA} space-y-4`}>
    <h2 className="text-xl font-bold">Cierre #{cierre.id} · {cierre.titular}</h2>
    <p>Cierre original · {fechaHora.format(new Date(cierre.cerradoEn))}</p>
    <ConteoGuardado contado={cierre.efectivoContado} esperado={cierre.efectivoEsperado} observacion={cierre.observacion} />
    {cierre.reaperturas.map((reapertura) => (
      <section key={reapertura.id} className="space-y-2 rounded-xl border border-linea p-4">
        <h3 className="font-bold">{reapertura.correccion ? "Corrección" : "Pendiente de corrección"}</h3>
        <p>Reabierto por {reapertura.administrador} · {fechaHora.format(new Date(reapertura.reabiertoEn))}</p>
        <p>Motivo: {reapertura.motivo}</p>
        {reapertura.correccion && <>
          <p>Corregido por {cierre.titular} · {fechaHora.format(new Date(reapertura.correccion.corregidoEn))}</p>
          <ConteoGuardado contado={reapertura.correccion.efectivoContado} esperado={cierre.efectivoEsperado} observacion={reapertura.correccion.observacion} />
        </>}
      </section>
    ))}
    {!cierre.reaperturas.some(({ correccion }) => !correccion) && (
      activo
        ? <Reapertura id={cierre.id} cancelar={cancelar} alGuardar={alGuardar} />
        : <button type="button" className={BOTON_SECUNDARIO} onClick={activar}>Reabrir caja</button>
    )}
  </article>
  );
}

function useCierresFiltrados(filtros: { titular: string; desde: string; hasta: string; pagina: number }) {
  const [titulares, setTitulares] = useState<Cierres["titulares"]>([]);
  const consultar = useCallback(async (senal: AbortSignal) => {
    const parametros = new URLSearchParams({ pagina: String(filtros.pagina) });
    for (const campo of ["titular", "desde", "hasta"] as const) {
      if (filtros[campo]) parametros.set(campo, filtros[campo]);
    }
    const respuesta = await listarCierres(`?${parametros}`, senal);
    if (!senal.aborted && respuesta.tipo === "aceptado") setTitulares(respuesta.cuerpo.titulares);
    return respuesta;
  }, [filtros]);
  const { respuesta, recargar } = useConsulta(consultar, true);
  useCorreccionesDeCaja(recargar);
  return { titulares, respuesta, recargar };
}

function Paginacion({ pagina, paginas, irA }: {
  pagina: number; paginas: number; irA: (pagina: number) => void;
}) {
  if (paginas <= 1 && pagina <= 1) return null;
  return (
    <nav aria-label="Páginas de cierres" className="flex flex-wrap items-center gap-3">
      <button className={BOTON_SECUNDARIO} disabled={pagina === 1} onClick={() => irA(pagina - 1)}>Anterior</button>
      <span>Página {pagina} de {paginas}</span>
      <button className={BOTON_SECUNDARIO} disabled={pagina >= paginas} onClick={() => irA(pagina + 1)}>Siguiente</button>
    </nav>
  );
}

function leerFiltros(evento: FormEvent<HTMLFormElement>) {
  evento.preventDefault();
  const datos = new FormData(evento.currentTarget);
  return {
    titular: String(datos.get("titular") ?? ""),
    desde: String(datos.get("desde") ?? ""),
    hasta: String(datos.get("hasta") ?? ""),
    pagina: 1,
  };
}

function CierresDeCaja() {
  const [filtros, setFiltros] = useState({ titular: "", desde: "", hasta: "", pagina: 1 });
  const [seleccion, setSeleccion] = useState<number | null>(null);
  const [aviso, setAviso] = useState("");
  const { titulares, respuesta, recargar } = useCierresFiltrados(filtros);
  function reaperturaGuardada() {
    setSeleccion(null);
    setAviso("Caja reabierta. Recepción ya puede corregirla.");
    recargar();
  }

  function filtrar(evento: FormEvent<HTMLFormElement>) {
    setSeleccion(null);
    setFiltros(leerFiltros(evento));
  }

  return (
    <div className="space-y-6">
      <FiltrosDeCierres titulares={titulares} filtrar={filtrar} />
      {aviso && <p role="status">{aviso}</p>}
      {!respuesta && <CargaDeContenido texto="Cargando los cierres…" />}
      {respuesta && respuesta.tipo !== "aceptado" && (
        <div role="alert" className="space-y-3 text-error">
          <p>{respuesta.mensaje}</p>
          {respuesta.tipo === "rechazado" && Object.entries(respuesta.errores).map(([campo, error]) => <p key={campo}>{error}</p>)}
          <button className={BOTON_SECUNDARIO} onClick={recargar}>Reintentar</button>
        </div>
      )}
      {respuesta?.tipo === "aceptado" && (
        <>
          {respuesta.cuerpo.cierres.length === 0 && <p>No hay cierres para estos filtros.</p>}
          {respuesta.cuerpo.cierres.map((cierre) => (
            <CierreGuardado key={cierre.id} cierre={cierre} activo={seleccion === cierre.id}
              activar={() => setSeleccion(cierre.id)} cancelar={() => setSeleccion(null)}
              alGuardar={reaperturaGuardada} />
          ))}
          <Paginacion pagina={filtros.pagina} paginas={respuesta.cuerpo.paginas}
            irA={(pagina) => setFiltros({ ...filtros, pagina })} />
        </>
      )}
    </div>
  );
}

type PestanaDeCaja = "cierres" | "billeteras" | "problemas";

/** Permite revisar cierres, conciliar abonos con Yape o Plin y resolver incidencias de pagos y comprobantes. */
export function CajaDeAdministracion() {
  const [activa, elegir] = useState<PestanaDeCaja>("cierres");
  const [totalIncidencias, fijarTotalIncidencias] = useState(0);

  useEffect(() => {
    const controlador = new AbortController();
    void listarIncidenciasDeCaja(controlador.signal).then((respuesta) => {
      if (!controlador.signal.aborted && respuesta.tipo === "aceptado") {
        fijarTotalIncidencias(respuesta.cuerpo.total);
      }
    });
    return () => controlador.abort();
  }, []);

  const pestanas = [
    { valor: "cierres" as const, texto: "Cierres" },
    { valor: "billeteras" as const, texto: "Pagos con billetera" },
    { valor: "problemas" as const, texto: "Con problemas", contador: totalIncidencias },
  ];

  return (
    <div className="grid gap-4">
      <ListaDePestanas etiqueta="Caja" pestanas={pestanas} activa={activa} alElegir={elegir} />
      <div role="tabpanel" id="panel-cierres" aria-labelledby="pestana-cierres" hidden={activa !== "cierres"}>
        <CierresDeCaja />
      </div>
      <div role="tabpanel" id="panel-billeteras" aria-labelledby="pestana-billeteras" hidden={activa !== "billeteras"}>
        {activa === "billeteras" && <PagosConBilletera />}
      </div>
      <div role="tabpanel" id="panel-problemas" aria-labelledby="pestana-problemas" hidden={activa !== "problemas"}>
        {activa === "problemas" && <IncidenciasDeCaja alCambiarTotal={fijarTotalIncidencias} />}
      </div>
    </div>
  );
}
