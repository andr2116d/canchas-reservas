import type { DatosDelLocalPublicos } from "@/compartido/club/servicios/club";
import { direccionLegible } from "@/compartido/club/utilidades/direccion-legible";
import { DatoPendiente } from "./dato-pendiente";

type Local = { local: DatosDelLocalPublicos | null };

/** Quién presta el servicio: razón social, RUC y domicilio, o que se configura en administración. */
export function QuienPresta({ local }: Local) {
  if (!local) return <>La razón social, el RUC y la dirección del local: <DatoPendiente />.</>;
  return <>{`El servicio lo presta ${local.razonSocial}, con RUC ${local.ruc} y domicilio en ${direccionLegible(local.direccion)}.`}</>;
}

/** El correo de atención como enlace para escribir, o que se configura en administración. */
export function CorreoDeAtencion({ local }: Local) {
  if (!local) return <DatoPendiente />;
  return <a href={`mailto:${local.correo}`}>{local.correo}</a>;
}
