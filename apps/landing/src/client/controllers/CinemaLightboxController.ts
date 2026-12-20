/**
 * @fileoverview Controlador del visor Cinema Lightbox full-bleed (36 renders).
 * Gestiona filtrado por proyecto, transiciones direccionales con doble búfer,
 * tira de miniaturas sincronizada, atajos de teclado, autoplay y gestos táctiles.
 */

import type { ProjectClientDTO } from '@domain/models/Project';
import type { RenderAssetDTO } from '@domain/models/RenderAsset';
import { BaseController } from '@client/core/BaseController';
import type { ImagePreloader } from '@client/core/ImagePreloader';

interface CinemaItem {
  readonly render: RenderAssetDTO;
  readonly projectName: string;
  readonly projectSlug: string;
}

export class CinemaLightboxController extends BaseController {
  private static readonly AUTOPLAY_MS = 4200;

  private readonly allItems: readonly CinemaItem[];
  private readonly preloader: ImagePreloader;

  private filteredItems: CinemaItem[] = [];
  private currentIndex = 0;
  private activeLayer: 'a' | 'b' = 'a';
  private isOpen = false;
  private isAutoplay = false;
  private autoplayTimer: number | null = null;
  private transitionToken = 0;
  private touchStartX = 0;

  private layerA: HTMLElement | null = null;
  private layerB: HTMLElement | null = null;
  private ambientImg: HTMLImageElement | null = null;
  private zoneEl: HTMLElement | null = null;
  private titleEl: HTMLElement | null = null;
  private subtitleEl: HTMLElement | null = null;
  private filmstripEl: HTMLElement | null = null;
  private autoplayBtn: HTMLButtonElement | null = null;
  private filterButtons: HTMLButtonElement[] = [];

  constructor(
    root: HTMLElement,
    projects: readonly ProjectClientDTO[],
    preloader: ImagePreloader
  ) {
    super(root);
    this.preloader = preloader;
    this.allItems = projects.flatMap((project) =>
      project.renders.map((render) => ({
        render,
        projectName: project.name,
        projectSlug: project.slug,
      }))
    );
  }

  protected mount(): void {
    this.layerA = this.root.querySelector<HTMLElement>('[data-cinema-layer="a"]');
    this.layerB = this.root.querySelector<HTMLElement>('[data-cinema-layer="b"]');
    this.ambientImg = this.root.querySelector<HTMLImageElement>('[data-cinema-ambient]');
    this.zoneEl = this.root.querySelector<HTMLElement>('[data-cinema-zone]');
    this.titleEl = this.root.querySelector<HTMLElement>('[data-cinema-title]');
    this.subtitleEl = this.root.querySelector<HTMLElement>('[data-cinema-subtitle]');
    this.filmstripEl = this.root.querySelector<HTMLElement>('[data-cinema-filmstrip]');
    this.autoplayBtn = this.root.querySelector<HTMLButtonElement>('[data-cinema-autoplay]');
    this.filterButtons = Array.from(
      this.root.querySelectorAll<HTMLButtonElement>('[data-cinema-filter]')
    );

    this.bindExternalTriggers();
    this.bindModalControls();
    this.registerCleanup(() => this.stopAutoplay());
  }

  /**
   * Conecta cualquier botón del documento marcado con data-open-cinema.
   */
  private bindExternalTriggers(): void {
    const triggers = document.querySelectorAll<HTMLElement>(
      '[data-open-cinema], [data-open-cinema-current]'
    );

    triggers.forEach((trigger) => {
      this.listen(trigger, 'click', () => {
        const filterSlug =
          trigger.dataset.openCinema ?? trigger.dataset.projectSlug ?? 'all';
        this.open(filterSlug, 0);
      });
    });
  }

