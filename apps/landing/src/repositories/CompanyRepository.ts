/**
 * @fileoverview Repositorio de información corporativa, servicios y metodología
 * extraídos del Brochure Oficial de 1515 Arquitectura & Construcción,
 * sintetizados para una lectura ágil y visual sobre renders full-bleed.
 */

import { CompanyProfile } from '@domain/models/CompanyProfile';
import { ProcessStage } from '@domain/models/ProcessStage';
import { ServiceItem } from '@domain/models/ServiceItem';
import { ProjectRepository } from './ProjectRepository';

/**
 * Repositorio Singleton que provee el perfil corporativo, los 6 servicios
 * y las 3 etapas del proceso de trabajo vinculadas a renders reales.
 */
export class CompanyRepository {
  private static instance: CompanyRepository | null = null;
  private readonly profile: CompanyProfile;
  private readonly services: readonly ServiceItem[];
  private readonly processStages: readonly ProcessStage[];

  private constructor() {
    const projectRepo = ProjectRepository.getInstance();
    this.profile = this.buildProfile();
    this.services = Object.freeze(this.buildServices(projectRepo));
    this.processStages = Object.freeze(this.buildProcessStages(projectRepo));
  }

  /**
   * Obtiene la instancia única del repositorio corporativo.
   */
  public static getInstance(): CompanyRepository {
    if (!CompanyRepository.instance) {
      CompanyRepository.instance = new CompanyRepository();
    }
    return CompanyRepository.instance;
  }

  /**
   * Retorna el perfil corporativo completo de 1515.
   */
  public getProfile(): CompanyProfile {
    return this.profile;
  }

  /**
   * Retorna las 6 líneas de servicio con sus renders asociados.
   */
  public getServices(): readonly ServiceItem[] {
    return this.services;
  }

  /**
   * Retorna las 3 etapas metodológicas (Diagnóstico, Diseño, Ejecución).
   */
  public getProcessStages(): readonly ProcessStage[] {
    return this.processStages;
  }

  private buildProfile(): CompanyProfile {
    return new CompanyProfile({
      shortBrand: '1515',
      spokenBrand: 'QUINCE QUINCE',
      fullName: '1515 Arquitectura & Construcción',
      portfolioEdition: '',
      heroHeadlineTop: 'Ideas que se diseñan.',
      heroHeadlineBottom: 'Espacios que se construyen.',
      mainSlogan: 'Ideas que se diseñan. Espacios que se construyen.',
      secondaryTagline: '+8 años diseñando y construyendo.',
      greeting: '1515 Arquitectura & Construcción',
      introSummary:
        'Diseñamos, planificamos y construimos proyectos con intención, del concepto a la obra.',
      aboutParagraphs: [
        'Más de 8 años transformando ideas en espacios comerciales y residenciales pensados para funcionar, impactar y perdurar.',
      ],
      manifestoStatement: 'En 1515 no improvisamos. Creamos espacios con intención.',
      experienceHeadline: 'No diseñamos solo espacios, diseñamos experiencias.',
      experienceParagraphs: [
        'Cada detalle tiene propósito y define cómo se vive, se recorre y se siente el lugar.',
      ],
      servicesLead: 'Todo en un solo lugar, sin improvisación.',
      servicesFootnote: 'Todo en un solo lugar, sin improvisación.',
      processLead: 'Proceso claro de principio a fin.',
      processConclusion: 'Orden, criterio y control de inicio a fin.',
      agendaLead: '¿Listo para diseñar, remodelar o construir?',
      agendaCallout: 'Agenda tu diagnóstico y empecemos tu proyecto.',
      closingHeadline: 'Hablemos de tu proyecto',
      metrics: [
        {
          value: 8,
          prefix: '+',
          label: 'Años de experiencia',
          detail: '',
        },
        {
          value: 100,
          prefix: '+',
          label: 'Proyectos comerciales',
          detail: '',
        },
        {
          value: 20,
          prefix: '+',
          label: 'Proyectos residenciales',
          detail: '',
        },
      ],
      contact: {
        phoneDisplay: '+57 315 755 2035',
        phoneRaw: '573157552035',
        email: 'gerencia.1515arquitectura@gmail.com',
        websiteDisplay: 'www.1515arquitectura.com',
        websiteUrl: 'https://www.1515arquitectura.com',
        address: 'Cra 26 # 36 - 12',
        city: 'Bucaramanga',
        country: 'Colombia',
      },
    });
  }

