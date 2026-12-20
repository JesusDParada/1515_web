/**
 * @fileoverview Entidad de dominio que representa un servicio integral de 1515.
 */

import type { RenderAsset, RenderAssetDTO } from './RenderAsset';

export interface ServiceItemDTO {
  readonly number: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly deliverables: readonly string[];
  readonly backdrop: RenderAssetDTO;
  readonly secondaryBackdrop: RenderAssetDTO;
}

export interface ServiceItemProps {
  readonly number: string;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly deliverables: readonly string[];
  readonly backdrop: RenderAsset;
  readonly secondaryBackdrop: RenderAsset;
}

/**
 * Modela cada una de las 6 líneas de servicio del brochure oficial 2026,
 * vinculándola a renders reales que transforman el fondo interactivamente.
 */
export class ServiceItem {
  public readonly number: string;
  public readonly slug: string;
  public readonly title: string;
  public readonly description: string;
  public readonly deliverables: readonly string[];
  public readonly backdrop: RenderAsset;
  public readonly secondaryBackdrop: RenderAsset;

  constructor(props: ServiceItemProps) {
    this.number = props.number;
    this.slug = props.slug;
    this.title = props.title;
    this.description = props.description;
    this.deliverables = Object.freeze([...props.deliverables]);
    this.backdrop = props.backdrop;
    this.secondaryBackdrop = props.secondaryBackdrop;
  }

  /**
   * Serializa el servicio para su uso en el controlador interactivo de fondos.
   */
  public toClientDTO(): ServiceItemDTO {
    return {
      number: this.number,
      slug: this.slug,
      title: this.title,
      description: this.description,
      deliverables: this.deliverables,
      backdrop: this.backdrop.toClientDTO(),
      secondaryBackdrop: this.secondaryBackdrop.toClientDTO(),
    };
  }
}
