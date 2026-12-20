/**
 * @fileoverview Modelo de dominio que encapsula un render arquitectónico optimizado.
 */

export interface RenderAssetDTO {
  readonly id: string;
  readonly slug: string;
  readonly projectSlug: string;
  readonly title: string;
  readonly zone: string;
  readonly alt: string;
  readonly fullUrl: string;
  readonly thumbUrl: string;
  readonly objectPosition: string;
}

export interface RenderAssetProps {
  readonly slug: string;
  readonly projectSlug: string;
  readonly title: string;
  readonly zone: string;
  readonly alt: string;
  readonly objectPosition?: string;
}

/**
 * Value Object inmutable que representa una pieza visual renderizada
 * junto con sus rutas optimizadas WebP y punto focal de encuadre.
 */
export class RenderAsset {
  public readonly id: string;
  public readonly slug: string;
  public readonly projectSlug: string;
  public readonly title: string;
  public readonly zone: string;
  public readonly alt: string;
  public readonly fullUrl: string;
  public readonly thumbUrl: string;
  public readonly objectPosition: string;

  constructor(props: RenderAssetProps) {
    this.id = `${props.projectSlug}-${props.slug}`;
    this.slug = props.slug;
    this.projectSlug = props.projectSlug;
    this.title = props.title;
    this.zone = props.zone;
    this.alt = props.alt;
    this.fullUrl = `/renders/full/${props.slug}.webp`;
    this.thumbUrl = `/renders/thumb/${props.slug}.webp`;
    this.objectPosition = props.objectPosition ?? '50% 45%';
  }

  /**
   * Serializa el activo para hidratación segura en los controladores del navegador.
   */
  public toClientDTO(): RenderAssetDTO {
    return {
      id: this.id,
      slug: this.slug,
      projectSlug: this.projectSlug,
      title: this.title,
      zone: this.zone,
      alt: this.alt,
      fullUrl: this.fullUrl,
      thumbUrl: this.thumbUrl,
      objectPosition: this.objectPosition,
    };
  }
}
