import { ACESFilmicToneMapping, type Mesh, type MeshBasicMaterial, OrthographicCamera, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from "three";
import { esDibujoPorSoftware } from "../../utilidades/dibujo-por-software";
import { elevacionPara, type Enfoque, type Momento } from "../../utilidades/plano-del-local";
import { encuadrar, type Marco, marcoPara, nieblaPara, orientar, type Zona } from "./camara-del-plano";
import { iluminar, LUZ, type Luz, mezclarLuz } from "./luz-del-plano";
import { altoDeLaCancha, type CanchaEnLaEscena, colocarCanchas, crearCanchas, type PiezasDeLasCanchas } from "./piezas-del-plano";
import { colocarReflectores, crearReflectores, encender, type Reflectores } from "./reflectores-del-plano";
import { crearZocalo } from "./zocalo-del-plano";

export type { Zona } from "./camara-del-plano";

export interface EstadoDeLaEscena {
  canchas: CanchaEnLaEscena[];
  enfoque: Enfoque;
  momento: Momento;
  /** La cancha que se ofrece reservar: va levantada y con el borde de capitán. */
  elegida?: number;
}

export interface MotorDelPlano {
  mostrar(estado: EstadoDeLaEscena): void;
  /** El tamaño del lienzo y la zona libre de controles donde debe caber el tamaño elegido. */
  medir(ancho: number, alto: number, zona: Zona): void;
  /** Dónde cae en el lienzo, en píxeles, cada cancha: el pie de su nombre. */
  posiciones(): Map<number, { x: number; y: number }>;
  canchaEn(x: number, y: number): number | undefined;
  resaltar(id: number | undefined): void;
  destruir(): void;
}

/** Cómo se ve la escena en un momento: qué encuadra la cámara, con qué luz y desde dónde hay neblina. */
interface Toma {
  marco: Marco;
  luz: Luz;
  niebla: { cerca: number; lejos: number };
}

const DURACION_DEL_CAMBIO = 500;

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
    // Más de 1.5 píxeles por punto no se nota en una maqueta y en un celular viejo cuesta el doble.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.toneMapping = ACESFilmicToneMapping;
    return renderer;
  } catch {
    return null;
  }
}

/** Saca de la escena unas piezas y libera lo que ocupaban en la GPU. */
function liberar(escena: Scene, mallas: Mesh[]) {
  for (const malla of mallas) {
    const material = malla.material as MeshBasicMaterial;
    material.map?.dispose();
    material.dispose();
    malla.geometry.dispose();
    escena.remove(malla);
  }
}

/** La maqueta del local: dibuja solo cuando algo cambia, nunca en un ciclo continuo. */
class Motor implements MotorDelPlano {
  private readonly escena = new Scene();
  private readonly camara = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  private readonly luces = iluminar(this.escena);
  private readonly zocalo = crearZocalo(this.escena);
  private piezas: { canchas: PiezasDeLasCanchas; reflectores: Reflectores; capacidad: number } | undefined;
  private estado: EstadoDeLaEscena | undefined;
  private resaltada: number | undefined;
  private lienzo = { ancho: 1, alto: 1 };
  private zona: Zona | undefined;
  private toma: Toma | undefined;
  private cambio = 0;

  constructor(private readonly renderer: WebGLRenderer, private readonly sinMovimiento: boolean) {}

  private dibujar() {
    this.renderer.render(this.escena, this.camara);
    this.renderer.domElement.dispatchEvent(new Event("plano:movido"));
  }

  private aplicar(toma: Toma) {
    this.toma = toma;
    encuadrar(this.camara, toma.marco);
    this.luces.aplicar(toma.luz);
    this.luces.neblina.near = toma.niebla.cerca;
    this.luces.neblina.far = toma.niebla.lejos;
    this.zocalo.pintar(toma.luz.zocalo, toma.luz.reflectores > 0.7);
    if (this.piezas) encender(this.piezas.reflectores, toma.luz.reflectores);
    this.renderer.toneMappingExposure = 1 + 0.15 * toma.luz.reflectores;
    this.dibujar();
  }

