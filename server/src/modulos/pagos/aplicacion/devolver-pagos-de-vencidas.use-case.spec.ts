import { Monto } from '../../../compartido/dominio/monto.value-object';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { AvisosDePagoDePrueba } from '../../../../test/pagos/dobles/pasarela-de-prueba';
import { DevolucionesEnMemoria } from '../../../../test/pagos/dobles/devoluciones-en-memoria';
import { DevolverPagosDeVencidasUseCase } from './devolver-pagos-de-vencidas.use-case';

const unaDevolucion = (id: number, monto = '10.00') => ({
  id,
  codigoDeReserva: '7K3Q9X',
  titularId: 7,
  codigoDeCargo: `chr_${id}`,
  monto: Monto.crear(monto),
});

describe('DevolverPagosDeVencidasUseCase', () => {
  let devoluciones: DevolucionesEnMemoria;
  let avisos: AvisosDePagoDePrueba;
  let pedidas: string[];
  let falla: boolean;

  beforeEach(() => {
    devoluciones = new DevolucionesEnMemoria();
    avisos = new AvisosDePagoDePrueba();
    pedidas = [];
    falla = false;
  });

  const devolver = () =>
    new DevolverPagosDeVencidasUseCase({
      devoluciones,
      pasarela: {
        devolver: ({ codigoDeCargo, monto }) => {
          pedidas.push(`${codigoDeCargo} ${monto.enSoles()}`);
          if (falla) return Promise.reject(new Error('Culqi no respondió.'));
          return Promise.resolve({
            codigoDeDevolucion: `ref_${codigoDeCargo}`,
          });
        },
      },
      avisos,
      reloj: new RelojDePrueba(),
    }).ejecutar();

  it('prepara las devoluciones de las vencidas y devuelve cada cobro por su cargo', async () => {
    devoluciones.porPreparar = [
      unaDevolucion(1, '10.00'),
      unaDevolucion(2, '25.00'),
    ];

    expect(await devolver()).toBe(2);

    expect(pedidas).toEqual(['chr_1 10.00', 'chr_2 25.00']);
    expect(devoluciones.devueltas).toEqual(['1 ref_chr_1', '2 ref_chr_2']);
    expect(avisos.enviados).toEqual(['devuelta 7K3Q9X 7', 'devuelta 7K3Q9X 7']);
  });

  it('si la pasarela falla, anota el intento y la deja para la próxima vuelta sin avisar', async () => {
    devoluciones.porPreparar = [unaDevolucion(1)];
    falla = true;

    expect(await devolver()).toBe(0);

    expect(pedidas).toHaveLength(1);
    expect(devoluciones.fallos).toEqual(['1 Culqi no respondió.']);
    expect(avisos.enviados).toEqual([]);
  });

  it('sin nada por devolver no llama a la pasarela', async () => {
    expect(await devolver()).toBe(0);

    expect(pedidas).toEqual([]);
  });
});
