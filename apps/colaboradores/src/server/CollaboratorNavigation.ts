import type { AppRole } from '@1515/domain';

export type CollaboratorModuleKey =
  | 'admin'
  | 'reportes'
  | 'radicaciones'
  | 'diseno'
  | 'cronograma'
  | 'finanzas'
  | 'cartera';

export interface CollaboratorModuleItem {
  readonly key: CollaboratorModuleKey;
  readonly label: string;
  readonly href: string;
  readonly description: string;
}

const ALL_MODULES: Readonly<Record<CollaboratorModuleKey, CollaboratorModuleItem>> = {
  admin: {
    key: 'admin',
    label: 'Administración',
    href: '/admin',
    description: 'Control global de usuarios, proyectos y pagos.',
  },
  reportes: {
    key: 'reportes',
    label: 'Reportes de Obra',
    href: '/reportes',
    description: 'Publicación de avances para el portal de clientes.',
  },
  radicaciones: {
    key: 'radicaciones',
    label: 'Radicaciones',
    href: '/radicaciones',
    description: 'Cotizaciones, cuentas de cobro, revisiones y pagos.',
  },
  diseno: {
    key: 'diseno',
    label: 'Diseño y Reuniones',
    href: '/diseno',
    description: 'Entregables arquitectónicos y actas de reuniones.',
  },
  cronograma: {
    key: 'cronograma',
    label: 'Cronograma Gantt',
    href: '/cronograma',
    description: 'Fechas planeadas vs. reales y responsables.',
  },
  finanzas: {
    key: 'finanzas',
    label: 'Finanzas',
    href: '/finanzas',
    description: 'Ingresos, egresos y balances por proyecto.',
  },
  cartera: {
    key: 'cartera',
    label: 'Cartera y Legal',
    href: '/cartera',
    description: 'Saldos de clientes, contactos, soportes de pago y contratos.',
  },
};

const ROLE_MODULE_KEYS: Readonly<Record<AppRole, readonly CollaboratorModuleKey[]>> = {
  admin: ['admin', 'reportes', 'radicaciones', 'diseno', 'cronograma', 'finanzas', 'cartera'],
  resident_architect: ['reportes', 'radicaciones', 'diseno', 'cronograma'],
  design_architect: ['diseno', 'cronograma'],
  accountant: ['radicaciones', 'finanzas', 'cartera'],
  lawyer: ['cartera'],
  client: [],
  contractor: [],
};

const ROLE_LABELS: Readonly<Record<AppRole, string>> = {
  admin: 'Administrador',
  resident_architect: 'Arquitecto Residente de Obra',
  design_architect: 'Arquitecto de Diseño',
  accountant: 'Contadora',
  lawyer: 'Abogada',
  client: 'Cliente',
  contractor: 'Contratista',
};

export function isCollaboratorRole(role: AppRole): boolean {
  return ROLE_MODULE_KEYS[role].length > 0;
}

export function getAllowedModulesForRole(role: AppRole): readonly CollaboratorModuleItem[] {
  return ROLE_MODULE_KEYS[role].map((key) => ALL_MODULES[key]);
}

export function roleCanAccessModule(role: AppRole, moduleKey: CollaboratorModuleKey): boolean {
  return ROLE_MODULE_KEYS[role].includes(moduleKey);
}

export function formatRoleLabel(role: AppRole): string {
  return ROLE_LABELS[role];
}
