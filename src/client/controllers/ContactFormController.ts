/**
 * @fileoverview Controlador del formulario flotante de Agenda tu Diagnóstico.
 * Valida los datos del visitante y abre un mensaje preestructurado en WhatsApp o correo.
 */

import { BaseController } from '@client/core/BaseController';

interface InquiryFormData {
  readonly name: string;
  readonly projectType: string;
  readonly service: string;
  readonly message: string;
}

export class ContactFormController extends BaseController<HTMLFormElement> {
  private readonly whatsappPhone: string;
  private readonly email: string;
  private feedbackEl: HTMLElement | null = null;

  constructor(form: HTMLFormElement, whatsappPhone: string, email: string) {
    super(form);
    this.whatsappPhone = whatsappPhone;
    this.email = email;
  }

  protected mount(): void {
    this.feedbackEl = this.root.querySelector<HTMLElement>('[data-form-feedback]');
    const emailBtn = this.root.querySelector<HTMLButtonElement>('[data-submit-email]');

    this.listen(this.root, 'submit', (event) => {
      event.preventDefault();
      this.dispatchInquiry('whatsapp');
    });

    if (emailBtn) {
      this.listen(emailBtn, 'click', () => {
        this.dispatchInquiry('email');
      });
    }
  }

  private readAndValidate(): InquiryFormData | null {
    const raw = new FormData(this.root);
    const name = String(raw.get('name') ?? '').trim();
    const projectType = String(raw.get('projectType') ?? '').trim();
    const service = String(raw.get('service') ?? '').trim();
    const message = String(raw.get('message') ?? '').trim();

    if (name.length < 2) {
      this.setFeedback('Por favor ingresa tu nombre o el de tu empresa para iniciar el diagnóstico.');
      this.root.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
      return null;
    }

    return { name, projectType, service, message };
  }

  private dispatchInquiry(channel: 'whatsapp' | 'email'): void {
    const data = this.readAndValidate();
    if (!data) return;

    const formattedText = [
      `Hola equipo 1515 Arquitectura & Construcción, soy ${data.name}.`,
      `Tipo de proyecto: ${data.projectType}.`,
      `Servicio principal: ${data.service}.`,
      data.message ? `Detalles: ${data.message}` : 'Quisiera agendar un diagnóstico inicial.',
    ].join('\n');

    if (channel === 'whatsapp') {
      const url = `https://wa.me/${this.whatsappPhone}?text=${encodeURIComponent(formattedText)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      this.setFeedback('Redirigiendo a WhatsApp con los detalles de tu diagnóstico...');
    } else {
      const subject = `Diagnóstico de proyecto (${data.projectType}) — ${data.name}`;
      const mailto = `mailto:${this.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(formattedText)}`;
      window.location.href = mailto;
      this.setFeedback('Abriendo tu cliente de correo con la solicitud preparada...');
    }
  }

  private setFeedback(message: string): void {
    if (this.feedbackEl) {
      this.feedbackEl.textContent = message;
    }
  }
}
