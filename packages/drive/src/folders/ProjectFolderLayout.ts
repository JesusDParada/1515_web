import { ValidationError, type DriveFolderCategory } from '@1515/domain';

function requireSegment(value: string | undefined, label: string): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) {
    throw new ValidationError(`${label} must not be empty.`);
  }
  return trimmed;
}

const STATIC_CATEGORY_SEGMENTS: Readonly<
  Partial<Record<DriveFolderCategory, readonly string[]>>
> = {
  design_deliverable: ['01_Diseno', 'Entregables_y_Planos'],
  meeting_minutes: ['01_Diseno', 'Actas_Reuniones'],
  site_report_media: ['02_Obra', 'Reportes_Clientes'],
  contractor_payment_receipt: ['03_Finanzas', 'Comprobantes_Pago_Contratistas'],
  legal_document: ['04_Legal_y_Cartera', 'Documentos_Legales'],
  client_payment_receipt: ['04_Legal_y_Cartera', 'Soportes_Pago_Clientes'],
};

export class ProjectFolderLayout {
  public static resolveSegments(
    projectCode: string,
    projectSlug: string,
    category: DriveFolderCategory,
    contractorSlug?: string
  ): readonly string[] {
    const code = requireSegment(projectCode, 'Project code');
    const slug = requireSegment(projectSlug, 'Project slug');
    const base = ['Proyectos', `${code}_${slug}`];

    if (category === 'contractor_quote') {
      return [...base, '02_Obra', 'Contratistas', requireSegment(contractorSlug, 'Contractor slug'), 'Cotizaciones'];
    }
    if (category === 'contractor_invoice') {
      return [...base, '02_Obra', 'Contratistas', requireSegment(contractorSlug, 'Contractor slug'), 'Cuentas_de_Cobro'];
    }

    const tail = STATIC_CATEGORY_SEGMENTS[category];
    if (!tail) {
      throw new ValidationError(`Unsupported Drive folder category "${category}".`);
    }
    return [...base, ...tail];
  }
}
