import { describe, expect, it } from 'vitest';
import { UnauthorizedActionError } from '../src/errors/DomainError';
import { AccessPolicy, type DomainAction } from '../src/identity/AccessPolicy';
import { ActorContext, type AppRole } from '../src/identity/Role';

const ALL_ACTIONS: readonly DomainAction[] = [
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
];

function createActor(
  role: AppRole,
  options: {
    id?: string;
    ownedProjectIds?: readonly string[];
    assignedProjectIds?: readonly string[];
  } = {}
): ActorContext {
  return new ActorContext({
    id: options.id ?? `user-${role}`,
    role,
    ownedProjectIds: options.ownedProjectIds,
    assignedProjectIds: options.assignedProjectIds,
  });
}

function allowedActionsFor(
  policy: AccessPolicy,
  actor: ActorContext,
  projectId: string
): DomainAction[] {
  return ALL_ACTIONS.filter((action) => policy.canPerform(actor, action, projectId));
}

describe('ActorContext', () => {
  it('evaluates role, ownership, and assignment predicates cleanly', () => {
    const actor = createActor('client', {
      ownedProjectIds: ['proj-1'],
      assignedProjectIds: ['proj-2'],
    });

    expect(actor.hasRole('client')).toBe(true);
    expect(actor.hasRole('admin')).toBe(false);
    expect(actor.ownsProject('proj-1')).toBe(true);
    expect(actor.ownsProject('proj-9')).toBe(false);
    expect(actor.isAssignedToProject('proj-2')).toBe(true);
    expect(actor.isAssignedToProject('proj-9')).toBe(false);
  });

  it('rejects empty user identifiers', () => {
    expect(() => createActor('admin', { id: '   ' })).toThrow();
  });
});

describe('AccessPolicy', () => {
  const policy = new AccessPolicy();

  it('grants admin full access across any project', () => {
    const admin = createActor('admin');

    expect(allowedActionsFor(policy, admin, 'any-project')).toEqual(ALL_ACTIONS);
  });

  it('restricts client to viewing site reports on owned projects only', () => {
    const client = createActor('client', { ownedProjectIds: ['proj-owned'] });

    expect(allowedActionsFor(policy, client, 'proj-owned')).toEqual(['view_site_report']);
    expect(allowedActionsFor(policy, client, 'proj-other')).toEqual([]);
  });

  it('restricts contractor to submitting and viewing documents on assigned projects only', () => {
    const contractor = createActor('contractor', { assignedProjectIds: ['proj-work'] });

    expect(allowedActionsFor(policy, contractor, 'proj-work')).toEqual([
      'submit_contractor_document',
      'view_contractor_submission',
    ]);
    expect(allowedActionsFor(policy, contractor, 'proj-other')).toEqual([]);
    expect(policy.canPerform(contractor, 'review_contractor_submission', 'proj-work')).toBe(false);
    expect(policy.canPerform(contractor, 'pay_contractor_submission', 'proj-work')).toBe(false);
    expect(policy.canPerform(contractor, 'view_site_report', 'proj-work')).toBe(false);
  });

  it('allows resident architect operational access only on assigned projects', () => {
    const resident = createActor('resident_architect', { assignedProjectIds: ['proj-a'] });

    expect(allowedActionsFor(policy, resident, 'proj-a')).toEqual([
      'view_site_report',
      'manage_site_report',
      'view_contractor_submission',
      'review_contractor_submission',
      'view_design_info',
      'view_meetings',
      'manage_schedule',
    ]);
    expect(allowedActionsFor(policy, resident, 'proj-b')).toEqual([]);
    expect(policy.canPerform(resident, 'pay_contractor_submission', 'proj-a')).toBe(false);
    expect(policy.canPerform(resident, 'manage_legal_documents', 'proj-a')).toBe(false);
    expect(policy.canPerform(resident, 'manage_financials', 'proj-a')).toBe(false);
  });

  it('restricts design architect to design, meetings, and schedule on assigned projects', () => {
    const designer = createActor('design_architect', { assignedProjectIds: ['proj-d'] });

    expect(allowedActionsFor(policy, designer, 'proj-d')).toEqual([
      'view_design_info',
      'manage_design_info',
      'view_meetings',
      'manage_meetings',
      'manage_schedule',
    ]);
    expect(allowedActionsFor(policy, designer, 'proj-other')).toEqual([]);
    expect(policy.canPerform(designer, 'view_contractor_submission', 'proj-d')).toBe(false);
    expect(policy.canPerform(designer, 'view_site_report', 'proj-d')).toBe(false);
    expect(policy.canPerform(designer, 'manage_financials', 'proj-d')).toBe(false);
  });

  it('grants accountant financial and review permissions without contractor payout execution', () => {
    const accountant = createActor('accountant');

    expect(allowedActionsFor(policy, accountant, 'proj-any')).toEqual([
      'view_contractor_submission',
      'review_contractor_submission',
      'manage_financials',
      'view_client_billing',
      'manage_client_payments',
      'upload_client_payment_receipt',
    ]);
    expect(policy.canPerform(accountant, 'pay_contractor_submission', 'proj-any')).toBe(false);
    expect(policy.canPerform(accountant, 'manage_design_info', 'proj-any')).toBe(false);
    expect(policy.canPerform(accountant, 'manage_schedule', 'proj-any')).toBe(false);
    expect(policy.canPerform(accountant, 'manage_legal_documents', 'proj-any')).toBe(false);
  });

  it('grants lawyer billing visibility, payment receipt upload, and legal management only', () => {
    const lawyer = createActor('lawyer');

    expect(allowedActionsFor(policy, lawyer, 'proj-any')).toEqual([
      'view_client_billing',
      'upload_client_payment_receipt',
      'manage_legal_documents',
    ]);
    expect(policy.canPerform(lawyer, 'view_contractor_submission', 'proj-any')).toBe(false);
    expect(policy.canPerform(lawyer, 'view_design_info', 'proj-any')).toBe(false);
    expect(policy.canPerform(lawyer, 'view_site_report', 'proj-any')).toBe(false);
  });

  it('throws UnauthorizedActionError when assertAllowed denies an action', () => {
    const client = createActor('client', { ownedProjectIds: ['proj-1'] });

    expect(() => policy.assertAllowed(client, 'view_site_report', 'proj-1')).not.toThrow();
    expect(() => policy.assertAllowed(client, 'manage_financials', 'proj-1')).toThrow(
      UnauthorizedActionError
    );
  });
});
