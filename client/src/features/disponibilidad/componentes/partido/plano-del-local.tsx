"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import type { Caracteristica } from "@/compartido/canchas/caracteristicas";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { direccionDeLaEleccion } from "@/compartido/sitio/direccion-de-reservar";
import type { CanchaDelMapa, EstadoDelTurno, TipoDelMapa } from "../../servicios/disponibilidad";
import { TEXTO_DEL_ESTADO } from "../../utilidades/textos-del-mapa";
import { canchasALaHora } from "../../utilidades/turnos-por-hora";
import { usePartido } from "./contexto-del-partido";

type Detalles = Partial<Record<number, Caracteristica[]>>;

/** Cuántas canchas por fila: el plano queda más ancho que alto, con 4 canchas o con 50. */
const columnasPara = (cantidad: number) => Math.max(1, Math.min(cantidad, Math.ceil(Math.sqrt(cantidad * 2))));

function nombreConDetalles(cancha: CanchaDelMapa, detalles: Detalles): string {
  const partes = [cancha.nombre];
  if (detalles[cancha.id]?.includes("TECHADA")) partes.push("techada");
  if (!cancha.tieneIluminacion) partes.push("solo de día");
  return partes.join(", ");
}

interface CanchaEnElPlano {
  cancha: CanchaDelMapa;
  estado: EstadoDelTurno | "OTRO_TIPO" | "SIN_HORA";
}

/** Lo que dice de una cancha quien usa lector de pantalla: su nombre, sus detalles y su estado. */
function etiquetaDe({ cancha, estado }: CanchaEnElPlano, tipo: TipoDelMapa, detalles: Detalles, desde?: string): string {
  if (estado === "OTRO_TIPO") return `${cancha.nombre}: ${NOMBRE_DEL_TIPO[tipo.tipo].toLowerCase()}`;
  if (estado === "SIN_HORA") return nombreConDetalles(cancha, detalles);
  return `${nombreConDetalles(cancha, detalles)}: ${TEXTO_DEL_ESTADO[estado].toLowerCase()} a las ${desde}`;
}

function Cancha({ item, desde, tipo, detalles }: { item: CanchaEnElPlano; desde?: string; tipo: TipoDelMapa; detalles: Detalles }) {
  const { mapa } = usePartido();
  const { cancha, estado } = item;
  const nombre = <span className="plano-del-local__nombre">{cancha.nombre}</span>;
  if (estado === "DISPONIBLE" && desde && mapa) {
    const direccion = direccionDeLaEleccion({ fecha: mapa.fecha, tipo: tipo.tipo, desde, canchaId: cancha.id });
    return <Link href={direccion} data-estado={estado} aria-label={`${nombreConDetalles(cancha, detalles)}: libre a las ${desde}. Reservarla`} className="plano-del-local__cancha">{nombre}</Link>;
  }
  return <span role="img" data-estado={estado} aria-label={etiquetaDe(item, tipo, detalles, desde)} className="plano-del-local__cancha">{nombre}</span>;
}

function Pabellon({ tipo, detalles }: { tipo: TipoDelMapa; detalles: Detalles }) {
  const { tipo: elegido, hora } = usePartido();
  const esElegido = tipo.tipo === elegido?.tipo;
  const items: CanchaEnElPlano[] = !esElegido ? tipo.canchas.map((cancha) => ({ cancha, estado: "OTRO_TIPO" })) : hora ? canchasALaHora(tipo, hora.desde) : tipo.canchas.map((cancha) => ({ cancha, estado: "SIN_HORA" }));
  const estilo = { "--columnas": columnasPara(tipo.canchas.length), "--columnas-celular": Math.min(columnasPara(tipo.canchas.length), 3) } as CSSProperties;
  return (
    <li className="plano-del-local__pabellon" data-tipo={tipo.tipo} data-elegido={esElegido ? "" : undefined} style={estilo}>
      <p className="plano-del-local__rotulo">{NOMBRE_DEL_TIPO[tipo.tipo]}</p>
      <ul className="plano-del-local__canchas">
        {items.map((item) => <li key={item.cancha.id}><Cancha item={item} desde={esElegido ? hora?.desde : undefined} tipo={tipo} detalles={detalles} /></li>)}
      </ul>
    </li>
  );
}

const canchasEnPalabras = (n: number) => (n === 1 ? "1 cancha" : `${n} canchas`);

/** Cuántas quedan libres de cada tamaño a la hora elegida; tocar otro tamaño lo elige, también en el panel. */
function Conteo() {
  const { mapa, tipo: elegido, hora, elegirTipo } = usePartido();
  return (
    <ul className="flex flex-col gap-2">
      {mapa?.tipos.filter((t) => t.canchas.length > 0).map((t) => {
        const esElegido = t.tipo === elegido?.tipo;
        const libres = esElegido && hora ? canchasALaHora(t, hora.desde).filter((c) => c.estado === "DISPONIBLE").length : undefined;
        const nombre = NOMBRE_DEL_TIPO[t.tipo].toLowerCase();
        const texto = libres === undefined ? `${canchasEnPalabras(t.canchas.length)} de ${nombre}` : `${libres} de ${t.canchas.length} canchas de ${nombre} libres a las ${hora?.desde}`;
        return <li key={t.tipo}><button type="button" aria-pressed={esElegido} onClick={() => elegirTipo(t.tipo)} className="plano-del-local__conteo">{texto}</button></li>;
      })}
    </ul>
  );
}

/**
 * El local visto desde arriba: cada cancha en su sitio, por tamaño, iluminada si está libre a la hora
 * elegida en el panel de la foto. El tamaño elegido va adelante y en grande; una libre lleva a
 * reservarla. El orden es por nombre, no el del local.
 */
export function PlanoDelLocal({ caracteristicas }: { caracteristicas: Detalles }) {
  const { mapa } = usePartido();
  if (!mapa) return null;
  const tipos = mapa.tipos.filter((t) => t.canchas.length > 0);
  if (tipos.length === 0) return <p className="text-tiza/80">Pronto publicaremos nuestras canchas.</p>;
  const muchas = tipos.reduce((suma, t) => suma + t.canchas.length, 0) > 16;
  return (
    <div className="plano-del-local">
      <div className="flex flex-col gap-4">
        <Conteo />
        <ul aria-label="Qué significa cada color" className="plano-del-local__leyenda">
          {(["DISPONIBLE", "OCUPADO", "PENDIENTE", "MANTENIMIENTO", "SIN_LUZ"] as const).map((estado) => (
            <li key={estado}><span aria-hidden="true" data-estado={estado} className="plano-del-local__muestra" />{estado === "PENDIENTE" ? "Separada, esperando el pago" : TEXTO_DEL_ESTADO[estado]}</li>
          ))}
        </ul>
      </div>
      <div className="plano-del-local__escena">
        <ul aria-label="Canchas del local, vistas desde arriba" data-muchas={muchas ? "" : undefined} className="plano-del-local__terreno">
          {tipos.map((tipo) => <Pabellon key={tipo.tipo} tipo={tipo} detalles={caracteristicas} />)}
        </ul>
      </div>
    </div>
  );
}
