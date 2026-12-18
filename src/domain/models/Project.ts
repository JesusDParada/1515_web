/**
 * @fileoverview Entidad de dominio para un proyecto arquitectónico de 1515.
 */

import { RenderAsset, type RenderAssetDTO } from './RenderAsset';

export interface ProjectClientDTO {
  readonly id: string;
  readonly slug: string;
  readonly indexLabel: string;
  readonly name: string;
  readonly subtitle: string;
  readonly category: string;
  readonly year: string;
  readonly tagline: string;
  readonly description: string;
  readonly highlights: readonly string[];
  readonly accentColor: string;
  readonly cover: RenderAssetDTO;
  readonly triptych: readonly RenderAssetDTO[];
  readonly renders: readonly RenderAssetDTO[];
}

export interface ProjectProps {
  readonly slug: string;
  readonly indexLabel: string;
  readonly name: string;
  readonly subtitle: string;
  readonly category: string;
  readonly year: string;
  readonly tagline: string;
  readonly description: string;
  readonly highlights: readonly string[];
  readonly accentColor: string;
  readonly coverSlug?: string;
  readonly triptychSlugs: readonly [string, string, string];
  readonly renders: readonly RenderAsset[];
}

/**
 * Entidad que modela un proyecto arquitectónico completo y provee
 * consultas encapsuladas sobre su colección de renders.
 */
export class Project {
  public readonly id: string;
  public readonly slug: string;
  public readonly indexLabel: string;
  public readonly name: string;
  public readonly subtitle: string;
  public readonly category: string;
  public readonly year: string;
  public readonly tagline: string;
  public readonly description: string;
  public readonly highlights: readonly string[];
  public readonly accentColor: string;
  private readonly coverSlug?: string;
  private readonly triptychSlugs: readonly [string, string, string];
  public readonly renders: readonly RenderAsset[];

  constructor(props: ProjectProps) {
    if (props.renders.length === 0) {
      throw new Error(`El proyecto "${props.name}" debe contener al menos un render.`);
    }

    this.id = `project-${props.slug}`;
    this.slug = props.slug;
    this.indexLabel = props.indexLabel;
    this.name = props.name;
    this.subtitle = props.subtitle;
    this.category = props.category;
    this.year = props.year;
    this.tagline = props.tagline;
    this.description = props.description;
    this.highlights = Object.freeze([...props.highlights]);
    this.accentColor = props.accentColor;
    this.coverSlug = props.coverSlug;
    this.triptychSlugs = props.triptychSlugs;
    this.renders = Object.freeze([...props.renders]);
  }

  /**
   * Retorna el render principal de portada del proyecto.
   */
  public getCoverRender(): RenderAsset {
    const targetSlug = this.coverSlug ?? this.triptychSlugs[0];
    return this.getRenderBySlug(targetSlug) ?? this.renders[0];
  }

  /**
   * Retorna los 3 renders curados que conforman la composición panorámica
   * en pantalla completa (tríptico arquitectónico sin bordes).
   * El índice [1] (panel central) es también el render protagonista en móvil.
   */
  public getTriptychRenders(): readonly [RenderAsset, RenderAsset, RenderAsset] {
    const resolved = this.triptychSlugs.map(
      (slug, index) => this.getRenderBySlug(slug) ?? this.renders[index % this.renders.length]
    );
    return [resolved[0], resolved[1], resolved[2]];
  }

  /**
   * Busca un render específico dentro del proyecto por su slug.
   */
  public getRenderBySlug(slug: string): RenderAsset | undefined {
    return this.renders.find((render) => render.slug === slug);
  }

  /**
   * Cantidad total de renders disponibles para el proyecto.
   */
  public getRenderCount(): number {
    return this.renders.length;
  }

  /**
   * Exporta una representación liviana para hidratación en scripts del cliente.
   */
  public toClientDTO(): ProjectClientDTO {
    return {
      id: this.id,
      slug: this.slug,
      indexLabel: this.indexLabel,
      name: this.name,
      subtitle: this.subtitle,
      category: this.category,
      year: this.year,
      tagline: this.tagline,
      description: this.description,
      highlights: this.highlights,
      accentColor: this.accentColor,
      cover: this.getCoverRender().toClientDTO(),
      triptych: this.getTriptychRenders().map((item) => item.toClientDTO()),
      renders: this.renders.map((item) => item.toClientDTO()),
    };
  }
}
