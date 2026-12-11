import { describirRegistro } from './describir-registro';

describe('describirRegistro de canchas, adicionales y cuentas', () => {
  it('una cancha editada traduce el tamaño, la luz y los detalles', () => {
    const { detalle } = describirRegistro({
      categoria: 'CANCHAS',
      accion: 'EDICION',
      sujeto: 'Cancha 1',
      detalle: {
        nombre: { antes: 'Cancha 1', despues: 'La Grande' },
        tipo: { antes: 'FUTBOL_5', despues: 'FUTBOL_7' },
        tieneIluminacion: { antes: true, despues: false },
        caracteristicas: { antes: [], despues: ['TECHADA', 'BANCAS'] },
        nota: { antes: null, despues: 'Junto al estacionamiento.' },
      },
    });

    expect(detalle).toEqual([
      { campo: 'Nombre', antes: 'Cancha 1', despues: 'La Grande' },
      { campo: 'Tamaño', antes: 'Fútbol 5', despues: 'Fútbol 7' },
      { campo: 'Iluminación', antes: 'Con luz', despues: 'Sin luz' },
      { campo: 'Detalles', antes: 'Ninguno', despues: 'Techada, Bancas' },
      { campo: 'Nota', antes: null, despues: 'Junto al estacionamiento.' },
    ]);
  });

  it('un bloqueo muestra su tipo y su rango en hora de Lima', () => {
    const { detalle } = describirRegistro({
      categoria: 'MANTENIMIENTO',
      accion: 'BLOQUEO',
      sujeto: 'Cancha 2',
      detalle: {
        tipo: 'EMERGENCIA',
        inicio: '2026-11-24T15:30:00.000Z',
        fin: '2026-11-24T19:00:00.000Z',
      },
    });

    expect(detalle).toEqual([
      { campo: 'Tipo', antes: null, despues: 'Emergencia' },
      {
        campo: 'Rango',
        antes: null,
        despues: 'mar 24 nov 2026, 10:30 – 14:00',
      },
    ]);
  });

  it('un adicional nuevo muestra su precio; uno editado, el antes y el después', () => {
    const alta = describirRegistro({
      categoria: 'ADICIONALES',
      accion: 'ALTA',
      sujeto: 'Balón',
      detalle: { nombre: 'Balón', descripcion: null, precio: '45.00' },
    });
    const edicion = describirRegistro({
      categoria: 'ADICIONALES',
      accion: 'EDICION',
      sujeto: 'Pelota',
      detalle: {
        nombre: { antes: 'Balón', despues: 'Pelota' },
        precio: { antes: '45.00', despues: '50.00' },
      },
    });

    expect(alta.detalle).toEqual([
      { campo: 'Precio por unidad', antes: null, despues: 'S/ 45.00' },
    ]);
    expect(edicion.detalle).toEqual([
      { campo: 'Nombre', antes: 'Balón', despues: 'Pelota' },
      { campo: 'Precio por unidad', antes: 'S/ 45.00', despues: 'S/ 50.00' },
    ]);
  });

  it('las cuentas y los accesos no llevan detalle', () => {
    expect(
      describirRegistro({
        categoria: 'CUENTAS',
        accion: 'EDICION',
        sujeto: 'Rosa Díaz',
        detalle: null,
      }),
    ).toEqual({ sujeto: 'Rosa Díaz', detalle: [] });
    expect(
      describirRegistro({
        categoria: 'ACCESOS',
        accion: 'INICIO_DE_SESION',
        sujeto: null,
        detalle: null,
      }),
    ).toEqual({ sujeto: null, detalle: [] });
  });

  describe('reclamos', () => {
    const hoja = (accion: string, detalle: unknown) =>
      describirRegistro({
        categoria: 'RECLAMOS',
        accion: accion as never,
        sujeto: 'Hoja 000014-2026',
        detalle,
      });

    it('la hoja es el sujeto y abrirla no tiene detalle', () => {
      expect(hoja('APERTURA', null)).toEqual({
        sujeto: 'Hoja 000014-2026',
        detalle: [],
      });
    });

    it('la clasificación muestra el motivo anterior y el nuevo', () => {
      expect(
        hoja('CLASIFICACION', { antes: null, despues: 'ESTADO_DE_LA_CANCHA' })
          .detalle,
      ).toEqual([
        { campo: 'Motivo', antes: null, despues: 'Estado de la cancha' },
      ]);
    });

    it('el cambio de tipo muestra de queja a reclamo', () => {
      expect(
        hoja('CAMBIO_DE_TIPO', { antes: 'QUEJA', despues: 'RECLAMO' }).detalle,
      ).toEqual([{ campo: 'Tipo', antes: 'Queja', despues: 'Reclamo' }]);
    });

    it('la respuesta muestra el medio y si fue dentro del plazo', () => {
      expect(
        hoja('RESPUESTA', { medio: 'CARTA', fueraDePlazo: true }).detalle,
      ).toEqual([
        { campo: 'Medio', antes: null, despues: 'Carta' },
        { campo: 'Plazo', antes: null, despues: 'Fuera de plazo' },
      ]);
    });
  });

  describe('incidencias de caja', () => {
    it('describe devoluciones en línea y reintentos de pagos y comprobantes', () => {
      expect(
        describirRegistro({
          categoria: 'CAJA',
          accion: 'DEVOLUCION_EN_LINEA',
          sujeto: 'Reserva 7K3Q9X',
          detalle: {
            monto: '30.00',
            motivo: 'CANCELACION',
            estado: 'FALLIDA',
            mensaje: 'Sin ventas en tránsito.',
          },
        }).detalle,
      ).toEqual([
        { campo: 'Monto', antes: null, despues: 'S/ 30.00' },
        { campo: 'Motivo', antes: null, despues: 'Cancelación' },
        { campo: 'Estado', antes: null, despues: 'Fallida' },
        { campo: 'Detalle', antes: null, despues: 'Sin ventas en tránsito.' },
      ]);

      expect(
        describirRegistro({
          categoria: 'CAJA',
          accion: 'REINTENTO_DE_COMPROBANTE',
          sujeto: 'B001-00000014',
          detalle: { tipo: 'BOLETA', reserva: '7K3Q9X', total: '40.00' },
        }).detalle,
      ).toEqual([
        { campo: 'Comprobante', antes: null, despues: 'Boleta' },
        { campo: 'Reserva', antes: null, despues: '7K3Q9X' },
        { campo: 'Total', antes: null, despues: 'S/ 40.00' },
      ]);
    });
  });
});
