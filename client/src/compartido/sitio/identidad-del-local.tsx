import type { DatosDelLocalPublicos } from "@/compartido/club/servicios/club";
import { direccionLegible } from "@/compartido/club/utilidades/direccion-legible";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";

/** Razón social, RUC y dirección del local en una línea; sin datos, dónde se configuran. */
export function IdentidadDelLocal({ local }: { local: DatosDelLocalPublicos | null }) {
  if (!local) return <span className="dato-por-configurar">Razón social, RUC y dirección: se configuran en administración</span>;
  return <span>{`${local.razonSocial} · RUC ${local.ruc} · ${direccionLegible(local.direccion)}`}</span>;
}

/** La identidad del local para el pie, leída del server. */
export async function IdentidadDelLocalCargada() {
  const { local } = await consultarElClub();
  return <IdentidadDelLocal local={local} />;
}
