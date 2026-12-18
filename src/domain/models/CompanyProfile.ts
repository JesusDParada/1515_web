/**
 * @fileoverview Entidad de dominio con el perfil corporativo oficial de 1515 (Brochure 2026).
 */

export interface CompanyMetric {
  readonly value: number;
  readonly prefix: string;
  readonly label: string;
  readonly detail: string;
}

export interface ContactChannel {
  readonly phoneDisplay: string;
  readonly phoneRaw: string;
  readonly email: string;
  readonly websiteDisplay: string;
  readonly websiteUrl: string;
  readonly address: string;
  readonly city: string;
  readonly country: string;
}

export interface CompanyProfileProps {
  readonly shortBrand: string;
  readonly spokenBrand: string;
  readonly fullName: string;
  readonly portfolioEdition: string;
  readonly heroHeadlineTop: string;
  readonly heroHeadlineBottom: string;
  readonly mainSlogan: string;
  readonly secondaryTagline: string;
  readonly greeting: string;
  readonly introSummary: string;
  readonly aboutParagraphs: readonly string[];
  readonly manifestoStatement: string;
  readonly experienceHeadline: string;
  readonly experienceParagraphs: readonly string[];
  readonly servicesLead: string;
  readonly servicesFootnote: string;
  readonly processLead: string;
  readonly processConclusion: string;
  readonly agendaLead: string;
  readonly agendaCallout: string;
  readonly closingHeadline: string;
  readonly metrics: readonly CompanyMetric[];
  readonly contact: ContactChannel;
}

/**
 * Encapsula toda la identidad verbal, métricas verificadas y canales de contacto
 * extraídos del brochure oficial 2026 de 1515 Arquitectura & Construcción.
 */
export class CompanyProfile {
  public readonly shortBrand: string;
  public readonly spokenBrand: string;
  public readonly fullName: string;
  public readonly portfolioEdition: string;
  public readonly heroHeadlineTop: string;
  public readonly heroHeadlineBottom: string;
  public readonly mainSlogan: string;
  public readonly secondaryTagline: string;
  public readonly greeting: string;
  public readonly introSummary: string;
  public readonly aboutParagraphs: readonly string[];
  public readonly manifestoStatement: string;
  public readonly experienceHeadline: string;
  public readonly experienceParagraphs: readonly string[];
  public readonly servicesLead: string;
  public readonly servicesFootnote: string;
  public readonly processLead: string;
  public readonly processConclusion: string;
  public readonly agendaLead: string;
  public readonly agendaCallout: string;
  public readonly closingHeadline: string;
  public readonly metrics: readonly CompanyMetric[];
  public readonly contact: ContactChannel;

  constructor(props: CompanyProfileProps) {
    this.shortBrand = props.shortBrand;
    this.spokenBrand = props.spokenBrand;
    this.fullName = props.fullName;
    this.portfolioEdition = props.portfolioEdition;
    this.heroHeadlineTop = props.heroHeadlineTop;
    this.heroHeadlineBottom = props.heroHeadlineBottom;
    this.mainSlogan = props.mainSlogan;
    this.secondaryTagline = props.secondaryTagline;
    this.greeting = props.greeting;
    this.introSummary = props.introSummary;
    this.aboutParagraphs = Object.freeze([...props.aboutParagraphs]);
    this.manifestoStatement = props.manifestoStatement;
    this.experienceHeadline = props.experienceHeadline;
    this.experienceParagraphs = Object.freeze([...props.experienceParagraphs]);
    this.servicesLead = props.servicesLead;
    this.servicesFootnote = props.servicesFootnote;
    this.processLead = props.processLead;
    this.processConclusion = props.processConclusion;
    this.agendaLead = props.agendaLead;
    this.agendaCallout = props.agendaCallout;
    this.closingHeadline = props.closingHeadline;
    this.metrics = Object.freeze([...props.metrics]);
    this.contact = Object.freeze({ ...props.contact });
  }

  /**
   * Construye un enlace directo a WhatsApp con mensaje prellenado y codificado.
   */
  public buildWhatsAppUrl(message?: string): string {
    const defaultMessage =
      'Hola equipo 1515 Arquitectura & Construcción, me gustaría agendar un diagnóstico para mi proyecto.';
    const encoded = encodeURIComponent(message ?? defaultMessage);
    return `https://wa.me/${this.contact.phoneRaw}?text=${encoded}`;
  }

  /**
   * Construye un enlace mailto estructurado para cotizaciones o consultas formales.
   */
  public buildMailtoUrl(subject?: string, body?: string): string {
    const query = new URLSearchParams();
    query.set('subject', subject ?? 'Diagnóstico de proyecto — 1515 Arquitectura & Construcción');
    if (body) {
      query.set('body', body);
    }
    return `mailto:${this.contact.email}?${query.toString()}`;
  }

  /**
   * Genera un enlace a Google Maps con la dirección oficial del estudio en Bucaramanga.
   */
  public buildMapsUrl(): string {
    const query = encodeURIComponent(
      `${this.contact.address}, ${this.contact.city}, ${this.contact.country}`
    );
    return `https://www.google.com/maps/search/?api=1&query=${query}`;
  }
}
