/**
 * @fileoverview Controlador interactivo de la sección 03 (Nuestros Servicios).
 * Transforma fluidamente los dos paneles full-bleed de fondo y actualiza el panel
 * flotante de detalle y el enlace directo de WhatsApp al seleccionar cada servicio.
 */

import type { ServiceItemDTO } from '@domain/models/ServiceItem';
import { BaseController } from '@client/core/BaseController';
import { DualLayerRenderer } from '@client/core/DualLayerRenderer';
import type { ImagePreloader } from '@client/core/ImagePreloader';

export class ServiceBackdropController extends BaseController {
  private readonly services: readonly ServiceItemDTO[];
  private readonly whatsappPhone: string;
  private readonly preloader: ImagePreloader;

  private primaryRenderer: DualLayerRenderer | null = null;
  private secondaryRenderer: DualLayerRenderer | null = null;
  private triggers: HTMLButtonElement[] = [];

  private activeNumEl: HTMLElement | null = null;
  private activeTitleEl: HTMLElement | null = null;
  private activeDescEl: HTMLElement | null = null;
  private activeChipsEl: HTMLElement | null = null;
  private whatsappLinkEl: HTMLAnchorElement | null = null;

  private activeIndex = 0;
  private hoverDebounceTimer: number | null = null;

  constructor(
    root: HTMLElement,
    services: readonly ServiceItemDTO[],
    whatsappPhone: string,
    preloader: ImagePreloader
  ) {
    super(root);
    this.services = services;
    this.whatsappPhone = whatsappPhone;
    this.preloader = preloader;
  }

  protected mount(): void {
    const pane0 = this.root.querySelector<HTMLElement>('[data-service-pane="0"]');
    const pane1 = this.root.querySelector<HTMLElement>('[data-service-pane="1"]');

    if (pane0) {
      this.primaryRenderer = new DualLayerRenderer(pane0, this.preloader, {
        layerSelector: 'data-layer',
        enableCurtain: false,
        enableKenBurns: !this.prefersReducedMotion(),
      });
    }

    if (pane1) {
      this.secondaryRenderer = new DualLayerRenderer(pane1, this.preloader, {
        layerSelector: 'data-layer',
        enableCurtain: false,
        enableKenBurns: !this.prefersReducedMotion(),
      });
    }

    this.triggers = Array.from(this.root.querySelectorAll<HTMLButtonElement>('[data-service-trigger]'));
    this.activeNumEl = this.root.querySelector<HTMLElement>('[data-service-active-num]');
    this.activeTitleEl = this.root.querySelector<HTMLElement>('[data-service-active-title]');
    this.activeDescEl = this.root.querySelector<HTMLElement>('[data-service-active-desc]');
    this.activeChipsEl = this.root.querySelector<HTMLElement>('[data-service-active-chips]');
    this.whatsappLinkEl = this.root.querySelector<HTMLAnchorElement>('[data-service-whatsapp-link]');

    this.triggers.forEach((button, index) => {
      this.listen(button, 'click', () => {
        this.clearHoverDebounce();
        void this.selectService(index);
      });

      this.listen(button, 'mouseenter', () => {
        if (window.innerWidth <= 1024) return;
        this.clearHoverDebounce();
        this.hoverDebounceTimer = window.setTimeout(() => {
          void this.selectService(index);
        }, 85);
      });
    });

    // Precargamos discretamente los fondos de los 6 servicios al acercarse a la sección
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          const urls = this.services.flatMap((service) => [
            service.backdrop.fullUrl,
            service.secondaryBackdrop.fullUrl,
          ]);
          void this.preloader.preloadBatch(urls);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );

    observer.observe(this.root);
    this.registerCleanup(() => {
      observer.disconnect();
      this.clearHoverDebounce();
    });
  }

  /**
   * Activa un servicio, actualiza la ficha flotante y ejecuta el cross-fade del díptico de fondo.
   */
  public async selectService(index: number): Promise<void> {
    if (index === this.activeIndex) return;
    const service = this.services[index];
    if (!service) return;

    this.activeIndex = index;

    this.triggers.forEach((btn, idx) => {
      const isSelected = idx === index;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
    });

    if (this.activeNumEl) this.activeNumEl.textContent = `${service.number}.`;
    if (this.activeTitleEl) this.activeTitleEl.textContent = service.title;
    if (this.activeDescEl) this.activeDescEl.textContent = service.description;

    if (this.activeChipsEl) {
      this.activeChipsEl.replaceChildren(
        ...service.deliverables.map((deliverable) => {
          const span = document.createElement('span');
          span.className = 'service-spotlight__chip';
          span.textContent = deliverable;
          return span;
        })
      );
    }

    if (this.whatsappLinkEl) {
      const text = encodeURIComponent(
        `Hola 1515 Arquitectura & Construcción, me interesa solicitar información sobre ${service.title}.`
      );
      this.whatsappLinkEl.href = `https://wa.me/${this.whatsappPhone}?text=${text}`;
    }

    await Promise.all([
      this.primaryRenderer?.transitionTo(service.backdrop, 'fade'),
      this.secondaryRenderer?.transitionTo(service.secondaryBackdrop, 'fade'),
    ]);
  }

  private clearHoverDebounce(): void {
    if (this.hoverDebounceTimer !== null) {
      window.clearTimeout(this.hoverDebounceTimer);
      this.hoverDebounceTimer = null;
    }
  }
}
