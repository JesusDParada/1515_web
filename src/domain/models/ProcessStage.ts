/**
 * @fileoverview Entidad de dominio para las etapas de metodología de trabajo.
 */

import type { RenderAsset } from './RenderAsset';

export interface ProcessStageProps {
  readonly stepNumber: string;
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly focusLabel: string;
  readonly backdrop: RenderAsset;
}

/**
 * Modela una etapa del flujo metodológico: Diagnóstico → Diseño → Ejecución.
 */
export class ProcessStage {
  public readonly stepNumber: string;
  public readonly slug: string;
  public readonly title: string;
  public readonly summary: string;
  public readonly focusLabel: string;
  public readonly backdrop: RenderAsset;

  constructor(props: ProcessStageProps) {
    this.stepNumber = props.stepNumber;
    this.slug = props.slug;
    this.title = props.title;
    this.summary = props.summary;
    this.focusLabel = props.focusLabel;
    this.backdrop = props.backdrop;
  }
}
