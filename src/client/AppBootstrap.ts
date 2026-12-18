/**
 * @fileoverview Fachada de arranque (Composition Root del navegador) para la landing de 1515.
 * Deserializa el payload de dominio entregado por Astro e inicializa todos los controladores OOP.
 */

import type { ProjectClientDTO } from '@domain/models/Project';
import type { ServiceItemDTO } from '@domain/models/ServiceItem';
import type { BaseController } from './core/BaseController';
import { ImagePreloader } from './core/ImagePreloader';
import { CinemaLightboxController } from './controllers/CinemaLightboxController';
import { ContactFormController } from './controllers/ContactFormController';
import { HeroStageController } from './controllers/HeroStageController';
import { NavigationAndRevealController } from './controllers/NavigationAndRevealController';
import { PortfolioRibbonController } from './controllers/PortfolioRibbonController';
import { ServiceBackdropController } from './controllers/ServiceBackdropController';

interface AppBootstrapPayload {
  readonly projects: readonly ProjectClientDTO[];
  readonly services: readonly ServiceItemDTO[];
  readonly whatsappPhone: string;
  readonly email: string;
}

/**
 * Orquestador principal del ciclo de vida interactivo de la aplicación cliente.
 */
export class LandingApp {
  private readonly controllers: BaseController<Element>[] = [];
  private readonly preloader = new ImagePreloader();

  private constructor(private readonly payload: AppBootstrapPayload) {}

  /**
   * Punto de entrada único invocado desde la página Astro.
   */
  public static bootstrap(): LandingApp | null {
    const dataNode = document.getElementById('app-bootstrap-data');
    if (!dataNode?.textContent) return null;

    try {
      const payload = JSON.parse(dataNode.textContent) as AppBootstrapPayload;
      const app = new LandingApp(payload);
      app.mountAll();
      return app;
    } catch (error) {
      console.error('[1515 LandingApp] Error inicializando el payload de datos:', error);
      return null;
    }
  }

  /**
   * Instancia e inicializa cada controlador sobre su nodo raíz correspondiente.
   */
  public mountAll(): void {
    this.controllers.push(new NavigationAndRevealController(document.body));

    const heroRoot = document.querySelector<HTMLElement>('[data-hero-stage]');
    if (heroRoot) {
      this.controllers.push(
        new HeroStageController(heroRoot, this.payload.projects, this.preloader)
      );
    }

    const ribbonRoot = document.querySelector<HTMLElement>('[data-portfolio-ribbon]');
    if (ribbonRoot) {
      this.controllers.push(
        new PortfolioRibbonController(ribbonRoot, this.payload.projects, this.preloader)
      );
    }

    const servicesRoot = document.querySelector<HTMLElement>('[data-services-stage]');
    if (servicesRoot) {
      this.controllers.push(
        new ServiceBackdropController(
          servicesRoot,
          this.payload.services,
          this.payload.whatsappPhone,
          this.preloader
        )
      );
    }

    const cinemaRoot = document.querySelector<HTMLElement>('[data-cinema-modal]');
    if (cinemaRoot) {
      this.controllers.push(
        new CinemaLightboxController(cinemaRoot, this.payload.projects, this.preloader)
      );
    }

    const contactForm = document.querySelector<HTMLFormElement>('[data-contact-form]');
    if (contactForm) {
      this.controllers.push(
        new ContactFormController(contactForm, this.payload.whatsappPhone, this.payload.email)
      );
    }

    for (const controller of this.controllers) {
      controller.init();
    }
  }

  /**
   * Libera ordenadamente todos los controladores registrados.
   */
  public dispose(): void {
    for (const controller of this.controllers) {
      controller.destroy();
    }
    this.controllers.length = 0;
  }
}
