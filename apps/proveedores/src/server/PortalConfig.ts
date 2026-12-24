export interface SupabaseRuntimeConfig {
  readonly url: string;
  readonly publishableKey: string;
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
  const url = readRequiredEnv('NEXT_PUBLIC_SUPABASE_URL');
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    '';

  if (!publishableKey) {
    throw new Error(
      'Missing required environment variable: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or legacy NEXT_PUBLIC_SUPABASE_ANON_KEY)'
    );
  }
  return { url, publishableKey };
}
