/**
 * @fileoverview Repositorio de proyectos arquitectónicos y renders de 1515.
 * Centraliza la curaduría de los 8 proyectos (75 renders WebP optimizados),
 * incluyendo la fusión curada de SNEYCO y la nueva colección de Renders 2.
 */

import { Project, type ProjectClientDTO } from '@domain/models/Project';
import { RenderAsset, type RenderAssetDTO } from '@domain/models/RenderAsset';

/**
 * Repositorio Singleton encargado de proveer consultas tipadas sobre el portafolio.
 */
export class ProjectRepository {
  private static instance: ProjectRepository | null = null;
  private readonly projects: readonly Project[];

  private constructor() {
    this.projects = Object.freeze(this.buildCatalog());
  }

  /**
   * Obtiene la instancia única del repositorio.
   */
  public static getInstance(): ProjectRepository {
    if (!ProjectRepository.instance) {
      ProjectRepository.instance = new ProjectRepository();
    }
    return ProjectRepository.instance;
  }

  /**
   * Retorna todos los proyectos en orden curatorial.
   */
  public findAll(): readonly Project[] {
    return this.projects;
  }

  /**
   * Busca un proyecto por su identificador slug.
   */
  public findBySlug(slug: string): Project | undefined {
    return this.projects.find((project) => project.slug === slug);
  }

  /**
   * Busca un render específico a través de todo el catálogo.
   */
  public findRenderBySlug(renderSlug: string): RenderAsset {
    for (const project of this.projects) {
      const found = project.getRenderBySlug(renderSlug);
      if (found) return found;
    }
    return this.projects[0].getCoverRender();
  }

  /**
   * Retorna la colección plana de todos los renders disponibles.
   */
  public getAllRenders(): readonly RenderAsset[] {
    return this.projects.flatMap((project) => [...project.renders]);
  }

  /**
   * Exporta todos los proyectos en formato DTO listo para scripts del navegador.
   */
  public toClientDTOs(): readonly ProjectClientDTO[] {
    return this.projects.map((project) => project.toClientDTO());
  }

  /**
   * Exporta todos los renders en formato DTO para la galería Cinema Lightbox.
   */
  public getAllRenderDTOs(): readonly RenderAssetDTO[] {
    return this.getAllRenders().map((render) => render.toClientDTO());
  }

