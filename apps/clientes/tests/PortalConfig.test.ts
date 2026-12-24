import { afterEach, describe, expect, it } from 'vitest';
import { isFixtureModeEnabled, readSupabaseConfig } from '../src/server/PortalConfig';

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, ORIGINAL_ENV);
});

describe('readSupabaseConfig', () => {
  it('prefers NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY when both keys are set', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://zexlsmayxfcneotarqjm.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_primary';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'legacy_anon_fallback';

    const config = readSupabaseConfig();

    expect(config).toEqual({
      url: 'https://zexlsmayxfcneotarqjm.supabase.co',
      publishableKey: 'sb_publishable_primary',
    });
  });

  it('falls back to NEXT_PUBLIC_SUPABASE_ANON_KEY when publishable key is omitted', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://zexlsmayxfcneotarqjm.supabase.co';
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'legacy_anon_only';

    const config = readSupabaseConfig();

    expect(config).toEqual({
      url: 'https://zexlsmayxfcneotarqjm.supabase.co',
      publishableKey: 'legacy_anon_only',
    });
  });

  it('throws descriptive error when url or both keys are missing', () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_only';
    expect(() => readSupabaseConfig()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);

    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://zexlsmayxfcneotarqjm.supabase.co';
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    expect(() => readSupabaseConfig()).toThrow(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  });
});

describe('isFixtureModeEnabled', () => {
  it('enables fixture mode only when explicitly requested outside Cloudflare Pages', () => {
    process.env.PORTAL_E2E_FIXTURE_MODE = '1';
    process.env.CF_PAGES = '0';
    expect(isFixtureModeEnabled()).toBe(true);

    process.env.CF_PAGES = '1';
    expect(isFixtureModeEnabled()).toBe(false);

    process.env.CF_PAGES = '0';
    process.env.PORTAL_E2E_FIXTURE_MODE = '0';
    expect(isFixtureModeEnabled()).toBe(false);
  });
});
