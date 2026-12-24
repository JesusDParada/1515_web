import { cookies } from 'next/headers';
import type { ActorContext } from '@1515/domain';
import {
  CollaboratorOperationsService,
  FinanceAndLegalService,
  ScheduleGanttService,
  SubmissionWorkflowService,
  SupabaseActorRepository,
  SupabaseDesignAndReportsRepository,
  SupabaseDriveDocumentRepository,
  SupabaseFinanceLegalRepository,
  SupabaseProjectRepository,
  SupabaseScheduleRepository,
  SupabaseSubmissionReviewRepository,
  type ProjectSummary,
  type SupabaseWritableClientLike,
} from '@1515/database';
import { CollaboratorApiController } from './CollaboratorApiController';
import {
  FIXTURE_COLLABORATOR_COOKIE,
  FIXTURE_PROJECTS,
  authenticateFixtureCollaborator,
  findFixtureCollaboratorSession,
  fixtureApiController,
  fixtureFinanceLegalService,
  fixtureOperationsService,
  fixtureScheduleService,
  fixtureWorkflowService,
} from './FixtureCollaboratorRuntime';
import { isFixtureModeEnabled } from './PortalConfig';
import { createSupabaseServerClient } from './SupabaseServerClients';

export interface SessionIdentity {
  readonly actor: ActorContext;
  readonly displayName: string;
  readonly email: string;
}

export interface CollaboratorRuntime {
  readonly getSessionIdentity: () => Promise<SessionIdentity | undefined>;
  readonly listAccessibleProjects: (actor: ActorContext) => Promise<readonly ProjectSummary[]>;
  readonly workflowService: SubmissionWorkflowService;
  readonly scheduleService: ScheduleGanttService;
  readonly financeLegalService: FinanceAndLegalService;
  readonly operationsService: CollaboratorOperationsService;
  readonly apiController: CollaboratorApiController;
}

export async function createCollaboratorRuntime(): Promise<CollaboratorRuntime> {
  if (isFixtureModeEnabled()) {
    const cookieStore = await cookies();
    const userId = cookieStore.get(FIXTURE_COLLABORATOR_COOKIE)?.value;
    return {
      getSessionIdentity: async () => findFixtureCollaboratorSession(userId),
      async listAccessibleProjects(actor) {
        if (actor.hasRole('admin') || actor.hasRole('accountant') || actor.hasRole('lawyer')) {
          return FIXTURE_PROJECTS;
        }
        const assigned = new Set(actor.getAssignedProjectIds());
        return FIXTURE_PROJECTS.filter((project) => assigned.has(project.id));
      },
      workflowService: fixtureWorkflowService,
      scheduleService: fixtureScheduleService,
      financeLegalService: fixtureFinanceLegalService,
      operationsService: fixtureOperationsService,
      apiController: fixtureApiController,
    };
  }

  const supabase = await createSupabaseServerClient();
  const clientLike = supabase as unknown as SupabaseWritableClientLike;
  const projectRepo = new SupabaseProjectRepository(clientLike);
  const workflowService = new SubmissionWorkflowService(
    new SupabaseSubmissionReviewRepository(clientLike)
  );
  const scheduleService = new ScheduleGanttService(new SupabaseScheduleRepository(clientLike));
  const financeLegalService = new FinanceAndLegalService(
    new SupabaseFinanceLegalRepository(clientLike)
  );
  const operationsService = new CollaboratorOperationsService(
    new SupabaseDesignAndReportsRepository(clientLike)
  );
  const apiController = new CollaboratorApiController({
    workflowService,
    scheduleService,
    financeLegalService,
    driveDocumentRepository: new SupabaseDriveDocumentRepository(clientLike),
  });
  const actorRepo = new SupabaseActorRepository(clientLike);

  return {
    async getSessionIdentity() {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) return undefined;
      const actor = await actorRepo.findByUserId(data.user.id);
      if (!actor) return undefined;
      const email = data.user.email ?? '';
      const profileResult = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', data.user.id)
        .maybeSingle();
      const profileName = (profileResult.data as { full_name?: string } | null)?.full_name?.trim();
      return { actor, displayName: profileName || email, email };
    },
    async listAccessibleProjects(actor) {
      if (actor.hasRole('admin') || actor.hasRole('accountant') || actor.hasRole('lawyer')) {
        return projectRepo.findAll();
      }
      return projectRepo.findByIds(actor.getAssignedProjectIds());
    },
    workflowService,
    scheduleService,
    financeLegalService,
    operationsService,
    apiController,
  };
}

export async function signInWithCredentials(
  email: string,
  password: string
): Promise<{ readonly ok: true } | { readonly ok: false; readonly message: string }> {
  if (isFixtureModeEnabled()) {
    const userId = authenticateFixtureCollaborator(email, password);
    if (!userId) return { ok: false, message: 'Correo o contraseña inválidos.' };
    const cookieStore = await cookies();
    cookieStore.set(FIXTURE_COLLABORATOR_COOKIE, userId, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
    return { ok: true };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, message: 'Correo o contraseña inválidos.' };
  return { ok: true };
}

export async function signOutCurrentUser(): Promise<void> {
  if (isFixtureModeEnabled()) {
    const cookieStore = await cookies();
    cookieStore.delete(FIXTURE_COLLABORATOR_COOKIE);
    return;
  }
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
}
