"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { RespuestaDeLaApi } from "@/compartido/api/enviar-json";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { METODOS_DE_COBRO } from "../esquemas/recepcion.schema";
import {
  cobrarMaterial, consultarMaterial, quitarEntrega, registrarEntrega,
  type CargoDeMaterial, type DetalleDeMaterial, type EntregaDeMaterial,
} from "../servicios/material-de-reserva.api";
import { mensajeDeRecepcion } from "../servicios/recepcion.api";
import { enEfectivo } from "./campos-del-cobro";
import { CAMPO_MATERIAL, DevolucionDeMaterial } from "./devolucion-de-material";

export type GestionarMaterial = (operacion: () => Promise<RespuestaDeLaApi<unknown>>) => void;

function EditarEntrega({ entrega, codigo, ejecutar }: { entrega: EntregaDeMaterial; codigo: string; ejecutar: GestionarMaterial }) {
  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    ejecutar(() => registrarEntrega(codigo, entrega.adicionalId, Number(datos.get("cantidad"))));
  }
  return (
    <form onSubmit={guardar} className="flex flex-wrap items-end gap-2">
      <label className="grid flex-1 gap-1 font-semibold">
        {entrega.nombre}
        <input aria-label={`Cantidad entregada de ${entrega.nombre}`} className={CAMPO_MATERIAL} name="cantidad" type="number" min={1} max={99} required defaultValue={entrega.cantidadEntregada} />
      </label>
      <button className={BOTON_SECUNDARIO} type="submit">Corregir cantidad</button>
      <button className={BOTON_SECUNDARIO} type="button" aria-label={`Retirar ${entrega.nombre}`} onClick={() => ejecutar(() => quitarEntrega(codigo, entrega.adicionalId))}>Retirar</button>
    </form>
  );
}

function Entregas({ detalle, ejecutar }: { detalle: DetalleDeMaterial; ejecutar: GestionarMaterial }) {
  const { codigo, entregas, catalogoActivo, pedidos } = detalle;
  const opciones = catalogoActivo.filter(({ id }) => !entregas.some(({ adicionalId }) => adicionalId === id));
  function agregar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    ejecutar(() => registrarEntrega(codigo, Number(datos.get("adicional")), Number(datos.get("cantidad"))));
  }
  return (
    <section aria-labelledby="entrega-material" className={`${TARJETA} grid gap-4`}>
      <h3 id="entrega-material" className="text-xl font-bold text-cancha">Entrega</h3>
      {entregas.map((entrega) => <EditarEntrega key={`${entrega.adicionalId}-${entrega.cantidadEntregada}`} codigo={codigo} entrega={entrega} ejecutar={ejecutar} />)}
      {opciones.length > 0 && (
        <form key={opciones.map(({ id }) => id).join(",")} onSubmit={agregar} className="grid items-end gap-3 sm:grid-cols-[1fr_auto_auto]">
          <label className="grid gap-1 font-semibold">
            Material a entregar
            <select name="adicional" required className={CAMPO_MATERIAL} defaultValue="">
              <option value="" disabled>Elige un material</option>
              {opciones.map(({ id, nombre }) => <option key={id} value={id}>{nombre}{pedidos.includes(id) ? " · Solicitado" : ""}</option>)}
            </select>
          </label>
          <label className="grid gap-1 font-semibold">
            Cantidad
            <input name="cantidad" required type="number" min={1} max={99} defaultValue={1} className={CAMPO_MATERIAL} />
          </label>
          <button type="submit" className={BOTON_PRINCIPAL}>Registrar entrega</button>
        </form>
      )}
      {!opciones.length && !entregas.length && <p>El catálogo no tiene materiales activos.</p>}
    </section>
  );
}

