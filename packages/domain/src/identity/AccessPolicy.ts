import { UnauthorizedActionError } from '../errors/DomainError';
import type { ActorContext, AppRole } from './Role';

export type DomainAction =
  | 'view_site_report'
  | 'manage_site_report'
  | 'submit_contractor_document'
  | 'view_contractor_submission'
  | 'review_contractor_submission'
  | 'pay_contractor_submission'
  | 'view_design_info'
  | 'manage_design_info'
  | 'view_meetings'
  | 'manage_meetings'
  | 'manage_schedule'
  | 'manage_financials'
  | 'view_client_billing'
  | 'manage_client_payments'
  | 'upload_client_payment_receipt'
  | 'manage_legal_documents';

type PermissionRule = (actor: ActorContext, projectId: string) => boolean;

const allowAll: PermissionRule = () => true;

function allowIfOwnsProject(allowed: readonly DomainAction[]): ReadonlyMap<DomainAction, PermissionRule> {
  return buildScopedRules(allowed, (actor, projectId) => actor.ownsProject(projectId));
}

function allowIfAssigned(allowed: readonly DomainAction[]): ReadonlyMap<DomainAction, PermissionRule> {
  return buildScopedRules(allowed, (actor, projectId) => actor.isAssignedToProject(projectId));
}

function allowGlobally(allowed: readonly DomainAction[]): ReadonlyMap<DomainAction, PermissionRule> {
  return buildScopedRules(allowed, allowAll);
}

function buildScopedRules(
  allowed: readonly DomainAction[],
  predicate: PermissionRule
): ReadonlyMap<DomainAction, PermissionRule> {
  return new Map(allowed.map((action) => [action, predicate]));
}

const ROLE_POLICIES: Readonly<Record<AppRole, ReadonlyMap<DomainAction, PermissionRule>>> = {
  admin: allowGlobally([
    'view_site_report',
    'manage_site_report',
    'submit_contractor_document',
    'view_contractor_submission',
    'review_contractor_submission',
    'pay_contractor_submission',
    'view_design_info',
    'manage_design_info',
    'view_meetings',
    'manage_meetings',
    'manage_schedule',
    'manage_financials',
    'view_client_billing',
    'manage_client_payments',
    'upload_client_payment_receipt',
    'manage_legal_documents',
  ]),
  client: allowIfOwnsProject(['view_site_report']),
  contractor: allowIfAssigned(['submit_contractor_document', 'view_contractor_submission']),
  resident_architect: allowIfAssigned([
    'view_site_report',
    'manage_site_report',
    'view_contractor_submission',
    'review_contractor_submission',
    'view_design_info',
    'view_meetings',
    'manage_schedule',
  ]),
  design_architect: allowIfAssigned([
    'view_design_info',
    'manage_design_info',
    'view_meetings',
    'manage_meetings',
    'manage_schedule',
  ]),
  accountant: allowGlobally([
    'view_contractor_submission',
    'review_contractor_submission',
    'manage_financials',
    'view_client_billing',
    'manage_client_payments',
    'upload_client_payment_receipt',
  ]),
  lawyer: allowGlobally([
    'view_client_billing',
    'upload_client_payment_receipt',
    'manage_legal_documents',
  ]),
};

export class AccessPolicy {
  public canPerform(actor: ActorContext, action: DomainAction, projectId: string): boolean {
    const rule = ROLE_POLICIES[actor.role].get(action);
    return rule ? rule(actor, projectId) : false;
  }

  public assertAllowed(actor: ActorContext, action: DomainAction, projectId: string): void {
    if (!this.canPerform(actor, action, projectId)) {
      throw new UnauthorizedActionError(
        `Role "${actor.role}" is not allowed to perform "${action}" on project "${projectId}".`
      );
    }
  }
}
