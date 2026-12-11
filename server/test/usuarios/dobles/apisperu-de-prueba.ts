import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export const TOKEN_DE_PRUEBA = 'token-de-prueba';

/** Personas que el servidor falso conoce, como las da APIs Perú. */
const PERSONAS: Record<string, object> = {
  '45678912': {
    dni: '45678912',
    nombres: 'VALERIA',
    apellidoPaterno: 'LEON',
    apellidoMaterno: 'PAREDES',
    codVerifica: '3',
  },
};

/** Empresas y personas con RUC que el servidor falso conoce, como las da APIs Perú. */
const EMPRESAS: Record<string, object> = {
  '20131312955': {
    ruc: '20131312955',
    razonSocial: 'DEPORTES DEL NORTE S.A.C.',
    estado: 'ACTIVO',
    condicion: 'HABIDO',
    direccion: 'AV. LARCO 450, TRUJILLO',
  },
  '10609940463': {
    ruc: '10609940463',
    razonSocial: 'VARGAS VILLANUEVA JOHEL ANDREE',
    estado: 'ACTIVO',
    condicion: 'HABIDO',
    direccion: null,
  },
  '20100047218': {
    ruc: '20100047218',
    razonSocial: 'EMPRESA CERRADA S.A.C.',
    estado: 'BAJA DEFINITIVA',
    condicion: 'NO HABIDO',
    direccion: 'JR. PIZARRO 123',
  },
};

/**
 * Servidor HTTP que responde como APIs Perú (`GET /api/v1/dni/:numero` y `/ruc/:numero`),
 * para probar los adaptadores reales sin salir a internet. `caido` hace que responda 500.
 */
export class ApisPeruDePrueba {
  caido = false;
  readonly pedidos: string[] = [];
  private readonly servidor: Server = createServer((pedido, respuesta) => {
    const url = new URL(pedido.url ?? '', 'http://localhost');
    this.pedidos.push(url.pathname);
    const [estado, cuerpo] = this.responder(
      url.pathname,
      url.searchParams.get('token'),
    );
    respuesta.writeHead(estado, { 'Content-Type': 'application/json' });
    respuesta.end(JSON.stringify(cuerpo));
  });

  async iniciar(): Promise<string> {
    await new Promise<void>((listo) => this.servidor.listen(0, listo));
    const { port } = this.servidor.address() as AddressInfo;
    return `http://127.0.0.1:${port}/api/v1`;
  }

  detener(): Promise<void> {
    return new Promise((listo) => this.servidor.close(() => listo()));
  }

  private responder(ruta: string, token: string | null): [number, object] {
    if (this.caido) return [500, { message: 'Error' }];
    if (token !== TOKEN_DE_PRUEBA) return [401, { message: 'Token inválido.' }];
    const dni = /^\/api\/v1\/dni\/(\d+)$/.exec(ruta)?.[1];
    if (dni) {
      return PERSONAS[dni]
        ? [200, PERSONAS[dni]]
        : [200, { success: false, message: 'No se encontraron resultados.' }];
    }
    const ruc = /^\/api\/v1\/ruc\/(\d+)$/.exec(ruta)?.[1];
    if (ruc) {
      return EMPRESAS[ruc]
        ? [200, EMPRESAS[ruc]]
        : [200, { success: false, message: 'No se encontraron resultados.' }];
    }
    return [404, { message: 'No existe.' }];
  }
}

/** Apunta la app que se cree a este servidor; devuelve cómo dejar el entorno como estaba. */
export function usarApisPeruDePrueba(url: string): () => void {
  const anterior = { ...process.env };
  Object.assign(process.env, {
    CONSULTA_DE_DNI: 'apisperu',
    APISPERU_URL: url,
    APISPERU_TOKEN: TOKEN_DE_PRUEBA,
  });
  return () => {
    for (const variable of [
      'CONSULTA_DE_DNI',
      'APISPERU_URL',
      'APISPERU_TOKEN',
    ]) {
      const valor = anterior[variable];
      if (valor === undefined) delete process.env[variable];
      else process.env[variable] = valor;
    }
  };
}
