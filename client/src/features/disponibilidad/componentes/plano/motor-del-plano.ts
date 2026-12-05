import { DirectionalLight, HemisphereLight, PerspectiveCamera, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from "three";
import { esDibujoPorSoftware } from "../../utilidades/dibujo-por-software";
import type { Enfoque } from "../../utilidades/plano-del-local";
import { altoDeLaLosa, type CanchaEnLaEscena, colocarCanchas, colocarRayas, colocarReflectores, crearPiezas, pintarTerreno, type Piezas } from "./piezas-del-plano";

export interface EstadoDeLaEscena {
  canchas: CanchaEnLaEscena[];
  enfoque: Enfoque;
  noche: boolean;
}

export interface MotorDelPlano {
  mostrar(estado: EstadoDeLaEscena): void;
  medir(ancho: number, alto: number): void;
  /** Dónde cae en el lienzo, en píxeles, el centro de cada cancha. */
  posiciones(): Map<number, { x: number; y: number }>;
  canchaEn(x: number, y: number): number | undefined;
  resaltar(id: number | undefined): void;
  destruir(): void;
}

const ANGULO_DE_VISTA = 30;
const ELEVACION = (54 * Math.PI) / 180;
const DURACION_DEL_PASEO = 450;

function nombreDelMotor(renderer: WebGLRenderer): string | undefined {
  const contexto = renderer.getContext();
  const informacion = contexto.getExtension("WEBGL_debug_renderer_info");
  return informacion ? String(contexto.getParameter(informacion.UNMASKED_RENDERER_WEBGL)) : undefined;
}

/** Sin WebGL2, o si se dibujaría sin GPU (un equipo viejo o sin aceleración), no hay motor: se usa el plano 2D. */
function crearRenderer(lienzo: HTMLCanvasElement): WebGLRenderer | null {
  try {
    const renderer = new WebGLRenderer({ canvas: lienzo, alpha: true, antialias: window.devicePixelRatio < 2, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
    if (esDibujoPorSoftware(nombreDelMotor(renderer))) {
      renderer.dispose();
      return null;
    }
    // Más de 1.5 píxeles por punto no se nota en un plano y en un celular viejo cuesta el doble.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    return renderer;
  } catch {
    return null;
  }
}

// Dónde cae en la pantalla el borde delantero del tamaño elegido: cerca del pie, con aire para su nombre.
const PIE_DEL_ENCUADRE = -0.72;

/**
 * Dónde se pone la cámara para que el tamaño elegido entre entero. Si sobra alto, se lo baja hacia el
 * pie y arriba queda el otro tamaño como contexto, en vez de un césped vacío.
 */
function encuadre(enfoque: Enfoque, aspecto: number) {
  const tangente = Math.tan(((ANGULO_DE_VISTA / 2) * Math.PI) / 180);
  // La fila delantera se ve más ancha por la perspectiva: se deja aire a los lados.
  const ancho = (enfoque.maxX - enfoque.minX) * 1.12 + 1.2;
  const fondo = (enfoque.maxZ - enfoque.minZ) * Math.sin(ELEVACION) + 1.6;
  const distancia = Math.max(ancho / (2 * tangente * aspecto), fondo / (2 * tangente)) * 1.05;
  const alejamiento = new Vector3(0, distancia * Math.sin(ELEVACION), distancia * Math.cos(ELEVACION));
  const mira = new Vector3((enfoque.minX + enfoque.maxX) / 2, 0, (enfoque.minZ + enfoque.maxZ) / 2);
  const prueba = new PerspectiveCamera(ANGULO_DE_VISTA, aspecto, 0.1, 200);
  // Dos pasadas bastan: se corre la mira hacia el fondo hasta que el borde delantero llega al pie.
  for (let i = 0; i < 2; i++) {
    prueba.position.copy(mira).add(alejamiento);
    prueba.lookAt(mira);
    prueba.updateMatrixWorld();
    const pie = new Vector3(mira.x, 0, enfoque.maxZ).project(prueba).y;
    if (pie <= PIE_DEL_ENCUADRE) break;
    mira.z -= ((pie - PIE_DEL_ENCUADRE) / 2) * distancia * tangente;
  }
  return { mira, posicion: mira.clone().add(alejamiento) };
}

function iluminar(escena: Scene) {
  const cielo = new HemisphereLight();
  const sol = new DirectionalLight();
  sol.position.set(-6, 12, 8);
  escena.add(cielo, sol);
  return (noche: boolean) => {
    cielo.color.set(noche ? "#9fb3d9" : "#fff6e0");
    cielo.groundColor.set(noche ? "#0a1a14" : "#3c5a45");
    cielo.intensity = noche ? 0.9 : 2.2;
    sol.color.set(noche ? "#c7d4ff" : "#fff2d6");
    sol.intensity = noche ? 0.35 : 1.3;
  };
}

/** La escena del local: dibuja solo cuando algo cambia, nunca en un ciclo continuo. */
class Motor implements MotorDelPlano {
  private readonly escena = new Scene();
  private readonly camara = new PerspectiveCamera(ANGULO_DE_VISTA, 1, 0.1, 200);
  private readonly luces = iluminar(this.escena);
  private piezas: Piezas | undefined;
  private estado: EstadoDeLaEscena | undefined;
  private resaltada: number | undefined;
  private mira = new Vector3();
  private paseo = 0;

  constructor(private readonly renderer: WebGLRenderer, private readonly lienzo: HTMLCanvasElement, private readonly sinMovimiento: boolean) {}

  private dibujar() {
    this.renderer.render(this.escena, this.camara);
    this.lienzo.dispatchEvent(new Event("plano:movido"));
  }

  /** Lleva la cámara al encuadre nuevo con un paseo corto; sin animación si se pidió menos movimiento. */
  private apuntar(destino: ReturnType<typeof encuadre>) {
    cancelAnimationFrame(this.paseo);
    const desde = { posicion: this.camara.position.clone(), mira: this.mira.clone() };
    const inmediato = this.sinMovimiento || desde.posicion.lengthSq() === 0;
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const t = inmediato ? 1 : Math.min(1, (ahora - inicio) / DURACION_DEL_PASEO);
      const suave = 1 - (1 - t) ** 3;
      this.camara.position.lerpVectors(desde.posicion, destino.posicion, suave);
      this.mira = desde.mira.clone().lerp(destino.mira, suave);
      this.camara.lookAt(this.mira);
      this.dibujar();
      if (t < 1) this.paseo = requestAnimationFrame(paso);
    };
    paso(inicio);
  }

  mostrar(nuevo: EstadoDeLaEscena) {
    const piezas = (this.piezas ??= crearPiezas(this.escena, nuevo.canchas.length));
    const cambioElEnfoque = JSON.stringify(nuevo.enfoque) !== JSON.stringify(this.estado?.enfoque);
    this.estado = nuevo;
    this.luces(nuevo.noche);
    pintarTerreno(piezas, nuevo.noche);
    colocarCanchas(piezas, nuevo.canchas, this.resaltada);
    colocarRayas(piezas, nuevo.canchas);
    colocarReflectores(piezas, nuevo.canchas, nuevo.noche);
    if (cambioElEnfoque) this.apuntar(encuadre(nuevo.enfoque, this.camara.aspect));
    else this.dibujar();
  }

  medir(ancho: number, alto: number) {
    this.renderer.setSize(ancho, alto, false);
    this.camara.aspect = ancho / Math.max(alto, 1);
    this.camara.updateProjectionMatrix();
    if (this.estado) this.apuntar(encuadre(this.estado.enfoque, this.camara.aspect));
  }

  posiciones() {
    const { width, height } = this.lienzo.getBoundingClientRect();
    return new Map(
      (this.estado?.canchas ?? []).map((c) => {
        const punto = new Vector3(c.x, altoDeLaLosa(c, this.resaltada), c.z).project(this.camara);
        return [c.id, { x: ((punto.x + 1) / 2) * width, y: ((1 - punto.y) / 2) * height }];
      }),
    );
  }

  canchaEn(x: number, y: number) {
    if (!this.piezas || !this.estado) return undefined;
    const { width, height } = this.lienzo.getBoundingClientRect();
    const rayo = new Raycaster();
    rayo.setFromCamera(new Vector2((x / width) * 2 - 1, -(y / height) * 2 + 1), this.camara);
    const indice = rayo.intersectObject(this.piezas.losas)[0]?.instanceId;
    return indice === undefined ? undefined : this.estado.canchas[indice]?.id;
  }

  resaltar(id: number | undefined) {
    if (id === this.resaltada || !this.piezas || !this.estado) return;
    this.resaltada = id;
    colocarCanchas(this.piezas, this.estado.canchas, id);
    this.dibujar();
  }

  destruir() {
    cancelAnimationFrame(this.paseo);
    this.escena.traverse((objeto) => {
      const malla = objeto as { geometry?: { dispose(): void }; material?: { dispose(): void; map?: { dispose(): void } | null } };
      malla.geometry?.dispose();
      malla.material?.map?.dispose();
      malla.material?.dispose();
    });
    this.renderer.dispose();
  }
}

/** Crea el motor sobre el lienzo, o nada si el equipo no puede dibujarlo bien. */
export function crearMotor(lienzo: HTMLCanvasElement, sinMovimiento: boolean): MotorDelPlano | null {
  const renderer = crearRenderer(lienzo);
  return renderer && new Motor(renderer, lienzo, sinMovimiento);
}
