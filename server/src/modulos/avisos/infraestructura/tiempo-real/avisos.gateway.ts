import {
  type OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { RUTA_DEL_TIEMPO_REAL } from '../../../../compartido/infraestructura/tiempo-real/ruta-del-tiempo-real';
import {
  leerTokenDeCabecera,
  ValidarSesionUseCase,
} from '../../../sesiones/api-sesiones';

const salaDe = (usuarioId: number) => `persona-${usuarioId}`;

/** Lo que cambió para la persona: sus avisos o sus reservas. El evento no lleva datos. */
export type EventoDeLaPersona = 'avisos' | 'reservas';

/**
 * Canal de solo lectura con sesión: cada persona entra a su propia sala y recibe «avisos» o
 * «reservas» cuando algo suyo cambia, sin datos; el navegador vuelve a pedirlos.
 */
@WebSocketGateway({
  namespace: 'avisos',
  path: RUTA_DEL_TIEMPO_REAL,
  serveClient: false,
  addTrailingSlash: false,
  maxHttpBufferSize: 1024,
  cors: { origin: false },
})
export class AvisosGateway implements OnGatewayConnection {
  @WebSocketServer()
  private readonly personas?: Namespace;

  constructor(private readonly validarSesion: ValidarSesionUseCase) {}

  async handleConnection(socket: Socket): Promise<void> {
    const token = leerTokenDeCabecera(socket.handshake.headers.cookie);
    const sesion = await this.validarSesion.ejecutar(token, () => false);
    if (!sesion) {
      socket.disconnect(true);
      return;
    }
    await socket.join(salaDe(sesion.usuarioId));
  }

  avisarA(usuarioId: number, evento: EventoDeLaPersona): void {
    this.personas?.to(salaDe(usuarioId)).emit(evento);
  }

  /** Tras una reconexión con la base: todos vuelven a pedir por si se perdió algún anuncio. */
  avisarATodos(evento: EventoDeLaPersona): void {
    this.personas?.emit(evento);
  }
}