  private bindModalControls(): void {
    const closeBtn = this.root.querySelector<HTMLButtonElement>('[data-cinema-close]');
    const prevBtn = this.root.querySelector<HTMLButtonElement>('[data-cinema-prev]');
    const nextBtn = this.root.querySelector<HTMLButtonElement>('[data-cinema-next]');
    const stage = this.root.querySelector<HTMLElement>('[data-cinema-stage]');

    if (closeBtn) this.listen(closeBtn, 'click', () => this.close());
    if (prevBtn) this.listen(prevBtn, 'click', () => this.step(-1));
    if (nextBtn) this.listen(nextBtn, 'click', () => this.step(1));
    if (this.autoplayBtn) {
      this.listen(this.autoplayBtn, 'click', () => this.toggleAutoplay());
    }

    this.filterButtons.forEach((btn) => {
      this.listen(btn, 'click', () => {
        const filter = btn.dataset.cinemaFilter ?? 'all';
        this.applyFilter(filter, 0);
      });
    });

    // Atajos de teclado profesionales
    this.listen(window, 'keydown', (event) => {
      if (!this.isOpen) return;
      const keyEvent = event as KeyboardEvent;

      if (keyEvent.key === 'Escape') {
        this.close();
      } else if (keyEvent.key === 'ArrowRight') {
        this.step(1);
      } else if (keyEvent.key === 'ArrowLeft') {
        this.step(-1);
      } else if (keyEvent.key === ' ') {
        keyEvent.preventDefault();
        this.toggleAutoplay();
      }
    });

    // Gestos táctiles sobre el escenario del visor
    if (stage) {
      this.listen(
        stage,
        'touchstart',
        (event) => {
          const touch = event as TouchEvent;
          this.touchStartX = touch.changedTouches[0]?.clientX ?? 0;
        },
        { passive: true }
      );

      this.listen(
        stage,
        'touchend',
        (event) => {
          const touch = event as TouchEvent;
          const delta = (touch.changedTouches[0]?.clientX ?? 0) - this.touchStartX;
          if (Math.abs(delta) > 50) {
            this.step(delta < 0 ? 1 : -1);
          }
        },
        { passive: true }
      );
    }
  }

  /**
   * Abre el visor filtrado por un proyecto específico o con los 36 renders completos.
   */
  public open(filterSlug = 'all', startIndex = 0): void {
    this.isOpen = true;
    this.root.classList.add('is-open');
    this.root.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    this.applyFilter(filterSlug, startIndex);
  }

