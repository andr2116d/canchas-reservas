import { detalleDeDatosDelLocal } from './detalle-del-local';

describe('detalleDeDatosDelLocal', () => {
  it('nombra cada campo que cambió, sin su valor', () => {
    expect(
      detalleDeDatosDelLocal('EDICION', { campos: ['ruc', 'fijo'] }),
    ).toEqual([
      { campo: 'RUC', antes: null, despues: 'Actualizado' },
      { campo: 'Teléfono fijo', antes: null, despues: 'Actualizado' },
    ]);
  });

  it('en el alta dice que cada campo se registró', () => {
    expect(
      detalleDeDatosDelLocal('ALTA', { campos: ['razonSocial', 'correo'] }),
    ).toEqual([
      { campo: 'Razón social', antes: null, despues: 'Registrado' },
      { campo: 'Correo', antes: null, despues: 'Registrado' },
    ]);
  });

  it('ignora lo que no sea un campo conocido', () => {
    expect(detalleDeDatosDelLocal('EDICION', { campos: ['clave', 3] })).toEqual(
      [],
    );
    expect(detalleDeDatosDelLocal('EDICION', { campos: 'ruc' })).toEqual([]);
  });
});
