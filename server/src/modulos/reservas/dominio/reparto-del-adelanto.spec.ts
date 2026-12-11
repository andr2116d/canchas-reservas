import { Monto } from '../../../compartido/dominio/monto.value-object';
import { repartirAdelanto } from './reparto-del-adelanto';

const soles = (...montos: string[]) =>
  montos.map((monto) => Monto.crear(monto));
const enSoles = (partes: Monto[]) => partes.map((parte) => parte.enSoles());

describe('Repartir el adelanto entre los turnos de una reserva', () => {
  it('con un solo turno, todo el adelanto es de ese turno', () => {
    expect(enSoles(repartirAdelanto(Monto.crear('40'), soles('80')))).toEqual([
      '40.00',
    ]);
  });

  it('turnos del mismo precio reciben lo mismo', () => {
    const partes = repartirAdelanto(
      Monto.crear('160'),
      soles('80', '80', '80', '80'),
    );

    expect(enSoles(partes)).toEqual(['40.00', '40.00', '40.00', '40.00']);
  });

  it('cada turno recibe en proporción a su precio: el de noche, más', () => {
    const partes = repartirAdelanto(Monto.crear('70'), soles('60', '80'));

    expect(enSoles(partes)).toEqual(['30.00', '40.00']);
  });

  it('cada parte va a 10 céntimos y el último turno absorbe lo que sobra', () => {
    const partes = repartirAdelanto(Monto.crear('10'), soles('30', '30', '30'));

    expect(enSoles(partes)).toEqual(['3.30', '3.30', '3.40']);
  });

  it('ningún turno recibe más que su precio: lo que sobra sigue hacia atrás', () => {
    const partes = repartirAdelanto(
      Monto.crear('10'),
      soles('10', '0.10', '0.10'),
    );

    expect(enSoles(partes)).toEqual(['9.80', '0.10', '0.10']);
  });

  it('con el 100 % del precio, cada turno recibe su precio exacto', () => {
    const partes = repartirAdelanto(
      Monto.crear('83.30'),
      soles('16.60', '66.70'),
    );

    expect(enSoles(partes)).toEqual(['16.60', '66.70']);
  });

  it('no reparte un adelanto mayor que el precio de todos los turnos', () => {
    expect(() =>
      repartirAdelanto(Monto.crear('161'), soles('80', '80')),
    ).toThrow('El adelanto no puede superar el precio de los turnos.');
  });

  it('no reparte sin turnos', () => {
    expect(() => repartirAdelanto(Monto.crear('10'), [])).toThrow(
      'Una reserva tiene al menos un turno.',
    );
  });

  it('en cualquier combinación suma el adelanto, sin pasar el precio de cada turno y en monedas', () => {
    for (let semilla = 1; semilla <= 500; semilla++) {
      const cantidad = (semilla % 24) + 1;
      const precios = Array.from({ length: cantidad }, (_, i) =>
        Monto.desdeCentimos((((semilla * 7919 + i * 104729) % 2000) + 1) * 10),
      );
      const total = precios.reduce((suma, precio) => suma + precio.centimos, 0);
      const porcentaje = (semilla % 100) + 1;
      const adelanto = Monto.desdeCentimos(
        Math.max(10, Math.floor((total * porcentaje) / 100 / 10) * 10),
      );

      const partes = repartirAdelanto(adelanto, precios);

      const suma = partes.reduce(
        (acumulado, parte) => acumulado + parte.centimos,
        0,
      );
      expect(suma).toBe(adelanto.centimos);
      partes.forEach((parte, i) => {
        expect(parte.centimos % 10).toBe(0);
        expect(parte.centimos).toBeGreaterThanOrEqual(0);
        expect(parte.centimos).toBeLessThanOrEqual(precios[i].centimos);
      });
    }
  });
});