  private buildServices(projectRepo: ProjectRepository): ServiceItem[] {
    return [
      new ServiceItem({
        number: '01',
        slug: 'diseno-interiorismo',
        title: 'Diseño arquitectónico e interiorismo',
        description:
          'Espacios funcionales y memorables que reflejan tu marca o estilo de vida.',
        deliverables: ['Concepto espacial', 'Renders 3D', 'Iluminación'],
        backdrop: projectRepo.findRenderBySlug('brune-10'),
        secondaryBackdrop: projectRepo.findRenderBySlug('essen-11'),
      }),
      new ServiceItem({
        number: '02',
        slug: 'planimetria-desarrollo-tecnico',
        title: 'Planimetría y desarrollo técnico',
        description:
          'Planos y detalles constructivos precisos para ejecutar sin errores.',
        deliverables: ['Planos técnicos', 'Detalles constructivos', 'Coordinación'],
        backdrop: projectRepo.findRenderBySlug('quo-06'),
        secondaryBackdrop: projectRepo.findRenderBySlug('showroom-04'),
      }),
      new ServiceItem({
        number: '03',
        slug: 'consultoria-diagnostico',
        title: 'Consultoría y diagnóstico',
        description:
          'Orientación estratégica para tomar decisiones inteligentes antes de invertir.',
        deliverables: ['Diagnóstico', 'Viabilidad', 'Criterio técnico'],
        backdrop: projectRepo.findRenderBySlug('sixxta-02'),
        secondaryBackdrop: projectRepo.findRenderBySlug('bestbarre-01'),
      }),
      new ServiceItem({
        number: '04',
        slug: 'ejecucion-obra-civil',
        title: 'Ejecución de obra civil',
        description:
          'Construimos con control, calidad y cumplimiento fiel al diseño.',
        deliverables: ['Obra integral', 'Control de acabados', 'Supervisión'],
        backdrop: projectRepo.findRenderBySlug('sneyco-07'),
        secondaryBackdrop: projectRepo.findRenderBySlug('sneyco-06'),
      }),
      new ServiceItem({
        number: '05',
        slug: 'administracion-proyectos',
        title: 'Administración de proyectos',
        description:
          'Coordinamos tiempos, presupuesto y proveedores para resultados predecibles.',
        deliverables: ['Cronograma', 'Presupuesto', 'Seguimiento'],
        backdrop: projectRepo.findRenderBySlug('showroom-03'),
        secondaryBackdrop: projectRepo.findRenderBySlug('agostino-01'),
      }),
      new ServiceItem({
        number: '06',
        slug: 'licencias-permisos',
        title: 'Licencias y permisos de construcción',
        description:
          'Gestionamos trámites normativos y curaduría con total respaldo legal.',
        deliverables: ['Normativa', 'Curaduría', 'Gestión legal'],
        backdrop: projectRepo.findRenderBySlug('sneyco-05'),
        secondaryBackdrop: projectRepo.findRenderBySlug('brune-24'),
      }),
    ];
  }

  private buildProcessStages(projectRepo: ProjectRepository): ProcessStage[] {
    return [
      new ProcessStage({
        stepNumber: '01',
        slug: 'diagnostico',
        title: 'Diagnóstico',
        focusLabel: 'Estrategia',
        summary: 'Entendemos tu espacio y definimos la estrategia correcta.',
        backdrop: projectRepo.findRenderBySlug('agostino-01'),
      }),
      new ProcessStage({
        stepNumber: '02',
        slug: 'diseno',
        title: 'Diseño',
        focusLabel: 'Arquitectura',
        summary: 'Proyectamos espacios funcionales pensados hasta el último detalle.',
        backdrop: projectRepo.findRenderBySlug('essen-08'),
      }),
      new ProcessStage({
        stepNumber: '03',
        slug: 'ejecucion',
        title: 'Ejecución',
        focusLabel: 'Obra',
        summary: 'Construimos con control y calidad llevando el render a la realidad.',
        backdrop: projectRepo.findRenderBySlug('sneyco-05'),
      }),
    ];
  }
}
