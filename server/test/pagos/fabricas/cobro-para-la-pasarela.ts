import { Monto } from '../../../src/compartido/dominio/monto.value-object';
import type { CobroParaLaPasarela } from '../../../src/modulos/pagos/aplicacion/pasarela-de-pagos.port';

/** Un cobro de S/ 30 con tarjeta de la reserva 7K3Q9X, con el token indicado. */
export const unCobroParaLaPasarela = (
  cambios: Partial<CobroParaLaPasarela> = {},
): CobroParaLaPasarela => ({
  intentoId: 12,
  codigoDeReserva: '7K3Q9X',
  monto: Monto.crear('30'),
  medio: 'TARJETA',
  token: 'tkn_test_1',
  pagador: {
    correo: 'ana@correo.pe',
    nombres: 'Ana',
    apellidos: 'Ríos',
    celular: '987654321',
  },
  dispositivo: null,
  ...cambios,
});
