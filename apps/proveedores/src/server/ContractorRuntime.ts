import { cookies } from 'next/headers';
import type { ActorContext } from '@1515/domain';
import {
  ContractorPortalService,
  SupabaseActorRepository,
  SupabaseContractorSubmissionRepository,
  SupabaseDriveDocumentRepository,
  SupabaseProjectRepository,
  type SupabaseWritableClientLike,
} from '@1515/database';
import { ContractorPortalController } from './ContractorPortalController';
import {
  FIXTURE_CONTRACTOR_COOKIE,
  authenticateFixtureContractor,
  findFixtureContractorSession,
  fixtureContractorPortalController,
  fixtureSubmissionApiController,
} from './FixtureContractorRuntime';
import { isFixtureModeEnabled } from './PortalConfig';
import { SubmissionApiController } from './SubmissionApiController';
import { createSupabaseServerClient } from './SupabaseServerClients';

export interface SessionIdentity {
  readonly actor: ActorContext;
  readonly displayName: string;
  readonly email: string;
}

export interface ContractorRuntime {
  readonly getSessionIdentity: () => Promise<SessionIdentity | undefined>;
  readonly portalController: ContractorPortalController;
  readonly submissionApiController: SubmissionApiController;
}

export async function createContractorRuntime(): Promise<ContractorRuntime> {
  if (isFixtureModeEnabled()) {
    const cookieStore = await cookies();
    const userId = cookieStore.get(FIXTURE_CONTRACTOR_COOKIE)?.value;
    return {
      getSessionIdentity: async () => findFixtureContractorSession(userId),
      portalController: fixtureContractorPortalController,
      submissionApiController: fixtureSubmissionApiController,
    };
  }

  const supabase = await createSupabaseServerClient();
  const clientLike = supabase as unknown as SupabaseWritableClientLike;
  const docRepo = new SupabaseDriveDocumentRepository(clientLike);
  const service = new ContractorPortalService(
    new SupabaseProjectRepository(clientLike),
    new SupabaseContractorSubmissionRepository(clientLike),
    docRepo
  );
  const actorRepo = new SupabaseActorRepository(clientLike);

  return {
    async getSessionIdentity(): Promise<SessionIdentity | undefined> {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) {
        return undefined;
      }
      const actor = await actorRepo.findByUserId(data.user.id);
      if (!actor) {
        return undefined;
      }
      const email = data.user.email ?? '';
      const profileResult = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', data.user.id)
        .maybeSingle();
      const profileName = (profileResult.data as { full_name?: string } | null)?.full_name?.trim();
      return { actor, displayName: profileName || email, email };
    },
    portalController: new ContractorPortalController(service),
    submissionApiController: new SubmissionApiController(service, docRepo),
  };
}

export async function signInWithCredentials(
  email: string,
  password: string
): Promise<{ readonly ok: true } | { readonly ok: false; readonly message: string }> {
  if (isFixtureModeEnabled()) {
    const user = authenticateFixtureContractor(email, password);
    if (!user) {
      return { ok: false, message: 'Correo o contraseña inválidos.' };
    }
    const cookieStore = await cookies();
    cookieStore.set(FIXTURE_CONTRACTOR_COOKIE, user.userId, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
    return { ok: true };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { ok: false, message: 'Correo o contraseña inválidos.' };
  }
  return { ok: true };
}

export async function signOutCurrentUser(): Promise<void> {
  if (isFixtureModeEnabled()) {
    const cookieStore = await cookies();
    cookieStore.delete(FIXTURE_CONTRACTOR_COOKIE);
    return;
  }

  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
}