  /**
   * Lleva la escena a la toma nueva. La cámara va directo (al cambiar de tamaño las canchas cambian de
   * lugar); la luz pasa en medio segundo, como pasa el día.
   */
  private llevarA(destino: Toma, inmediato = false) {
    cancelAnimationFrame(this.cambio);
    const desde = this.toma;
    // Entre dos horas con la misma luz no hay nada que animar: un solo cuadro.
    if (!desde || inmediato || this.sinMovimiento || desde.luz === destino.luz) return this.aplicar(destino);
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / DURACION_DEL_CAMBIO);
      const suave = 1 - (1 - t) ** 3;
      this.aplicar(t < 1 ? { ...destino, luz: mezclarLuz(desde.luz, destino.luz, suave) } : destino);
      if (t < 1) this.cambio = requestAnimationFrame(paso);
    };
    this.cambio = requestAnimationFrame(paso);
  }

  private tomaPara(estado: EstadoDeLaEscena, zona: Zona): Toma {
    return { marco: marcoPara(this.camara, estado.enfoque, this.lienzo, zona), luz: LUZ[estado.momento], niebla: nieblaPara(this.camara, estado.enfoque) };
  }

  /** Las piezas alcanzan para tantas canchas; si el local creció, se vuelven a crear. */
  private piezasPara(cantidad: number) {
    if (this.piezas && this.piezas.capacidad >= cantidad) return this.piezas;
    if (this.piezas) liberar(this.escena, [...Object.values(this.piezas.canchas), ...Object.values(this.piezas.reflectores)]);
    this.piezas = { canchas: crearCanchas(this.escena, cantidad), reflectores: crearReflectores(this.escena, cantidad), capacidad: cantidad };
    const nitidez = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    for (const malla of Object.values(this.piezas.canchas)) {
      const textura = (malla.material as MeshBasicMaterial).map;
      if (textura) textura.anisotropy = nitidez;
    }
    return this.piezas;
  }

  private colocar() {
    if (!this.estado) return;
    const piezas = this.piezasPara(this.estado.canchas.length);
    colocarCanchas(piezas.canchas, this.estado.canchas, this.levantadas());
    colocarReflectores(piezas.reflectores, this.estado.canchas, this.estado.momento);
    this.zocalo.ajustar(this.estado.canchas, this.estado.enfoque);
  }

  private levantadas(): Set<number> {
    return new Set([this.estado?.elegida, this.resaltada].filter((id): id is number => id !== undefined));
  }

  mostrar(nuevo: EstadoDeLaEscena) {
    this.estado = nuevo;
    this.colocar();
    if (this.zona) this.llevarA(this.tomaPara(nuevo, this.zona));
  }

  medir(ancho: number, alto: number, zona: Zona) {
    this.lienzo = { ancho, alto };
    this.zona = zona;
    this.renderer.setSize(ancho, alto, false);
    orientar(this.camara, elevacionPara(zona.ancho / Math.max(zona.alto, 1)));
    if (this.estado) this.llevarA(this.tomaPara(this.estado, zona), true);
  }

  posiciones() {
    const { ancho, alto } = this.lienzo;
    const levantadas = this.levantadas();
    return new Map(
      (this.estado?.canchas ?? []).map((c) => {
        const punto = new Vector3(c.x, altoDeLaCancha(c, levantadas) + 0.12, c.z).project(this.camara);
        return [c.id, { x: ((punto.x + 1) / 2) * ancho, y: ((1 - punto.y) / 2) * alto }];
      }),
    );
  }

  canchaEn(x: number, y: number) {
    if (!this.piezas || !this.estado) return undefined;
    const rayo = new Raycaster();
    rayo.setFromCamera(new Vector2((x / this.lienzo.ancho) * 2 - 1, -(y / this.lienzo.alto) * 2 + 1), this.camara);
    const indice = rayo.intersectObject(this.piezas.canchas.losas)[0]?.instanceId;
    return indice === undefined ? undefined : this.estado.canchas[indice]?.id;
  }

  resaltar(id: number | undefined) {
    if (id === this.resaltada || !this.estado) return;
    this.resaltada = id;
    this.colocar();
    this.dibujar();
  }

  destruir() {
    cancelAnimationFrame(this.cambio);
    this.escena.traverse((objeto) => {
      const malla = objeto as Partial<Mesh>;
      const material = malla.material as MeshBasicMaterial | undefined;
      malla.geometry?.dispose();
      material?.map?.dispose();
      material?.dispose();
    });
    this.renderer.dispose();
  }
}

/** Crea el motor sobre el lienzo, o nada si el equipo no puede dibujarlo bien. */
export function crearMotor(lienzo: HTMLCanvasElement, sinMovimiento: boolean): MotorDelPlano | null {
  const renderer = crearRenderer(lienzo);
  return renderer && new Motor(renderer, sinMovimiento);
}
