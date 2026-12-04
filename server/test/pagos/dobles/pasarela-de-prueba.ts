import type {
  CobroParaLaPasarela,
  CobroPorConsultar,
  PasarelaDePagos,
  RespuestaDeLaPasarela,
  RespuestaDelCobro,
} from '../../../src/modulos/pagos/aplicacion/pasarela-de-pagos.port';

/** Pasarela que responde lo que la prueba le indica y recuerda cada cobro pedido. */
export class PasarelaDePrueba implements PasarelaDePagos {
  readonly modo = 'DEMOSTRACION' as const;
  readonly credenciales = null;
  largoMaximoDelCorreo: number | null = 50;
  readonly cobros: CobroParaLaPasarela[] = [];
  readonly consultas: CobroPorConsultar[] = [];
  respuesta: RespuestaDelCobro | 'SIN_RESPUESTA' = {
    aprobado: true,
    codigoDeCargo: 'chr_test_1',
  };
  respuestaConsultada: RespuestaDeLaPasarela = {
    aprobado: false,
    mensaje: 'El pago no se completó.',
  };

  cobrar(cobro: CobroParaLaPasarela): Promise<RespuestaDelCobro> {
    this.cobros.push(cobro);
    if (this.respuesta === 'SIN_RESPUESTA')
      return Promise.reject(new Error('La pasarela no respondió.'));
    return Promise.resolve(this.respuesta);
  }

  consultar(cobro: CobroPorConsultar): Promise<RespuestaDeLaPasarela> {
    this.consultas.push(cobro);
    return Promise.resolve(this.respuestaConsultada);
  }

  devolver({
    codigoDeCargo,
  }: {
    codigoDeCargo: string;
  }): Promise<{ codigoDeDevolucion: string }> {
    return Promise.resolve({ codigoDeDevolucion: `ref_${codigoDeCargo}` });
  }
}

/** Avisos que solo se anotan. */
export class AvisosDePagoDePrueba {
  readonly enviados: string[] = [];

  reservaPagada(codigo: string, titularId: number): Promise<void> {
    this.enviados.push(`pagada ${codigo} ${titularId}`);
    return Promise.resolve();
  }

  reservaVencida(codigo: string, titularId: number): Promise<void> {
    this.enviados.push(`vencida ${codigo} ${titularId}`);
    return Promise.resolve();
  }

  pagoDevuelto(codigo: string, titularId: number): Promise<void> {
    this.enviados.push(`devuelta ${codigo} ${titularId}`);
    return Promise.resolve();
  }
}
