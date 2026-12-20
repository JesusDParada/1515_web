/**
 * @fileoverview Controlador del muro arquitectónico expansivo de proyectos (Sección 04).
 * Orquesta la expansión fluida por fila en escritorio, el ciclo automático de renders
 * con cross-fade suave y el botón manual de cambio de vista sobre cada proyecto.
 */

import type { ProjectClientDTO } from '@domain/models/Project';
import { BaseController } from '@client/core/BaseController';
import { DualLayerRenderer } from '@client/core/DualLayerRenderer';
import type { ImagePreloader } from '@client/core/ImagePreloader';

interface RibbonSlideState {
  readonly element: HTMLElement;
  readonly rowIndex: number;
  readonly project: ProjectClientDTO;
  readonly renderer: DualLayerRenderer;
  readonly zoneEl: HTMLElement | null;
  renderIndex: number;
}

export class PortfolioRibbonController extends BaseController {
  private static readonly AMBIENT_CYCLE_MS = 4800;

  private readonly projects: readonly ProjectClientDTO[];
  private readonly preloader: ImagePreloader;
  private readonly slides: RibbonSlideState[] = [];
  private readonly expandedByRow = new Map<number, number>();

  private activeSlideIndex = 0;
  private cycleTimer: number | null = null;
  private isVisible = false;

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
    const slideNodes = Array.from(this.root.querySelectorAll<HTMLElement>('[data-ribbon-slide]'));

    slideNodes.forEach((element, idx) => {
      const slug = element.dataset.ribbonSlide;
      const rowIndex = Number(element.dataset.ribbonRowIndex ?? '0');
      const project = this.projects.find((item) => item.slug === slug);
      if (!project) return;

      const mediaContainer = element.querySelector<HTMLElement>('.ribbon-slide__media');
      if (!mediaContainer) return;

      const renderer = new DualLayerRenderer(mediaContainer, this.preloader, {
        layerSelector: 'data-slide-layer',
        enableCurtain: false,
        enableKenBurns: false,
      });

      const coverIndex = Math.max(
        0,
        project.renders.findIndex((r) => r.slug === project.cover.slug)
      );

      const state: RibbonSlideState = {
        element,
        rowIndex,
        project,
        renderer,
        zoneEl: element.querySelector<HTMLElement>('[data-slide-zone]'),
        renderIndex: coverIndex,
      };

      this.slides.push(state);
      if (element.classList.contains('is-expanded')) {
        this.expandedByRow.set(rowIndex, idx);
      }

      // Expansión fluida al pasar el cursor en escritorio o tocar un panel
      this.listen(element, 'mouseenter', () => {
        if (window.innerWidth > 1080) {
          this.expandSlide(idx);
        }
      });

      this.listen(element, 'click', (event) => {
        const target = event.target as HTMLElement;
        if (target.closest('button, a')) return;
        this.expandSlide(idx);
      });

      const cycleBtn = element.querySelector<HTMLButtonElement>('[data-ribbon-cycle]');
      if (cycleBtn) {
        this.listen(cycleBtn, 'click', (event) => {
          event.stopPropagation();
          void this.cycleSlideRender(idx);
        });
      }
    });

    const observer = new IntersectionObserver(
      (entries) => {
        this.isVisible = entries.some((entry) => entry.isIntersecting);
        if (this.isVisible && !this.prefersReducedMotion()) {
          this.startCycleTimer();
        } else {
          this.stopCycleTimer();
        }
      },
      { threshold: 0.15 }
    );

    observer.observe(this.root);
    this.registerCleanup(() => {
      observer.disconnect();
      this.stopCycleTimer();
    });
  }

  /**
   * Expande suavemente la columna seleccionada dentro de su fila y precarga su siguiente render.
   */
  public expandSlide(index: number): void {
    const targetSlide = this.slides[index];
    if (!targetSlide) return;

    this.activeSlideIndex = index;
    const prevRowExpanded = this.expandedByRow.get(targetSlide.rowIndex);
    if (prevRowExpanded === index) return;

    this.expandedByRow.set(targetSlide.rowIndex, index);

    this.slides.forEach((slide, idx) => {
      if (slide.rowIndex === targetSlide.rowIndex) {
        slide.element.classList.toggle('is-expanded', idx === index);
      }
    });

    const nextRender =
      targetSlide.project.renders[(targetSlide.renderIndex + 1) % targetSlide.project.renders.length];
    if (nextRender) {
      void this.preloader.preload(nextRender.fullUrl);
    }

    if (this.isVisible && !this.prefersReducedMotion()) {
      this.startCycleTimer();
    }
  }

  /**
   * Avanza al siguiente render del proyecto con cross-fade fluido y actualiza la etiqueta de zona.
   */
  private async cycleSlideRender(slideIndex: number): Promise<void> {
    const slide = this.slides[slideIndex];
    if (!slide || slide.project.renders.length <= 1) return;

    slide.renderIndex = (slide.renderIndex + 1) % slide.project.renders.length;
    const render = slide.project.renders[slide.renderIndex];

    if (slide.zoneEl) {
      slide.zoneEl.textContent = render.zone;
    }

    await slide.renderer.transitionTo(render, 'fade');

    const upcoming =
      slide.project.renders[(slide.renderIndex + 1) % slide.project.renders.length];
    if (upcoming) {
      void this.preloader.preload(upcoming.fullUrl);
    }
  }

  private startCycleTimer(): void {
    this.stopCycleTimer();
    this.cycleTimer = window.setInterval(() => {
      if (document.hidden || !this.isVisible) return;
      void this.cycleSlideRender(this.activeSlideIndex);
    }, PortfolioRibbonController.AMBIENT_CYCLE_MS);
  }

  private stopCycleTimer(): void {
    if (this.cycleTimer !== null) {
      window.clearInterval(this.cycleTimer);
      this.cycleTimer = null;
    }
  }
}
