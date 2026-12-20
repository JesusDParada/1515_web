/**
 * @fileoverview Controlador de navegación flotante, menú móvil, revelado progresivo
 * por scroll y contadores numéricos animados (+8, +100, +20).
 */

import { BaseController } from '@client/core/BaseController';

export class NavigationAndRevealController extends BaseController {
  private navEl: HTMLElement | null = null;
  private drawerEl: HTMLElement | null = null;
  private toggleBtn: HTMLButtonElement | null = null;
  private navLinks: HTMLAnchorElement[] = [];

  protected mount(): void {
    this.navEl = document.querySelector<HTMLElement>('[data-site-nav]');
    this.drawerEl = document.querySelector<HTMLElement>('[data-mobile-drawer]');
    this.toggleBtn = document.querySelector<HTMLButtonElement>('[data-mobile-menu-toggle]');
    this.navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.site-nav__link'));

    this.setupScrollHeader();
    this.setupMobileMenu();
    this.setupScrollReveal();
    this.setupMetricCounters();
    this.setupActiveSectionSpy();
  }

  private setupScrollHeader(): void {
    const syncNav = () => {
      this.navEl?.classList.toggle('is-scrolled', window.scrollY > 40);
    };

    syncNav();
    this.listen(window, 'scroll', syncNav, { passive: true });
  }

  private setupMobileMenu(): void {
    if (!this.drawerEl || !this.toggleBtn) return;

    const setOpen = (open: boolean) => {
      this.drawerEl?.classList.toggle('is-open', open);
      this.drawerEl?.setAttribute('aria-hidden', String(!open));
      this.toggleBtn?.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    };

    this.listen(this.toggleBtn, 'click', () => {
      const next = !this.drawerEl?.classList.contains('is-open');
      setOpen(next);
    });

    const closers = this.drawerEl.querySelectorAll<HTMLElement>('[data-mobile-menu-close]');
    closers.forEach((closer) => {
      this.listen(closer, 'click', () => setOpen(false));
    });

    this.listen(window, 'keydown', (event) => {
      const keyEvent = event as KeyboardEvent;
      if (keyEvent.key === 'Escape' && this.drawerEl?.classList.contains('is-open')) {
        setOpen(false);
      }
    });
  }

  private setupScrollReveal(): void {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (targets.length === 0) return;

    if (this.prefersReducedMotion()) {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const revealInView = () => {
      const viewportLimit = window.innerHeight * 1.18;
      for (const el of targets) {
        if (el.classList.contains('is-visible')) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= viewportLimit && rect.bottom >= -160) {
          el.classList.add('is-visible');
        }
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.01, rootMargin: '160px 0px 160px 0px' }
    );

    targets.forEach((el) => observer.observe(el));
    revealInView();
    this.listen(window, 'scroll', revealInView, { passive: true });
    this.registerCleanup(() => observer.disconnect());
  }

  private setupMetricCounters(): void {
    const counters = Array.from(document.querySelectorAll<HTMLElement>('[data-counter-target]'));
    if (counters.length === 0) return;

    const animateCounter = (el: HTMLElement) => {
      const target = Number(el.dataset.counterTarget ?? '0');
      if (this.prefersReducedMotion() || target <= 0) {
        el.textContent = String(target);
        return;
      }

      const duration = 1250;
      const startTime = performance.now();

      const frame = (now: number) => {
        const elapsed = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - elapsed, 3);
        el.textContent = String(Math.round(eased * target));
        if (elapsed < 1) {
          requestAnimationFrame(frame);
        }
      };

      requestAnimationFrame(frame);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            animateCounter(entry.target as HTMLElement);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.4 }
    );

    counters.forEach((el) => observer.observe(el));
    this.registerCleanup(() => observer.disconnect());
  }

  private setupActiveSectionSpy(): void {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('main > section[id]'));
    if (sections.length === 0 || this.navLinks.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.getAttribute('id');
          this.navLinks.forEach((link) => {
            link.classList.toggle('is-active', link.getAttribute('href') === `#${id}`);
          });
        }
      },
      { threshold: 0.38 }
    );

    sections.forEach((section) => observer.observe(section));
    this.registerCleanup(() => observer.disconnect());
  }
}