  /**
   * Cierra el visor, detiene autoplay y restaura el desplazamiento de la página.
   */
  public close(): void {
    this.isOpen = false;
    this.stopAutoplay();
    this.root.classList.remove('is-open');
    this.root.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  private applyFilter(filterSlug: string, startIndex: number): void {
    this.filteredItems =
      filterSlug === 'all'
        ? [...this.allItems]
        : this.allItems.filter((item) => item.projectSlug === filterSlug);

    if (this.filteredItems.length === 0) {
      this.filteredItems = [...this.allItems];
    }

    this.filterButtons.forEach((btn) => {
      const active = (btn.dataset.cinemaFilter ?? 'all') === filterSlug;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
      if (active) {
        const container = btn.parentElement;
        if (container && container.scrollWidth > container.clientWidth) {
          const targetLeft = btn.offsetLeft - container.clientWidth / 2 + btn.clientWidth / 2;
          container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
        }
      }
    });

    this.buildFilmstrip();
    void this.showItem(startIndex, 'fade');
  }

  private buildFilmstrip(): void {
    if (!this.filmstripEl) return;

    const fragment = document.createDocumentFragment();
    this.filteredItems.forEach((item, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cinema-thumb';
      btn.dataset.thumbIndex = String(index);
      btn.setAttribute('aria-label', `${item.projectName} — ${item.render.title}`);

      const img = document.createElement('img');
      img.src = item.render.thumbUrl;
      img.alt = item.render.alt;
      img.loading = 'lazy';
      img.decoding = 'async';

      btn.appendChild(img);
      btn.addEventListener('click', () => {
        const direction = index > this.currentIndex ? 'next' : 'prev';
        void this.showItem(index, direction);
      });

      fragment.appendChild(btn);
    });

    this.filmstripEl.replaceChildren(fragment);
  }

  public step(offset: 1 | -1): void {
    const total = this.filteredItems.length;
    if (total === 0) return;
    const nextIndex = (this.currentIndex + offset + total) % total;
    void this.showItem(nextIndex, offset > 0 ? 'next' : 'prev');
  }

  private async showItem(index: number, direction: 'next' | 'prev' | 'fade'): Promise<void> {
    const item = this.filteredItems[index];
    if (!item || !this.layerA || !this.layerB) return;

    this.currentIndex = index;
    const token = ++this.transitionToken;

    this.syncCaptionAndThumbs(item, index);
    await this.preloader.preload(item.render.fullUrl);
    if (token !== this.transitionToken) return;

    const outgoing = this.activeLayer === 'a' ? this.layerA : this.layerB;
    const incoming = this.activeLayer === 'a' ? this.layerB : this.layerA;
    const incomingImg = incoming.querySelector('img');

    if (incomingImg) {
      incomingImg.src = item.render.fullUrl;
      incomingImg.alt = item.render.alt;
    }

    if (this.ambientImg) {
      this.ambientImg.src = item.render.thumbUrl;
    }

    incoming.classList.remove('is-active', 'is-leaving', 'is-entering-next', 'is-entering-prev');
    if (direction === 'next') incoming.classList.add('is-entering-next');
    if (direction === 'prev') incoming.classList.add('is-entering-prev');

    void incoming.offsetWidth;

    outgoing.classList.remove('is-active');
    outgoing.classList.add('is-leaving');

    incoming.classList.remove('is-entering-next', 'is-entering-prev');
    incoming.classList.add('is-active');

    this.activeLayer = this.activeLayer === 'a' ? 'b' : 'a';

    window.setTimeout(() => {
      if (outgoing !== (this.activeLayer === 'a' ? this.layerA : this.layerB)) {
        outgoing.classList.remove('is-leaving');
      }
    }, 850);

    // Precarga de imágenes vecinas (anterior y siguiente) para navegación instantánea
    const total = this.filteredItems.length;
    const nextUrl = this.filteredItems[(index + 1) % total]?.render.fullUrl;
    const prevUrl = this.filteredItems[(index - 1 + total) % total]?.render.fullUrl;
    void this.preloader.preloadBatch([nextUrl, prevUrl].filter(Boolean));
  }

  private syncCaptionAndThumbs(item: CinemaItem, index: number): void {
    if (this.zoneEl) this.zoneEl.textContent = item.render.zone;
    if (this.titleEl) this.titleEl.textContent = item.projectName;
    if (this.subtitleEl) this.subtitleEl.textContent = item.render.title;

    if (!this.filmstripEl) return;
    const thumbs = this.filmstripEl.querySelectorAll<HTMLButtonElement>('.cinema-thumb');
    thumbs.forEach((thumb, idx) => {
      const isCurrent = idx === index;
      thumb.classList.toggle('is-active', isCurrent);
      if (isCurrent) {
        thumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    });
  }

  private toggleAutoplay(): void {
    if (this.isAutoplay) {
      this.stopAutoplay();
    } else {
      this.isAutoplay = true;
      this.autoplayBtn?.classList.add('is-playing');
      this.autoplayBtn?.setAttribute('aria-pressed', 'true');
      this.autoplayTimer = window.setInterval(() => {
        if (this.isOpen) this.step(1);
      }, CinemaLightboxController.AUTOPLAY_MS);
    }
  }

  private stopAutoplay(): void {
    this.isAutoplay = false;
    this.autoplayBtn?.classList.remove('is-playing');
    this.autoplayBtn?.setAttribute('aria-pressed', 'false');
    if (this.autoplayTimer !== null) {
      window.clearInterval(this.autoplayTimer);
      this.autoplayTimer = null;
    }
  }
}
