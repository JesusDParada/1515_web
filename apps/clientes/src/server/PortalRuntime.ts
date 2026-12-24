import { cookies } from 'next/headers';
import type { ActorContext } from '@1515/domain';
import {
  ClientPortalService,
  SupabaseActorRepository,
  SupabaseProjectRepository,
  SupabaseSiteReportRepository,
  type SupabaseClientLike,
} from '@1515/database';
import {
  GoogleDriveClient,
  OAuthRefreshTokenProvider,
  ServiceAccountJwtTokenProvider,
} from '@1515/drive';
import { ClientPortalController } from './ClientPortalController';
import {
  FIXTURE_SESSION_COOKIE,
  authenticateFixtureUser,
  findFixtureSession,
  fixturePortalController,
  fixtureThumbnailController,
} from './FixturePortalRuntime';
import { isFixtureModeEnabled, readDriveConfig } from './PortalConfig';
import { createSupabaseServerClient } from './SupabaseServerClients';
import { ThumbnailProxyController } from './ThumbnailProxyController';

export interface SessionIdentity {
  readonly actor: ActorContext;
  readonly displayName: string;
  readonly email: string;
}

export interface PortalRuntime {
  readonly getSessionIdentity: () => Promise<SessionIdentity | undefined>;
  readonly portalController: ClientPortalController;
  readonly thumbnailController: ThumbnailProxyController;
}

function buildDriveClient(): GoogleDriveClient {
  const driveConfig = readDriveConfig();
  const tokenProvider = driveConfig.serviceAccount
    ? new ServiceAccountJwtTokenProvider(driveConfig.serviceAccount)
    : new OAuthRefreshTokenProvider(driveConfig.oauth!);

  return new GoogleDriveClient({
    rootFolderId: driveConfig.rootFolderId,
    sharedDriveId: driveConfig.sharedDriveId,
    tokenProvider,
  });
}

export async function createPortalRuntime(): Promise<PortalRuntime> {
  if (isFixtureModeEnabled()) {
    const cookieStore = await cookies();
    const userId = cookieStore.get(FIXTURE_SESSION_COOKIE)?.value;
    return {
      getSessionIdentity: async () => findFixtureSession(userId),
      portalController: fixturePortalController,
      thumbnailController: fixtureThumbnailController,
    };
  }

  const supabase = await createSupabaseServerClient();
  const clientLike = supabase as unknown as SupabaseClientLike;
  const service = new ClientPortalService(
    new SupabaseProjectRepository(clientLike),
    new SupabaseSiteReportRepository(clientLike)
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
    portalController: new ClientPortalController(service),
    thumbnailController: new ThumbnailProxyController(service, buildDriveClient()),
  };
}

export async function signInWithCredentials(
  email: string,
  password: string
): Promise<{ readonly ok: true } | { readonly ok: false; readonly message: string }> {
  if (isFixtureModeEnabled()) {
    const user = authenticateFixtureUser(email, password);
    if (!user) {
      return { ok: false, message: 'Correo o contraseña inválidos.' };
    }
    const cookieStore = await cookies();
    cookieStore.set(FIXTURE_SESSION_COOKIE, user.userId, {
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
    cookieStore.delete(FIXTURE_SESSION_COOKIE);
    return;
  }

  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
}
