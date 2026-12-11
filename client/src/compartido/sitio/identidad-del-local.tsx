import type { DatosDelLocalPublicos } from "@/compartido/club/servicios/club";
import { direccionLegible } from "@/compartido/club/utilidades/direccion-legible";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { MediosDePago } from "@/compartido/ui/medios-de-pago";

/** Quién presta el servicio: razón social, RUC y dirección, cada dato con su nombre; sin datos, dónde se configuran. */
export function IdentidadDelLocal({ local }: { local: DatosDelLocalPublicos | null }) {
  if (!local) return <span className="dato-por-configurar">Razón social, RUC y dirección: se configuran en administración</span>;
  const datos = [
    { termino: "Razón social", valor: local.razonSocial },
    { termino: "RUC", valor: local.ruc },
    { termino: "Dirección", valor: direccionLegible(local.direccion) },
  ];
  return (
    <dl className="identidad-del-local">
      {datos.map(({ termino, valor }) => (
        <div key={termino}>
          <dt>{termino}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** La identidad del local para el pie, leída del server. */
export async function IdentidadDelLocalCargada() {
  const { local } = await consultarElClub();
  return <IdentidadDelLocal local={local} />;
}

/** Los medios de pago activos en este entorno para el pie, leídos del server. */
export async function MediosDePagoCargados() {
  const { pagoConQr } = await consultarElClub();
  return <MediosDePago conQr={pagoConQr !== false} />;
}
