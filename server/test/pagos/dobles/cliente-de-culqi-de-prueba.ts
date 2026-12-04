import type {
  ClienteDeCulqi,
  RespuestaDeCulqi,
} from '../../../src/modulos/pagos/infraestructura/pasarela/culqi/cliente-de-culqi';

export type PedidoACulqi = {
  metodo: 'POST' | 'GET';
  ruta: string;
  cuerpo?: Record<string, unknown>;
};

/** Un cliente de Culqi que responde por ruta y anota cada pedido. */
export function unClienteDeCulqi(
  responder: (pedido: PedidoACulqi) => RespuestaDeCulqi | Error,
) {
  const pedidos: PedidoACulqi[] = [];
  const atender = (pedido: PedidoACulqi) => {
    pedidos.push(pedido);
    const respuesta = responder(pedido);
    return respuesta instanceof Error
      ? Promise.reject(respuesta)
      : Promise.resolve(respuesta);
  };
  const cliente = {
    enviar: (ruta: string, cuerpo: Record<string, unknown>) =>
      atender({ metodo: 'POST', ruta, cuerpo }),
    leer: (ruta: string) => atender({ metodo: 'GET', ruta }),
  } as unknown as ClienteDeCulqi;
  return { cliente, pedidos };
}

/** Un cargo aprobado de S/ 30 del intento 12 de la reserva 7K3Q9X. */
export const unCargo = (cambios: Record<string, unknown> = {}) => ({
  object: 'charge',
  id: 'chr_test_HAoMm9JRz0AOt4GI',
  amount: 3000,
  outcome: { type: 'venta_exitosa', code: 'AUT0000' },
  metadata: { intento_id: '12', reserva: '7K3Q9X' },
  ...cambios,
});
export const CARGO_APROBADO = { estado: 201, cuerpo: unCargo() };
