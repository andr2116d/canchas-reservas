import { accionesPermitidas } from './acciones-de-la-agenda';

describe('accionesPermitidas', () => {
  it('una confirmada admite check-in, ausente, quitar turnos, cancelar y reubicar', () => {
    expect(accionesPermitidas('CONFIRMADA')).toEqual([
      'CHECK_IN',
      'MARCAR_AUSENTE',
      'QUITAR_TURNOS',
      'CANCELAR',
      'REUBICAR',
    ]);
  });

  it('una pendiente de pago solo se cancela o se reubica', () => {
    expect(accionesPermitidas('PENDIENTE_DE_PAGO')).toEqual([
      'CANCELAR',
      'REUBICAR',
    ]);
  });

  it('una en juego se gestiona, quita turnos, continúa, se finaliza o se reubica', () => {
    expect(accionesPermitidas('EN_JUEGO')).toEqual([
      'GESTIONAR_MATERIAL',
      'QUITAR_TURNOS',
      'CONTINUAR_TURNO',
      'FINALIZAR',
      'REUBICAR',
    ]);
  });

  it('una expirada no admite ninguna acción', () => {
    expect(accionesPermitidas('EXPIRADA')).toEqual([]);
  });

  it('una pendiente de validación espera el resultado del pago antes de cualquier acción', () => {
    expect(accionesPermitidas('PENDIENTE_DE_VALIDACION')).toEqual([]);
  });
});

describe('accionesPermitidas de una ausente', () => {
  it('solo admite corregir la ausencia, que la agenda ofrece a administración', () => {
    expect(accionesPermitidas('AUSENTE')).toEqual(['CORREGIR_AUSENCIA']);
  });
});