  /**
   * Construye el catálogo maestro de los 8 proyectos con curaduría visual limpia.
   */
  private buildCatalog(): Project[] {
    const essenRenders: RenderAsset[] = [
      new RenderAsset({
        slug: 'essen-01',
        projectSlug: 'essen',
        title: 'Fachada Biofílica Principal',
        zone: 'Fachada',
        alt: 'Fachada arquitectónica ESSEN con celosías de madera y vegetación',
        objectPosition: '50% 42%',
      }),
      new RenderAsset({
        slug: 'essen-02',
        projectSlug: 'essen',
        title: 'Elevación Frontal en Luz Cálida',
        zone: 'Fachada',
        alt: 'Elevación frontal ESSEN con carpintería en madera natural',
        objectPosition: '50% 45%',
      }),
      new RenderAsset({
        slug: 'essen-03',
        projectSlug: 'essen',
        title: 'Acceso Exterior',
        zone: 'Fachada',
        alt: 'Acceso peatonal ESSEN con puertas acristaladas y jardinería',
        objectPosition: '50% 45%',
      }),
      new RenderAsset({
        slug: 'essen-04',
        projectSlug: 'essen',
        title: 'Celosía y Marca',
        zone: 'Detalle',
        alt: 'Detalle de señalética ESSEN sobre listones verticales de madera',
        objectPosition: '50% 40%',
      }),
      new RenderAsset({
        slug: 'essen-05',
        projectSlug: 'essen',
        title: 'Recepción y Essen Coffee',
        zone: 'Recepción',
        alt: 'Recepción en travertino junto a barra Essen Coffee',
        objectPosition: '50% 45%',
      }),
      new RenderAsset({
        slug: 'essen-06',
        projectSlug: 'essen',
        title: 'Barra Essen Coffee',
        zone: 'Café',
        alt: 'Interiorismo de barra Essen Coffee en tonos arena y luz cálida',
        objectPosition: '50% 42%',
      }),
      new RenderAsset({
        slug: 'essen-07',
        projectSlug: 'essen',
        title: 'Transición Café y Estudio',
        zone: 'Interiorismo',
        alt: 'Recorrido interior entre barra de café y salas ESSEN',
        objectPosition: '50% 48%',
      }),
      new RenderAsset({
        slug: 'essen-08',
        projectSlug: 'essen',
        title: 'Sala Principal Yoga & Barre',
        zone: 'Estudio',
        alt: 'Sala de yoga y pilates con halo luminoso circular y piso en madera',
        objectPosition: '50% 50%',
      }),
      new RenderAsset({
        slug: 'essen-09',
        projectSlug: 'essen',
        title: 'Atmósfera de Práctica',
        zone: 'Estudio',
        alt: 'Interior wellness con barra de ejercicios y luz indirecta',
        objectPosition: '50% 50%',
      }),
      new RenderAsset({
        slug: 'essen-10',
        projectSlug: 'essen',
        title: 'Nicho de Accesorios',
        zone: 'Detalle',
        alt: 'Nicho curvo mineral con banca integrada para pilates',
        objectPosition: '50% 45%',
      }),
      new RenderAsset({
        slug: 'essen-11',
        projectSlug: 'essen',
        title: 'Muro Emblema Retroiluminado',
        zone: 'Estudio',
        alt: 'Sala central ESSEN con emblema retroiluminado y nichos simétricos',
        objectPosition: '50% 46%',
      }),
      new RenderAsset({
        slug: 'essen-12',
        projectSlug: 'essen',
        title: 'Perspectiva de Práctica',
        zone: 'Estudio',
        alt: 'Distribución espacial de colchonetas e iluminación perimetral',
        objectPosition: '50% 50%',
      }),
      new RenderAsset({
        slug: 'essen-13',
        projectSlug: 'essen',
        title: 'Equipamiento Integrado',
        zone: 'Estudio',
        alt: 'Muro curvo de almacenamiento y halo luminoso en ESSEN',
        objectPosition: '50% 45%',
      }),
      new RenderAsset({
        slug: 'essen-14',
        projectSlug: 'essen',
        title: 'Geometría Orgánica',
        zone: 'Interiorismo',
        alt: 'Curvas arquitectónicas en estuco cálido y roble claro',
        objectPosition: '50% 48%',
      }),
      new RenderAsset({
        slug: 'essen-15',
        projectSlug: 'essen',
        title: 'Tarima de Instructor',
        zone: 'Estudio',
        alt: 'Vista simétrica de la tarima y estudio ESSEN',
        objectPosition: '50% 48%',
      }),
      new RenderAsset({
        slug: 'essen-16',
        projectSlug: 'essen',
        title: 'Espacio Wellness Integral',
        zone: 'Interiorismo',
        alt: 'Acabados naturales, luz difusa y mobiliario a medida',
        objectPosition: '50% 48%',
      }),
    ];

    const casaBruneRenders: RenderAsset[] = [
      new RenderAsset({
        slug: 'brune-24',
        projectSlug: 'casa-brune',
        title: 'Fachada Nocturna Iluminada',
        zone: 'Fachada',
        alt: 'Fachada nocturna de Casa Bruné con volúmenes curvos e iluminación arquitectónica',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'brune-01',
        projectSlug: 'casa-brune',
        title: 'Volumetría Exterior Diurna',
        zone: 'Fachada',
        alt: 'Perspectiva exterior diurna de Casa Bruné con jardineras perimetrales',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'brune-03',
        projectSlug: 'casa-brune',
        title: 'Elevación Principal Casa Bruné',
        zone: 'Fachada',
        alt: 'Alzado arquitectónico curvo de Casa Bruné con toldos y vegetación',
        objectPosition: '50% 50%',
      }),
      new RenderAsset({
        slug: 'brune-09',
        projectSlug: 'casa-brune',
        title: 'Recepción Principal',
        zone: 'Recepción',
        alt: 'Recepción Casa Bruné en piedra travertino, nichos en arco y luz cálida',
        objectPosition: '52% 52%',
      }),
      new RenderAsset({
        slug: 'brune-10',
        projectSlug: 'casa-brune',
        title: 'Salón de Uñas y Arcos',
        zone: 'Beauty Lounge',
        alt: 'Estaciones de manicure Casa Bruné en tonos arena con iluminación escultural',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'brune-11',
        projectSlug: 'casa-brune',
        title: 'Salón con Ventanales en Arco',
        zone: 'Beauty Lounge',
        alt: 'Vista panorámica del salón Casa Bruné con ventanales arqueados al atardecer',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'brune-05',
        projectSlug: 'casa-brune',
        title: 'Café Interior y Espejo Orgánico',
        zone: 'Café',
        alt: 'Zona de café interior con espejo curvo y apliques circulares luminosos',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'brune-06',
        projectSlug: 'casa-brune',
        title: 'Boutique y Barra de Café',
        zone: 'Café',
        alt: 'Nichos de exhibición boutique y mesas de café en Casa Bruné',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'brune-08',
        projectSlug: 'casa-brune',
        title: 'Terraza Café al Atardecer',
        zone: 'Terraza',
        alt: 'Terraza exterior de Casa Bruné bañada en luz dorada',
        objectPosition: '50% 55%',
      }),
      new RenderAsset({
        slug: 'brune-14',
        projectSlug: 'casa-brune',
        title: 'Estaciones de Estilismo',
        zone: 'Salón',
        alt: 'Peluquería Casa Bruné con espejos en arco y grandes ventanales',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'brune-16',
        projectSlug: 'casa-brune',
        title: 'Galería de Espejos Retroiluminados',
        zone: 'Salón',
        alt: 'Perspectiva interior del área de estilismo en acabado mineral rosado arena',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'brune-17',
        projectSlug: 'casa-brune',
        title: 'Doble Altura y Sala de Espera',
        zone: 'Lobby',
        alt: 'Lobby de doble altura con escalera escultórica y sala de descanso',
        objectPosition: '50% 56%',
      }),
      new RenderAsset({
        slug: 'brune-18',
        projectSlug: 'casa-brune',
        title: 'Zona de Lavacabezas',
        zone: 'Spa Capilar',
        alt: 'Área de spa capilar en madera natural e iluminación lineal',
        objectPosition: '50% 55%',
      }),
      new RenderAsset({
        slug: 'brune-19',
        projectSlug: 'casa-brune',
        title: 'Cabina de Masajes',
        zone: 'Bienestar',
        alt: 'Sala de masajes Casa Bruné con espejo circular retroiluminado',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'brune-21',
        projectSlug: 'casa-brune',
        title: 'Acceso Spa de Bronceo',
        zone: 'Spa',
        alt: 'Portal curvo del Spa de Bronceo con cielo raso en madera',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'brune-22',
        projectSlug: 'casa-brune',
        title: 'Bar y Lounge en Terraza',
        zone: 'Lounge',
        alt: 'Barra texturizada y sala lounge bajo pérgola de madera',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'brune-23',
        projectSlug: 'casa-brune',
        title: 'Solarium al Aire Libre',
        zone: 'Rooftop',
        alt: 'Terraza de bronceo con asoleadoras y deck en madera',
        objectPosition: '50% 55%',
      }),
      new RenderAsset({
        slug: 'brune-c8',
        projectSlug: 'casa-brune',
        title: 'Patio Solarium y Ducha Exterior',
        zone: 'Rooftop',
        alt: 'Rincón exterior del rooftop Casa Bruné con vegetación tropical',
        objectPosition: '50% 55%',
      }),
    ];

    // Fusión curada de SNEYCO (Showroom + Industrial): solo las 8 vistas más amplias y completas
    const sneycoRenders: RenderAsset[] = [
      new RenderAsset({
        slug: 'sneyco-05',
        projectSlug: 'sneyco',
        title: 'Fachada Centro Logístico LED',
        zone: 'Fachada',
        alt: 'Fachada completa del centro logístico Sneyco en piel microperforada azul y líneas LED',
        objectPosition: '50% 46%',
      }),
      new RenderAsset({
        slug: 'showroom-01',
        projectSlug: 'sneyco',
        title: 'Fachada Showroom Comercial',
        zone: 'Fachada',
        alt: 'Elevación exterior del showroom Sneyco con piel metálica azul e identidad amarilla',
        objectPosition: '50% 45%',
      }),
      new RenderAsset({
        slug: 'showroom-03',
        projectSlug: 'sneyco',
        title: 'Zona de Asesores y Exhibición',
        zone: 'Showroom',
        alt: 'Interior amplio de showroom Sneyco con estructura en malla amarilla y mostradores',
        objectPosition: '50% 48%',
      }),
      new RenderAsset({
        slug: 'showroom-04',
        projectSlug: 'sneyco',
        title: 'Mostrador Central y Lounge',
        zone: 'Showroom',
        alt: 'Mostrador monolítico mineral, zona de espera y estructura suspendida Sneyco',
        objectPosition: '50% 48%',
      }),
      new RenderAsset({
        slug: 'showroom-06',
        projectSlug: 'sneyco',
        title: 'Galería de Grifería y Herramientas',
        zone: 'Exhibición',
        alt: 'Exhibidor arquitectónico de duchas, grifería y muro técnico de herramientas',
        objectPosition: '50% 46%',
      }),
      new RenderAsset({
        slug: 'showroom-07',
        projectSlug: 'sneyco',
        title: 'Recorrido Comercial Integral',
        zone: 'Showroom',
        alt: 'Perspectiva profunda del showroom integrando espera, asesores y despachos',
        objectPosition: '50% 48%',
      }),
      new RenderAsset({
        slug: 'sneyco-06',
        projectSlug: 'sneyco',
        title: 'Nave Logística y Estantería Pesada',
        zone: 'Bodega',
        alt: 'Nave industrial Sneyco con racks de tubería, carretes técnicos y montacargas',
        objectPosition: '50% 48%',
      }),
      new RenderAsset({
        slug: 'sneyco-07',
        projectSlug: 'sneyco',
        title: 'Mezzanine y Escalera Metálica',
        zone: 'Estructura',
        alt: 'Mezzanine en concreto, escalera metálica estructural y mampostería a la vista',
        objectPosition: '50% 48%',
      }),
    ];

    const sixxtaRenders: RenderAsset[] = [
      new RenderAsset({
        slug: 'sixxta-02',
        projectSlug: 'sixxta-panama',
        title: 'Salón Central y Sofá Escultórico',
        zone: 'Boutique',
        alt: 'Interior insignia de Sixxta Panamá con sofá isla amarillo, tapete vino y muro verde azulado',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'sixxta-01',
        projectSlug: 'sixxta-panama',
        title: 'Fachada Boutique Panamá',
        zone: 'Fachada',
        alt: 'Fachada comercial Sixxta con carpintería azul celeste, estuco cálido y jardineras',
        objectPosition: '50% 50%',
      }),
      new RenderAsset({
        slug: 'sixxta-03',
        projectSlug: 'sixxta-panama',
        title: 'Espejo Orgánico y Percheros',
        zone: 'Exhibición',
        alt: 'Zona de exhibición con espejo ondulado lila y probadores en madera alistonada',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'sixxta-05',
        projectSlug: 'sixxta-panama',
        title: 'Probadores y Nicho Terracota',
        zone: 'Interiorismo',
        alt: 'Probador cilíndrico en madera estriada, estantería terracota y luminaria escultórica',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'sixxta-06',
        projectSlug: 'sixxta-panama',
        title: 'Perspectiva de Recorrido Retail',
        zone: 'Boutique',
        alt: 'Vista elevada del salón central de Sixxta Panamá y mobiliario curvo',
        objectPosition: '50% 55%',
      }),
      new RenderAsset({
        slug: 'sixxta-07',
        projectSlug: 'sixxta-panama',
        title: 'Espacio Filamental y Ventanales',
        zone: 'Concept Corner',
        alt: 'Rincón Filamental con mobiliario verde lima y luz natural',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'sixxta-08',
        projectSlug: 'sixxta-panama',
        title: 'Panorámica Completa del Local',
        zone: 'Boutique',
        alt: 'Vista panorámica integrando todas las zonas cromáticas de Sixxta Panamá',
        objectPosition: '50% 52%',
      }),
    ];

    const bestBarreRenders: RenderAsset[] = [
      new RenderAsset({
        slug: 'bestbarre-01',
        projectSlug: 'best-barre',
        title: 'Estudio Principal Best Barre',
        zone: 'Estudio',
        alt: 'Sala Best Barre Studio en rosa empolvado, espejo perimetral y letrero retroiluminado',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'bestbarre-02',
        projectSlug: 'best-barre',
        title: 'Barra Açaí Natural Energy',
        zone: 'Açaí Bar',
        alt: 'Barra luminosa Açaí Natural Energy con banca curva y mesas pastel',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'bestbarre-03',
        projectSlug: 'best-barre',
        title: 'Mostrador y Barra Alta',
        zone: 'Açaí Bar',
        alt: 'Zona de consumo con taburetes altos, nicho arqueado y apliques cálidos',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'bestbarre-04',
        projectSlug: 'best-barre',
        title: 'Sala de Barra y Espejos',
        zone: 'Estudio',
        alt: 'Perspectiva de la sala de entrenamiento con barra en madera y organizadores',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'bestbarre-05',
        projectSlug: 'best-barre',
        title: 'Amplitud y Reflejo del Estudio',
        zone: 'Estudio',
        alt: 'Vista panorámica del salón Best Barre con luz lineal continua',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'bestbarre-06',
        projectSlug: 'best-barre',
        title: 'Zona Lounge Açaí',
        zone: 'Lounge',
        alt: 'Banca lineal retroiluminada bajo la señalética Açaí Natural Energy',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'bestbarre-07',
        projectSlug: 'best-barre',
        title: 'Muro Emblema y Equipamiento',
        zone: 'Detalle',
        alt: 'Composición simétrica con logo Best Barre Studio y soportes a medida',
        objectPosition: '50% 50%',
      }),
    ];

    const quoRenders: RenderAsset[] = [
      new RenderAsset({
        slug: 'quo-01',
        projectSlug: 'consultorio-quo',
        title: 'Recepción y Sala de Espera',
        zone: 'Recepción',
        alt: 'Recepción cálida de Consultorio Quo Rehabilitación Oral en tonos arena',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'quo-02',
        projectSlug: 'consultorio-quo',
        title: 'Mostrador y Nichos de Cuidado',
        zone: 'Recepción',
        alt: 'Mostrador minimalista y estantería retroiluminada en Consultorio Quo',
        objectPosition: '50% 50%',
      }),
      new RenderAsset({
        slug: 'quo-03',
        projectSlug: 'consultorio-quo',
        title: 'Transparencia y Acceso Clínico',
        zone: 'Consultorio',
        alt: 'División en vidrio limpio hacia la zona de valoración odontológica',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'quo-05',
        projectSlug: 'consultorio-quo',
        title: 'Espacio de Valoración',
        zone: 'Consultorio',
        alt: 'Consultorio amplio con escritorio en madera clara y cubículos de atención',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'quo-06',
        projectSlug: 'consultorio-quo',
        title: 'Unidad Odontológica Principal',
        zone: 'Clínica',
        alt: 'Unidad dental en paleta beige serena con mobiliario técnico integrado',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'quo-07',
        projectSlug: 'consultorio-quo',
        title: 'Sala de Rehabilitación Oral',
        zone: 'Clínica',
        alt: 'Cubículo clínico luminoso con iluminación difusa y acabados suaves',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'quo-08',
        projectSlug: 'consultorio-quo',
        title: 'Circulación Clínica y Lavamanos',
        zone: 'Interiorismo',
        alt: 'Pasillo clínico con lavamanos escultórico, vegetación y luz lineal',
        objectPosition: '50% 54%',
      }),
      new RenderAsset({
        slug: 'quo-09',
        projectSlug: 'consultorio-quo',
        title: 'Detalle de Materialidad',
        zone: 'Detalle',
        alt: 'Composición de detalles cálidos y madera natural en Consultorio Quo',
        objectPosition: '50% 50%',
      }),
      new RenderAsset({
        slug: 'quo-12',
        projectSlug: 'consultorio-quo',
        title: 'Perspectiva de Cubículo',
        zone: 'Clínica',
        alt: 'Vista integral de la unidad odontológica y muebles sanitarios a medida',
        objectPosition: '50% 54%',
      }),
    ];

    const manguutRenders: RenderAsset[] = [
      new RenderAsset({
        slug: 'manguut-01',
        projectSlug: 'manguut',
        title: 'Pabellón Exterior y Terraza',
        zone: 'Exterior',
        alt: 'Heladería ManGuuT con parasoles lila, arcos curvos y mobiliario exterior',
        objectPosition: '50% 44%',
      }),
      new RenderAsset({
        slug: 'manguut-02',
        projectSlug: 'manguut',
        title: 'Terraza Comercial',
        zone: 'Terraza',
        alt: 'Terraza ManGuuT en cerámica vino tinto y parasoles pasteles',
        objectPosition: '50% 46%',
      }),
      new RenderAsset({
        slug: 'manguut-03',
        projectSlug: 'manguut',
        title: 'Ventana de Pedido y Nichos',
        zone: 'Servicio',
        alt: 'Zona de atención ManGuuT con nichos orgánicos iluminados',
        objectPosition: '50% 45%',
      }),
      new RenderAsset({
        slug: 'manguut-04',
        projectSlug: 'manguut',
        title: 'Arcos y Rótulo Escultórico',
        zone: 'Fachada',
        alt: 'Rótulo circular ManGuuT y ventanas en arco',
        objectPosition: '50% 42%',
      }),
      new RenderAsset({
        slug: 'manguut-05',
        projectSlug: 'manguut',
        title: 'Barra Cerámica',
        zone: 'Detalle',
        alt: 'Barra en cerámica esmaltada y ventana espejo lateral',
        objectPosition: '50% 48%',
      }),
      new RenderAsset({
        slug: 'manguut-06',
        projectSlug: 'manguut',
        title: 'Estación de Toppings',
        zone: 'Servicio',
        alt: 'Estación de toppings ManGuuT con contraste cromático',
        objectPosition: '50% 44%',
      }),
      new RenderAsset({
        slug: 'manguut-07',
        projectSlug: 'manguut',
        title: 'Experiencia de Marca',
        zone: 'Exterior',
        alt: 'Vista general de la arquitectura comercial ManGuuT',
        objectPosition: '50% 46%',
      }),
    ];

    const agostinoRenders: RenderAsset[] = [
      new RenderAsset({
        slug: 'agostino-01',
        projectSlug: 'agostino-coffee',
        title: 'Pabellón Esquinero Agostino Coffee',
        zone: 'Fachada',
        alt: 'Pabellón esquinero Agostino Coffee con volumen acanalado, pérgola metálica y jardineras',
        objectPosition: '50% 52%',
      }),
      new RenderAsset({
        slug: 'agostino-02',
        projectSlug: 'agostino-coffee',
        title: 'Barra de Café y Zona de Pedido',
        zone: 'Interior',
        alt: 'Barra de café Agostino revestida en cerámica blanca y señalética luminosa',
        objectPosition: '50% 48%',
      }),
      new RenderAsset({
        slug: 'agostino-03',
        projectSlug: 'agostino-coffee',
        title: 'Elevación Urbana de Esquina',
        zone: 'Fachada',
        alt: 'Perspectiva vertical de esquina Agostino Coffee con aviso 3D luminoso',
        objectPosition: '50% 54%',
      }),
    ];

    return [
      new Project({
        slug: 'essen',
        indexLabel: '01',
        name: 'ESSEN',
        subtitle: 'Yoga · Pilates · Coffee',
        category: 'Bienestar & Café',
        year: '2026',
        tagline: 'Calma biofílica, luz orgánica y materialidad cálida.',
        description: 'Santuario urbano de bienestar con fachada biofílica y barra de café.',
        highlights: ['Fachada biofílica', 'Iluminación orgánica'],
        accentColor: '#D6B898',
        coverSlug: 'essen-01',
        triptychSlugs: ['essen-01', 'essen-11', 'essen-06'],
        renders: essenRenders,
      }),
      new Project({
        slug: 'casa-brune',
        indexLabel: '02',
        name: 'CASA BRUNÉ',
        subtitle: 'Spa · Belleza · Café',
        category: 'Spa & Hospitalidad',
        year: '2026',
        tagline: 'Volúmenes curvos, luz dorada y calma sensorial.',
        description: 'Casa integral de belleza, spa de bronceo, café y terraza.',
        highlights: ['Fachada escultórica', 'Spa & Rooftop'],
        accentColor: '#E0C0A6',
        coverSlug: 'brune-24',
        triptychSlugs: ['brune-09', 'brune-24', 'brune-10'],
        renders: casaBruneRenders,
      }),
      new Project({
        slug: 'sneyco',
        indexLabel: '03',
        name: 'SNEYCO',
        subtitle: 'Showroom & Centro Logístico',
        category: 'Retail & Industrial',
        year: '2026',
        tagline: 'Piel microperforada, exhibición comercial y nave logística.',
        description: 'Showroom corporativo y centro logístico bajo una misma identidad arquitectónica.',
        highlights: ['Piel LED azul', 'Showroom & Bodega'],
        accentColor: '#F5C428',
        coverSlug: 'sneyco-05',
        triptychSlugs: ['sneyco-05', 'showroom-04', 'sneyco-06'],
        renders: sneycoRenders,
      }),
      new Project({
        slug: 'sixxta-panama',
        indexLabel: '04',
        name: 'SIXXTA PANAMÁ',
        subtitle: 'Concept Store & Moda',
        category: 'Retail Internacional',
        year: '2026',
        tagline: 'Color editorial, geometría suave y recorrido boutique.',
        description: 'Boutique insignia diseñada como escenario inmersivo de moda en Panamá.',
        highlights: ['Concept Store', 'Mobiliario a medida'],
        accentColor: '#E2B455',
        coverSlug: 'sixxta-02',
        triptychSlugs: ['sixxta-01', 'sixxta-02', 'sixxta-05'],
        renders: sixxtaRenders,
      }),
      new Project({
        slug: 'best-barre',
        indexLabel: '05',
        name: 'BEST BARRE',
        subtitle: 'Estudio Barre & Açaí Bar',
        category: 'Fitness & Café',
        year: '2026',
        tagline: 'Líneas curvas, paleta suave y energía natural.',
        description: 'Estudio de barre integrado con barra Açaí Natural Energy.',
        highlights: ['Estudio Barre', 'Barra Açaí'],
        accentColor: '#F0B6C2',
        coverSlug: 'bestbarre-01',
        triptychSlugs: ['bestbarre-02', 'bestbarre-01', 'bestbarre-03'],
        renders: bestBarreRenders,
      }),
      new Project({
        slug: 'consultorio-quo',
        indexLabel: '06',
        name: 'CONSULTORIO QUO',
        subtitle: 'Clínica de Rehabilitación Oral',
        category: 'Salud & Interiorismo',
        year: '2026',
        tagline: 'Precisión clínica envuelta en serenidad cálida.',
        description: 'Consultorio odontológico de atmósfera limpia, transparente y acogedora.',
        highlights: ['Arquitectura médica', 'Luz serena'],
        accentColor: '#D4BEA3',
        coverSlug: 'quo-01',
        triptychSlugs: ['quo-01', 'quo-06', 'quo-08'],
        renders: quoRenders,
      }),
      new Project({
        slug: 'manguut',
        indexLabel: '07',
        name: 'ManGuuT',
        subtitle: 'Heladería & Terraza',
        category: 'Gastronomía',
        year: '2026',
        tagline: 'Arcos vibrantes y terraza pensada para quedarse.',
        description: 'Pabellón gastronómico al aire libre con identidad audaz.',
        highlights: ['Pabellón comercial', 'Terraza exterior'],
        accentColor: '#C47AB8',
        coverSlug: 'manguut-01',
        triptychSlugs: ['manguut-01', 'manguut-04', 'manguut-06'],
        renders: manguutRenders,
      }),
      new Project({
        slug: 'agostino-coffee',
        indexLabel: '08',
        name: 'AGOSTINO COFFEE',
        subtitle: 'Pabellón Urbano de Café',
        category: 'Gastronomía & Café',
        year: '2026',
        tagline: 'Presencia de esquina, marquesina metálica y barra minimalista.',
        description: 'Arquitectura comercial de esquina para café de especialidad.',
        highlights: ['Fachada de esquina', 'Barra minimalista'],
        accentColor: '#C48A5A',
        coverSlug: 'agostino-01',
        triptychSlugs: ['agostino-02', 'agostino-01', 'agostino-03'],
        renders: agostinoRenders,
      }),
    ];
  }
}
