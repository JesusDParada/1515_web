/**
 * @fileoverview Clase base abstracta para todos los controladores interactivos del frontend.
 * Garantiza gestión centralizada de eventos, limpieza sin fugas de memoria y soporte
 * nativo para la preferencia de accesibilidad prefers-reduced-motion.
 */

export abstract class BaseController<TElement extends Element = HTMLElement> {
  protected readonly root: TElement;
  private readonly disposers: Array<() => void> = [];
  private isMounted = false;

  constructor(root: TElement) {
    this.root = root;
  }

  /**
   * Inicializa el controlador una sola vez.
   */
  public init(): void {
    if (this.isMounted) return;
    this.isMounted = true;
    this.mount();
  }

  /**
   * Método abstracto que cada controlador concreto implementa para enlazar su lógica.
   */
  protected abstract mount(): void;

  /**
   * Registra un listener y guarda su función de desmontaje automático.
   */
  protected listen<T extends EventTarget>(
    target: T,
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: boolean | AddEventListenerOptions
  ): void {
    target.addEventListener(type, listener, options);
    this.disposers.push(() => target.removeEventListener(type, listener, options));
  }

  /**
   * Registra una función arbitraria de limpieza (ej. temporizadores u observadores).
   */
  protected registerCleanup(cleanup: () => void): void {
    this.disposers.push(cleanup);
  }

  /**
   * Consulta si el usuario solicitó reducir movimiento a nivel de sistema operativo.
   */
  protected prefersReducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * Libera todos los listeners, timers y observadores registrados.
   */
  public destroy(): void {
    for (const dispose of this.disposers) {
      dispose();
    }
    this.disposers.length = 0;
    this.isMounted = false;
  }
}
