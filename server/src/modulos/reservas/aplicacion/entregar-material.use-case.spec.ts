import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import {
  type AdicionalParaEntregar,
  EntregarMaterialUseCase,
  type MaterialEntregadoDeReserva,
  type RegistroDeEntrega,
  type ReservaParaEntrega,
} from './entregar-material.use-case';

describe('EntregarMaterialUseCase', () => {
  const ahora = new Date('2026-11-29T19:10:00-05:00');
  const chalecos: AdicionalParaEntregar = {
    id: 1,
    nombre: 'Chalecos',
    descripcion: 'Juego de 5 chalecos',
    precioUnitario: '15.00',
    estado: 'ACTIVO',
  };
  const balonInactivo: AdicionalParaEntregar = {
    id: 2,
    nombre: 'Balón pro',
    descripcion: null,
    precioUnitario: '40.00',
    estado: 'DESACTIVADO',
  };

  function crearUseCase(
    reservaBase: Partial<ReservaParaEntrega> = {},
    adicionales: AdicionalParaEntregar[] = [chalecos, balonInactivo],
  ) {
    let reserva: ReservaParaEntrega | undefined = {
      id: 10,
      codigo: '7K3Q9X',
      estado: 'EN_JUEGO',
      venceEn: null,
      pedidos: [1],
      entregas: [],
      tieneDevolucion: false,
      ...reservaBase,
    };

    const registro: RegistroDeEntrega = {
      cobrar: async () => {
        throw new Error('Cobro fuera de esta prueba');
      },
      devolver: async ({ preparar }) => {
        if (!reserva) throw new ReservaNoEncontradaError();
        return preparar(reserva);
      },
      consultar: async (codigo) => {
        if (!reserva || reserva.codigo !== codigo) return undefined;
        return {
          reserva,
          cargo: null,
          catalogoActivo: adicionales
            .filter((a) => a.estado === 'ACTIVO')
            .map(({ id, nombre, descripcion, precioUnitario }) => ({
              id,
              nombre,
              descripcion,
              precioUnitario,
            })),
        };
      },
      registrar: async ({
        codigo,
        adicionalId,
        cantidadEntregada,
        ocurridoEn,
        validar,
      }) => {
        if (!reserva || reserva.codigo !== codigo) {
          throw new ReservaNoEncontradaError();
        }
        const adicional = adicionales.find((a) => a.id === adicionalId);
        validar(reserva, adicional);
        const existente = reserva.entregas.find(
          (e) => e.adicionalId === adicionalId,
        );
        const actualizadas: MaterialEntregadoDeReserva[] = existente
          ? reserva.entregas.map((e) =>
              e.adicionalId === adicionalId ? { ...e, cantidadEntregada } : e,
            )
          : [
              ...reserva.entregas,
              {
                adicionalId,
                nombre: adicional!.nombre,
                precioUnitario: adicional!.precioUnitario,
                cantidadEntregada,
                entregadoEn: ocurridoEn,
              },
            ];
        reserva = { ...reserva, entregas: actualizadas };
        return actualizadas;
      },
      quitar: async ({ codigo, adicionalId, validar }) => {
        if (!reserva || reserva.codigo !== codigo) {
          throw new ReservaNoEncontradaError();
        }
        validar(reserva);
        const actualizadas = reserva.entregas.filter(
          (e) => e.adicionalId !== adicionalId,
        );
        reserva = { ...reserva, entregas: actualizadas };
        return actualizadas;
      },
    };

    return {
      useCase: new EntregarMaterialUseCase(registro, { ahora: () => ahora }),
    };
  }

  it('consulta pedidos, entregas y catálogo activo de una reserva en juego', async () => {
    const { useCase } = crearUseCase();
    const detalle = await useCase.consultar('7K3Q9X');
    expect(detalle).toEqual({
      cargo: null,
      codigo: '7K3Q9X',
      estado: 'EN_JUEGO',
      puedeEditar: true,
      pedidos: [1],
      entregas: [],
      catalogoActivo: [
        {
          id: 1,
          nombre: 'Chalecos',
          descripcion: 'Juego de 5 chalecos',
          precioUnitario: '15.00',
        },
      ],
    });
  });

  it('rechaza consultar o registrar con código inválido', async () => {
    const { useCase } = crearUseCase();
    await expect(useCase.consultar('NO-VALIDO')).rejects.toThrow(
      ReservaNoEncontradaError,
    );
    expect(() => useCase.registrar('NO-VALIDO', 1, 2, 5)).toThrow(
      ReservaNoEncontradaError,
    );
  });

  it('registra entrega, corrige cantidad aunque el adicional se desactive y permite quitar antes de devolver', async () => {
    const { useCase } = crearUseCase();
    const trasAlta = await useCase.registrar('7K3Q9X', 1, 4, 5);
    expect(trasAlta).toHaveLength(1);
    expect(trasAlta[0].cantidadEntregada).toBe(4);

    chalecos.estado = 'DESACTIVADO';
    const trasEdicion = await useCase.registrar('7K3Q9X', 1, 6, 5);
    expect(trasEdicion[0].cantidadEntregada).toBe(6);

    const trasQuitar = await useCase.quitar('7K3Q9X', 1, 5);
    expect(trasQuitar).toEqual([]);
  });

  it('rechaza cantidades fuera de 1..99', () => {
    const { useCase } = crearUseCase();
    expect(() => useCase.registrar('7K3Q9X', 1, 0, 5)).toThrow(
      ReglaInvalidaError,
    );
    expect(() => useCase.registrar('7K3Q9X', 1, 100, 5)).toThrow(
      ReglaInvalidaError,
    );
  });

  it('rechaza entregar si la reserva no está EN_JUEGO o ya tiene devolución', async () => {
    const { useCase: confirmada } = crearUseCase({ estado: 'CONFIRMADA' });
    await expect(confirmada.registrar('7K3Q9X', 1, 2, 5)).rejects.toThrow(
      ConflictoError,
    );

    const { useCase: devuelta } = crearUseCase({ tieneDevolucion: true });
    await expect(devuelta.registrar('7K3Q9X', 1, 2, 5)).rejects.toThrow(
      ConflictoError,
    );
  });

  it('rechaza entregar por primera vez un adicional inexistente o desactivado', async () => {
    const { useCase } = crearUseCase();
    await expect(useCase.registrar('7K3Q9X', 2, 1, 5)).rejects.toThrow(
      ConflictoError,
    );
    await expect(useCase.registrar('7K3Q9X', 999, 1, 5)).rejects.toThrow(
      ConflictoError,
    );
  });

  it('rechaza quitar un adicional que no está en la entrega', async () => {
    const { useCase } = crearUseCase();
    await expect(useCase.quitar('7K3Q9X', 1, 5)).rejects.toThrow(
      ConflictoError,
    );
  });
});
