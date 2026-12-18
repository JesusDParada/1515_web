/**
 * @fileoverview Controlador del escenario Hero full-bleed con tríptico arquitectónico.
 * Orquesta las transiciones sincronizadas entre proyectos, barra de progreso en vivo,
 * controles flotantes, gestos táctiles y precarga anticipada del siguiente proyecto.
 */

import type { ProjectClientDTO } from '@domain/models/Project';
import { BaseController } from '@client/core/BaseController';
import { DualLayerRenderer, type TransitionDirection } from '@client/core/DualLayerRenderer';
import type { ImagePreloader } from '@client/core/ImagePreloader';

export class HeroStageController extends BaseController {
  private static readonly AUTOPLAY_DURATION_MS = 6800;

  private readonly projects: readonly ProjectClientDTO[];
  private readonly preloader: ImagePreloader;
  private readonly panels: DualLayerRenderer[] = [];

  private currentIndex = 0;
  private isPlaying = true;
  private autoplayTimer: number | null = null;
  private touchStartX = 0;

  private tabs: HTMLButtonElement[] = [];
  private switcherEl: HTMLElement | null = null;
  private categoryEl: HTMLElement | null = null;
  private taglineEl: HTMLElement | null = null;
  private galleryBtn: HTMLButtonElement | null = null;
  private galleryLabelEl: HTMLElement | null = null;
  private playToggleBtn: HTMLButtonElement | null = null;

  constructor(
    root: HTMLElement,
    projects: readonly ProjectClientDTO[],
    preloader: ImagePreloader
  ) {
    super(root);
    this.projects = projects;
    this.preloader = preloader;
  }

  protected mount(): void {
    if (this.projects.length === 0) return;

    this.root.style.setProperty('--hero-duration', `${HeroStageController.AUTOPLAY_DURATION_MS}ms`);

    const panelNodes = Array.from(this.root.querySelectorAll<HTMLElement>('[data-hero-panel]'));
    for (const panelEl of panelNodes) {
      this.panels.push(
        new DualLayerRenderer(panelEl, this.preloader, {
          layerSelector: 'data-layer',
          enableCurtain: true,
          enableKenBurns: !this.prefersReducedMotion(),
        })
      );
    }

    this.tabs = Array.from(this.root.querySelectorAll<HTMLButtonElement>('[data-hero-tab]'));
    this.switcherEl = this.root.querySelector<HTMLElement>('[data-hero-switcher]');
    this.categoryEl = this.root.querySelector<HTMLElement>('[data-hero-project-category]');
    this.taglineEl = this.root.querySelector<HTMLElement>('[data-hero-project-tagline]');
    this.galleryBtn = this.root.querySelector<HTMLButtonElement>('[data-open-cinema-current]');
    this.galleryLabelEl = this.root.querySelector<HTMLElement>('[data-hero-gallery-label]');
    this.playToggleBtn = this.root.querySelector<HTMLButtonElement>('[data-hero-toggle-play]');

    this.bindControls();
    this.preloadNeighborProjects(0);

    if (this.prefersReducedMotion()) {
      this.setPlaying(false);
    } else {
      this.restartProgressAnimation();
      this.scheduleNext();
    }

    this.registerCleanup(() => this.clearTimer());
  }

  /**
   * Enlaza pestañas de proyectos, flechas, pausa, visibilidad de pestaña y gestos táctiles.
   */
  private bindControls(): void {
    this.tabs.forEach((tab, index) => {
      this.listen(tab, 'click', () => {
        if (index === this.currentIndex) return;
        const direction: TransitionDirection = index > this.currentIndex ? 'next' : 'prev';
        void this.goToProject(index, direction);
      });
    });

    const prevBtn = this.root.querySelector<HTMLButtonElement>('[data-hero-prev]');
    const nextBtn = this.root.querySelector<HTMLButtonElement>('[data-hero-next]');

    if (prevBtn) {
      this.listen(prevBtn, 'click', () => this.step(-1));
    }

    if (nextBtn) {
      this.listen(nextBtn, 'click', () => this.step(1));
    }

    if (this.playToggleBtn) {
      this.listen(this.playToggleBtn, 'click', () => this.setPlaying(!this.isPlaying));
    }

    // Pausa inteligente cuando el usuario cambia de pestaña del navegador
    this.listen(document, 'visibilitychange', () => {
      if (document.hidden) {
        this.clearTimer();
      } else if (this.isPlaying) {
        this.restartProgressAnimation();
        this.scheduleNext();
      }
    });

    // Soporte táctil swipe izquierda / derecha en dispositivos móviles
    this.listen(
      this.root,
      'touchstart',
      (event) => {
        const touchEvent = event as TouchEvent;
        this.touchStartX = touchEvent.changedTouches[0]?.clientX ?? 0;
      },
      { passive: true }
    );

    this.listen(
      this.root,
      'touchend',
      (event) => {
        const touchEvent = event as TouchEvent;
        const endX = touchEvent.changedTouches[0]?.clientX ?? 0;
        const delta = endX - this.touchStartX;
        if (Math.abs(delta) > 55) {
          this.step(delta < 0 ? 1 : -1);
        }
      },
      { passive: true }
    );
  }