function Cobro({ codigo, cargo, ejecutar }: { codigo: string; cargo: CargoDeMaterial; ejecutar: GestionarMaterial }) {
  const [metodo, fijarMetodo] = useState<keyof typeof METODOS_DE_COBRO | "">("");
  const electronico = metodo === "YAPE" || metodo === "PLIN";
  // En efectivo, el cargo va a 10 céntimos hacia abajo, como lo cobra el server.
  const efectivo = metodo === "EFECTIVO" ? enEfectivo({ monto: cargo.total, sentido: "COBRO" }) : { monto: cargo.total };
  function pagar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!metodo) return;
    const operacion = new FormData(evento.currentTarget).get("operacion");
    ejecutar(() => cobrarMaterial(codigo, efectivo.monto, metodo, typeof operacion === "string" ? operacion : undefined));
  }
  return (
    <form onSubmit={pagar} className="grid gap-3">
      <label className="grid gap-1 font-semibold">
        Método de pago
        <select required className={CAMPO_MATERIAL} value={metodo} onChange={(evento) => fijarMetodo(evento.target.value as typeof metodo)}>
          <option value="" disabled>Elige un método</option>
          {Object.entries(METODOS_DE_COBRO).map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
        </select>
      </label>
      {electronico && (
        <label className="grid gap-1 font-semibold">
          Número de operación
          <input name="operacion" className={CAMPO_MATERIAL} required maxLength={120} autoComplete="off" />
        </label>
      )}
      <p role="status" className="text-sm font-medium text-botella empty:hidden">{efectivo.aviso}</p>
      <button type="submit" className={`${BOTON_PRINCIPAL} justify-self-start`}>Registrar cobro</button>
    </form>
  );
}

function Resultado({ detalle, ejecutar }: { detalle: DetalleDeMaterial; ejecutar: GestionarMaterial }) {
  const { codigo, cargo } = detalle;
  if (!cargo) return <p>La reserva debe estar en juego para gestionar el material.</p>;
  const estado = {
    SIN_CARGO: "Devolución sin cargo",
    PENDIENTE: cargo.decisionDelCargo === "RECHAZADO" ? "Cargo pendiente · Rechazado por el cliente" : "Cargo pendiente · Aceptado por el cliente",
    COBRADO: "Cargo de material cobrado",
  }[cargo.estadoDelCargo];
  return (
    <section className={`${TARJETA} grid gap-3`}>
      <h3 className="text-xl font-bold text-cancha">{estado}</h3>
      <p>Total del cargo por material <strong>{enSoles(cargo.total)}</strong></p>
      {cargo.decisionDelCargo === "RECHAZADO" && (
        <Link href="/libro-de-reclamaciones" className={`${BOTON_SECUNDARIO} justify-self-start`}>Abrir Libro de Reclamaciones</Link>
      )}
      {cargo.estadoDelCargo === "PENDIENTE" && cargo.decisionDelCargo === "ACEPTADO" && <Cobro codigo={codigo} cargo={cargo} ejecutar={ejecutar} />}
    </section>
  );
}

export function MaterialDeReserva({ codigo }: { codigo: string }) {
  const [detalle, fijarDetalle] = useState<DetalleDeMaterial>();
  const [error, fijarError] = useState("");
  const [ocupado, fijarOcupado] = useState(false);

  useEffect(() => {
    const solicitud = new AbortController();
    void consultarMaterial(codigo, solicitud.signal).then((respuesta) => {
      if (solicitud.signal.aborted) return;
      if (respuesta.tipo === "aceptado") fijarDetalle(respuesta.cuerpo);
      else fijarError(mensajeDeRecepcion(respuesta));
    });
    return () => solicitud.abort();
  }, [codigo]);

  const ejecutar: GestionarMaterial = async (operacion) => {
    fijarError("");
    fijarOcupado(true);
    try {
      const resultado = await operacion();
      if (resultado.tipo !== "aceptado") fijarError(mensajeDeRecepcion(resultado));
      if (resultado.tipo === "aceptado" || (resultado.tipo === "rechazado" && resultado.estado === 409)) {
        const consulta = await consultarMaterial(codigo);
        if (consulta.tipo === "aceptado") fijarDetalle(consulta.cuerpo);
        else if (resultado.tipo === "aceptado") fijarError(mensajeDeRecepcion(consulta));
      }
    } finally {
      fijarOcupado(false);
    }
  };

  if (!detalle) return error ? <p role="alert" className="text-error">{error}</p> : <CargaDeContenido texto="Consultando el material de la reserva…" />;
  return (
    <div className="grid gap-4">
      <h2 className="font-titular text-2xl font-bold text-cancha">Reserva {codigo}</h2>
      {error && <p role="alert" className="font-semibold text-error">{error}</p>}
      <fieldset aria-label="Gestión de material" disabled={ocupado} aria-busy={ocupado} className="grid min-w-0 gap-4">
        {detalle.puedeEditar ? (
          <>
            <Entregas detalle={detalle} ejecutar={ejecutar} />
            <DevolucionDeMaterial codigo={codigo} entregas={detalle.entregas} ejecutar={ejecutar} />
          </>
        ) : <Resultado detalle={detalle} ejecutar={ejecutar} />}
      </fieldset>
    </div>
  );
}
