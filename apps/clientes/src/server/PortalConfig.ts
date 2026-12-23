export interface DriveRuntimeConfig {
  readonly rootFolderId: string;
  readonly sharedDriveId?: string;
  readonly oauth?: {
    readonly clientId: string;
    readonly clientSecret: string;
    readonly refreshToken: string;
  };
  readonly serviceAccount?: {
    readonly clientEmail: string;
    readonly privateKeyPem: string;
  };
}

export interface SupabaseRuntimeConfig {
  readonly url: string;
  readonly anonKey: string;
}

export function isFixtureModeEnabled(): boolean {
  const isRequested = process.env.PORTAL_E2E_FIXTURE_MODE === '1';
  const isCloudflareDeployment = process.env.CF_PAGES === '1';
  return isRequested && !isCloudflareDeployment;
}

function readRequiredEnv(name: string): string {
  const value = process.env[name]?.trim() ?? '';
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function readSupabaseConfig(): SupabaseRuntimeConfig {
  return {
    url: readRequiredEnv('NEXT_PUBLIC_SUPABASE_URL'),
    anonKey: readRequiredEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
  };
}

export function readDriveConfig(): DriveRuntimeConfig {
  const rootFolderId = readRequiredEnv('GOOGLE_DRIVE_ROOT_FOLDER_ID');
  const sharedDriveId = process.env.GOOGLE_DRIVE_SHARED_DRIVE_ID?.trim() || undefined;
  const serviceAccountEmail = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL?.trim();
  const serviceAccountKey = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(
    /\\n/g,
    '\n'
  ).trim();

  if (serviceAccountEmail && serviceAccountKey) {
    return {
      rootFolderId,
      sharedDriveId,
      serviceAccount: {
        clientEmail: serviceAccountEmail,
        privateKeyPem: serviceAccountKey,
      },
    };
  }

  return {
    rootFolderId,
    sharedDriveId,
    oauth: {
      clientId: readRequiredEnv('GOOGLE_DRIVE_OAUTH_CLIENT_ID'),
      clientSecret: readRequiredEnv('GOOGLE_DRIVE_OAUTH_CLIENT_SECRET'),
      refreshToken: readRequiredEnv('GOOGLE_DRIVE_OAUTH_REFRESH_TOKEN'),
    },
  };
}