  /**
   * Avanza o retrocede circularmente entre proyectos.
   */
  public step(offset: 1 | -1): void {
    const total = this.projects.length;
    const nextIndex = (this.currentIndex + offset + total) % total;
    const direction: TransitionDirection = offset > 0 ? 'next' : 'prev';
    void this.goToProject(nextIndex, direction);
  }

  /**
   * Ejecuta la transición coordinada de los 3 paneles y la información flotante.
   */
  public async goToProject(index: number, direction: TransitionDirection = 'next'): Promise<void> {
    const project = this.projects[index];
    if (!project) return;

    this.currentIndex = index;
    this.clearTimer();
    this.syncUIState(project, index);

    // Transición escalonada sobre los 3 paneles (el delay está coreografiado en CSS)
    await Promise.all(
      this.panels.map((renderer, panelIdx) => {
        const render = project.triptych[panelIdx] ?? project.renders[0];
        return renderer.transitionTo(render, direction);
      })
    );

    this.preloadNeighborProjects(index);

    if (this.isPlaying) {
      this.restartProgressAnimation();
      this.scheduleNext();
    }
  }

  /**
   * Actualiza los textos, pestañas activas y enlace contextual de galería.
   */
  private syncUIState(project: ProjectClientDTO, activeIndex: number): void {
    this.tabs.forEach((tab, idx) => {
      const isActive = idx === activeIndex;
      tab.classList.toggle('is-active', isActive);
      tab.setAttribute('aria-selected', String(isActive));

      const fill = tab.querySelector<HTMLElement>('[data-hero-progress]');
      if (fill && !isActive) {
        fill.classList.remove('is-running', 'is-paused');
      }
    });

    // Centramos horizontalmente la pestaña activa en pantallas estrechas sin alterar el scroll vertical
    const activeTab = this.tabs[activeIndex];
    if (this.switcherEl && activeTab && this.switcherEl.scrollWidth > this.switcherEl.clientWidth) {
      const targetLeft =
        activeTab.offsetLeft - this.switcherEl.clientWidth / 2 + activeTab.clientWidth / 2;
      this.switcherEl.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }

    if (this.categoryEl) {
      this.categoryEl.textContent = project.category;
    }

    if (this.taglineEl) {
      this.taglineEl.textContent = project.tagline;
    }

    if (this.galleryBtn) {
      this.galleryBtn.dataset.projectSlug = project.slug;
    }

    if (this.galleryLabelEl) {
      this.galleryLabelEl.textContent = 'Mira más imágenes aquí';
    }
  }

  /**
   * Alterna el estado de reproducción automática sincronizado con la barra de progreso.
   */
  private setPlaying(playing: boolean): void {
    this.isPlaying = playing;

    if (this.playToggleBtn) {
      this.playToggleBtn.classList.toggle('is-paused', !playing);
      this.playToggleBtn.setAttribute('aria-pressed', String(!playing));
    }

    const activeFill = this.tabs[this.currentIndex]?.querySelector<HTMLElement>('[data-hero-progress]');
    if (playing) {
      activeFill?.classList.remove('is-paused');
      this.restartProgressAnimation();
      this.scheduleNext();
    } else {
      activeFill?.classList.add('is-paused');
      this.clearTimer();
    }
  }

  private restartProgressAnimation(): void {
    const activeFill = this.tabs[this.currentIndex]?.querySelector<HTMLElement>('[data-hero-progress]');
    if (!activeFill) return;

    activeFill.classList.remove('is-running', 'is-paused');
    void activeFill.offsetWidth;
    activeFill.classList.add('is-running');
  }

  private scheduleNext(): void {
    this.clearTimer();
    this.autoplayTimer = window.setTimeout(() => {
      this.step(1);
    }, HeroStageController.AUTOPLAY_DURATION_MS);
  }

  private clearTimer(): void {
    if (this.autoplayTimer !== null) {
      window.clearTimeout(this.autoplayTimer);
      this.autoplayTimer = null;
    }
  }

  /**
   * Precarga anticipadamente el tríptico del siguiente proyecto para transiciones sin espera.
   */
  private preloadNeighborProjects(currentIndex: number): void {
    const nextProject = this.projects[(currentIndex + 1) % this.projects.length];
    if (!nextProject) return;
    void this.preloader.preloadBatch(nextProject.triptych.map((item) => item.fullUrl));
  }
}
