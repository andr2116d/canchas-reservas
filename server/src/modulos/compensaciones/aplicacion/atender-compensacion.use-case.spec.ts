import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import {
  AvisosDeCompensacionDePrueba,
  CompensacionesDePrueba,
} from '../../../../test/compensaciones/dobles/compensaciones-de-prueba';
import { CompensacionNoEncontradaError } from '../dominio/compensacion-no-encontrada.error';
import {
  ConsultarCompensacionesUseCase,
  HabilitarCreditoUseCase,
  RegistrarDevolucionUseCase,
} from './atender-compensacion.use-case';

const RECEPCION = 3;
const TITULAR = 7;

function unaCompensacion(codigo: string, forma: 'DINERO' | 'CREDITO') {
  return {
    codigo,
    titularId: TITULAR,
    cliente: { nombre: 'Lucía Torres', celular: '987654321' },
    cancha: 'Cancha 1',
    inicio: new Date('2026-12-05T00:00:00Z'),
    fin: new Date('2026-12-05T01:00:00Z'),
    motivo: 'A_PEDIDO_DEL_CLIENTE' as const,
    canceladaEn: new Date('2026-12-01T15:00:00Z'),
    metodoDelPago: 'YAPE' as const,
    forma,
    importe: Monto.crear('40.00'),
    entregado: Monto.desdeCentimos(0),
    creditoHabilitado: false,
    entregas: [],
  };
}

function preparar(ahora = new Date('2026-12-02T15:00:00Z')) {
  const registro = new CompensacionesDePrueba([
    unaCompensacion('DNR234', 'DINERO'),
    unaCompensacion('CRD234', 'CREDITO'),
  ]);
  const avisos = new AvisosDeCompensacionDePrueba();
  const reloj = new RelojDePrueba(ahora);
  return {
    registro,
    avisos,
    consultar: new ConsultarCompensacionesUseCase(registro, reloj),
    devolver: new RegistrarDevolucionUseCase(registro, avisos, reloj),
    acreditar: new HabilitarCreditoUseCase(registro, avisos, reloj),
  };
}

describe('Atender las compensaciones', () => {
  it('lista lo pendiente con el cliente, la reserva, la forma, lo entregado, lo que falta y su estado', async () => {
    const { consultar } = preparar();

    const { porDevolver } = await consultar.pendientes();

    expect(porDevolver).toHaveLength(2);
    expect(porDevolver[0]).toMatchObject({
      codigo: 'DNR234',
      cliente: { nombre: 'Lucía Torres', celular: '987654321' },
      forma: 'DINERO',
      importe: '40.00',
      entregado: '0.00',
      pendiente: '40.00',
      estado: 'PENDIENTE',
      metodoDelPago: 'YAPE',
    });
  });

  it('dice hasta qué día hay que devolver: 15 días hábiles desde la cancelación, y cuántos quedan', async () => {
    // Cancelada el martes 1/12: del miércoles 2/12 al martes 22/12 hay 15 días de lunes a viernes.
    const { porDevolver } = await preparar().consultar.pendientes();

    expect(porDevolver[0]).toMatchObject({
      devolverHasta: '2026-12-22',
      diasHabilesRestantes: 14,
    });
  });

  it('pasado el plazo da los días hábiles de atraso en negativo', async () => {
    const { consultar } = preparar(new Date('2026-12-24T15:00:00Z'));

    const { porDevolver } = await consultar.pendientes();

    expect(porDevolver[0].diasHabilesRestantes).toBe(-2);
  });

  it('registra una devolución en partes y avisa al titular', async () => {
    const { devolver, avisos } = preparar();

    const resultado = await devolver.ejecutar('DNR234', RECEPCION, {
      monto: '15',
      metodo: 'YAPE',
      numeroOperacion: '123',
    });

    expect(resultado).toEqual({
      codigo: 'DNR234',
      entregado: '15.00',
      pendiente: '25.00',
      estado: 'PARCIAL',
    });
    expect(avisos.devoluciones).toEqual(['DNR234']);
  });

  it('habilita el crédito una vez y avisa al titular', async () => {
    const { acreditar, avisos } = preparar();

    await expect(acreditar.ejecutar('CRD234', RECEPCION)).resolves.toEqual({
      codigo: 'CRD234',
      importe: '40.00',
      estado: 'HABILITADO',
    });
    await expect(acreditar.ejecutar('CRD234', RECEPCION)).rejects.toThrow(
      ConflictoError,
    );
    expect(avisos.creditos).toEqual(['CRD234']);
  });

  it('un código raro o sin compensación responde como si no existiera', async () => {
    const { devolver, acreditar } = preparar();

    await expect(
      devolver.ejecutar('ZZZZZZ', RECEPCION, {
        monto: '1',
        metodo: 'EFECTIVO',
      }),
    ).rejects.toThrow(CompensacionNoEncontradaError);
    await expect(acreditar.ejecutar('ab\u0000', RECEPCION)).rejects.toThrow(
      CompensacionNoEncontradaError,
    );
  });
});
