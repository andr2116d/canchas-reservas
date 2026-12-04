import { Ruc } from '../../../compartido/dominio/ruc.value-object';
import { leerTextoDelLocal } from '../../../compartido/dominio/texto-del-local';

/** Lo que pide quien paga para que su comprobante sea una factura a una empresa. */
export interface EntradaDeFactura {
  ruc: string;
  razonSocial: string;
  direccion?: string;
}

export interface FacturaPedida {
  ruc: string;
  razonSocial: string;
  direccion: string | null;
}

/** Cada dato de la factura con su regla, para reunirlos con los demás errores del pago. */
export function reglasDeLaFactura(entrada: EntradaDeFactura) {
  return {
    facturaRuc: () => Ruc.crear(entrada.ruc).numero,
    facturaRazonSocial: () =>
      leerTextoDelLocal(entrada.razonSocial, {
        nombre: 'la razón social',
        minimo: 3,
        maximo: 150,
        signos: '.,&-()/',
      }),
    facturaDireccion: () =>
      entrada.direccion?.trim()
        ? leerTextoDelLocal(entrada.direccion, {
            nombre: 'la dirección fiscal',
            minimo: 5,
            maximo: 150,
            signos: '.,#°º-/',
          })
        : null,
  };
}
