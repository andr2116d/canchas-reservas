import { AvisosDePrueba } from '../../../../test/avisos/dobles/avisos-de-prueba';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { AvisarPlazosDeHojasUseCase } from './avisar-plazos-de-hojas.use-case';

function preparar(hojas: { numero: string; fechaLimite: string }[]) {
  const avisos = new AvisosDePrueba();
  const pedidos: string[] = [];
  const caso = new AvisarPlazosDeHojasUseCase({
    hojas: {
      sinResponderHasta: (fecha) => {
        pedidos.push(fecha);
        return Promise.resolve(hojas);
      },
    },
    avisos,
    // Viernes 11/12/2026 a las 10:00 de Lima.
    reloj: new RelojDePrueba(new Date('2026-12-11T15:00:00.000Z')),
  });
  return { caso, avisos, pedidos };
}

describe('AvisarPlazosDeHojasUseCase', () => {
  it('avisa a administración de cada hoja sin responder que está por vencer o venció', async () => {
    const { caso, avisos } = preparar([
      { numero: '000003-2026', fechaLimite: '2026-12-10' },
      { numero: '000007-2026', fechaLimite: '2026-12-16' },
      { numero: '000009-2026', fechaLimite: '2026-12-17' },
    ]);

    await caso.ejecutar();

    expect(avisos.enviados).toEqual([
      {
        para: 'ADMINISTRADOR',
        tipo: 'RECLAMO_VENCIDO',
        referencia: '000003-2026',
      },
      {
        para: 'ADMINISTRADOR',
        tipo: 'RECLAMO_POR_VENCER',
        referencia: '000007-2026',
      },
    ]);
  });

  it('solo pide las hojas que vencen en la próxima semana, en fecha de Lima', async () => {
    const { caso, pedidos } = preparar([]);

    await caso.ejecutar();

    expect(pedidos).toEqual(['2026-12-18']);
  });
});
