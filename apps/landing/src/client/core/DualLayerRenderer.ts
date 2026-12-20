/**
 * @fileoverview Motor de transición de doble búfer entre renders arquitectónicos.
 * Alterna dos capas superpuestas (A y B) aplicando cortina fluida (clip-path),
 * cross-fade de opacidad y efecto Ken Burns alternado sin cortes bruscos.
 */

import type { RenderAssetDTO } from '@domain/models/RenderAsset';
import type { ImagePreloader } from './ImagePreloader';

export type TransitionDirection = 'next' | 'prev' | 'fade';

export interface DualLayerOptions {
  readonly layerSelector?: string;
  readonly enableCurtain?: boolean;
  readonly enableKenBurns?: boolean;
}

/**
 * Encapsula la animación fluida de reemplazo de imagen sobre un contenedor con 2 capas.
 */
export class DualLayerRenderer {
  private readonly layerA: HTMLElement;
  private readonly layerB: HTMLElement;
  private readonly preloader: ImagePreloader;
  private readonly enableCurtain: boolean;
  private readonly enableKenBurns: boolean;

  private activeSlot: 'a' | 'b' = 'a';
  private kenBurnsToggle = false;
  private transitionToken = 0;

  constructor(
    container: HTMLElement,
    preloader: ImagePreloader,
    options: DualLayerOptions = {}
  ) {
    this.preloader = preloader;
    this.enableCurtain = options.enableCurtain ?? false;
    this.enableKenBurns = options.enableKenBurns ?? true;

    const attr = options.layerSelector ?? 'data-layer';
    const layerA = container.querySelector<HTMLElement>(`[${attr}="a"]`);
    const layerB = container.querySelector<HTMLElement>(`[${attr}="b"]`);

    if (!layerA || !layerB) {
      throw new Error('DualLayerRenderer requiere capas "a" y "b" dentro del contenedor.');
    }

    this.layerA = layerA;
    this.layerB = layerB;
  }

  /**
   * Transiciona fluidamente hacia un nuevo render tras asegurarlo decodificado en memoria.
   */
  public async transitionTo(
    render: RenderAssetDTO,
    direction: TransitionDirection = 'fade'
  ): Promise<void> {
    const token = ++this.transitionToken;
    await this.preloader.preload(render.fullUrl);

    // Si ocurrió otra transición mientras cargaba, abortamos esta de forma segura.
    if (token !== this.transitionToken) return;

    const outgoing = this.activeSlot === 'a' ? this.layerA : this.layerB;
    const incoming = this.activeSlot === 'a' ? this.layerB : this.layerA;
    const incomingImg = incoming.querySelector('img');

    if (!incomingImg) return;

    incomingImg.src = render.fullUrl;
    incomingImg.alt = render.alt;
    incomingImg.style.objectPosition = render.objectPosition;

    // Reiniciamos la animación Ken Burns para que el nuevo render respire suavemente
    incomingImg.classList.remove('ken-burns-in', 'ken-burns-out');

    // Estado inicial de entrada (cortina direccional o disolvencia pura)
    incoming.classList.remove('is-active', 'is-leaving', 'is-entering-next', 'is-entering-prev');
    if (this.enableCurtain && direction === 'next') {
      incoming.classList.add('is-entering-next');
    } else if (this.enableCurtain && direction === 'prev') {
      incoming.classList.add('is-entering-prev');
    }

    // Forzamos reflow controlado para garantizar que CSS interpole desde el estado inicial
    void incoming.offsetWidth;

    outgoing.classList.remove('is-active');
    outgoing.classList.add('is-leaving');

    incoming.classList.remove('is-entering-next', 'is-entering-prev');
    incoming.classList.add('is-active');

    if (this.enableKenBurns) {
      this.kenBurnsToggle = !this.kenBurnsToggle;
      incomingImg.classList.add(this.kenBurnsToggle ? 'ken-burns-in' : 'ken-burns-out');
    }

    this.activeSlot = this.activeSlot === 'a' ? 'b' : 'a';

    // Limpieza posterior de la capa saliente cuando finaliza la transición CSS
    window.setTimeout(() => {
      if (outgoing !== (this.activeSlot === 'a' ? this.layerA : this.layerB)) {
        outgoing.classList.remove('is-leaving');
      }
    }, 1250);
  }
}
