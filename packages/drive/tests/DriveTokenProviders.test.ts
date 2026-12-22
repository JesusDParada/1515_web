import { describe, expect, it, vi } from 'vitest';
import { ValidationError } from '@1515/domain';
import {
  OAuthRefreshTokenProvider,
  ServiceAccountJwtTokenProvider,
  type FetchLike,
} from '../src/auth/DriveTokenProvider';
import { DriveAuthenticationError } from '../src/errors/DriveError';

function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

async function generateTestPrivateKeyPem(): Promise<string> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify']
  );
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
  const base64 = encodeBase64(new Uint8Array(pkcs8));
  const wrapped = base64.match(/.{1,64}/g)?.join('\n') ?? base64;
  return `-----BEGIN PRIVATE KEY-----\n${wrapped}\n-----END PRIVATE KEY-----`;
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  return JSON.parse(atob(padded)) as Record<string, unknown>;
}

describe('OAuthRefreshTokenProvider', () => {
  it('validates required credentials', () => {
    expect(
      () =>
        new OAuthRefreshTokenProvider({
          clientId: '   ',
          clientSecret: 'secret',
          refreshToken: 'refresh',
        })
    ).toThrow(ValidationError);
    expect(
      () =>
        new OAuthRefreshTokenProvider({
          clientId: 'id',
          clientSecret: '',
          refreshToken: 'refresh',
        })
    ).toThrow(ValidationError);
    expect(
      () =>
        new OAuthRefreshTokenProvider({
          clientId: 'id',
          clientSecret: 'secret',
          refreshToken: ' ',
        })
    ).toThrow(ValidationError);
  });

  it('requests a token, caches within TTL, and refreshes within 60 seconds of expiry', async () => {
    let currentMs = 1_000_000;
    const fetchMock = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'tok-1', expires_in: 3600 }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'tok-2', expires_in: 3600 }), { status: 200 })
      );

    const provider = new OAuthRefreshTokenProvider({
      clientId: 'client-id',
      clientSecret: 'client-secret',
      refreshToken: 'refresh-token',
      fetchFn: fetchMock,
      now: () => currentMs,
    });

    expect(await provider.getAccessToken()).toBe('tok-1');
    currentMs += 3_500_000;
    expect(await provider.getAccessToken()).toBe('tok-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const firstCall = fetchMock.mock.calls[0];
    expect(firstCall?.[0]).toBe('https://oauth2.googleapis.com/token');
    expect(String(firstCall?.[1]?.body)).toContain('grant_type=refresh_token');

    currentMs += 50_000;
    expect(await provider.getAccessToken()).toBe('tok-2');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('throws DriveAuthenticationError on HTTP errors or missing access_token', async () => {
    const httpErrorFetch = vi.fn<FetchLike>().mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 })
    );
    const provider = new OAuthRefreshTokenProvider({
      clientId: 'id',
      clientSecret: 'secret',
      refreshToken: 'revoked',
      fetchFn: httpErrorFetch,
    });
    await expect(provider.getAccessToken()).rejects.toThrow(DriveAuthenticationError);

    const missingTokenFetch = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ expires_in: 3600 }), { status: 200 }));
    const provider2 = new OAuthRefreshTokenProvider({
      clientId: 'id',
      clientSecret: 'secret',
      refreshToken: 'refresh',
      fetchFn: missingTokenFetch,
    });
    await expect(provider2.getAccessToken()).rejects.toThrow(DriveAuthenticationError);
  });
});

describe('ServiceAccountJwtTokenProvider', () => {
  it('signs a valid RS256 JWT assertion, exchanges it for a token, and caches it', async () => {
    const privateKeyPem = await generateTestPrivateKeyPem();
    const fetchMock = vi.fn<FetchLike>().mockResolvedValueOnce(
      new Response(JSON.stringify({ access_token: 'sa-token-1', expires_in: 3600 }), { status: 200 })
    );

    const provider = new ServiceAccountJwtTokenProvider({
      clientEmail: 'drive-bot@1515.iam.gserviceaccount.com',
      privateKeyPem,
      fetchFn: fetchMock,
      now: () => 1_700_000_000_000,
    });

    expect(await provider.getAccessToken()).toBe('sa-token-1');
    expect(await provider.getAccessToken()).toBe('sa-token-1');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const bodyParams = new URLSearchParams(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(bodyParams.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer');
    const assertion = bodyParams.get('assertion') ?? '';
    const [headerPart, payloadPart, signaturePart] = assertion.split('.');
    expect(signaturePart).toBeTruthy();

    const header = decodeBase64UrlJson(headerPart ?? '');
    const payload = decodeBase64UrlJson(payloadPart ?? '');
    expect(header.alg).toBe('RS256');
    expect(payload.iss).toBe('drive-bot@1515.iam.gserviceaccount.com');
    expect(payload.aud).toBe('https://oauth2.googleapis.com/token');
    expect(payload.scope).toBe('https://www.googleapis.com/auth/drive');
    expect(payload.iat).toBe(1_700_000_000);
    expect(payload.exp).toBe(1_700_003_600);
  });

  it('throws DriveAuthenticationError when token exchange fails', async () => {
    const privateKeyPem = await generateTestPrivateKeyPem();
    const fetchMock = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(new Response('unauthorized', { status: 401 }));

    const provider = new ServiceAccountJwtTokenProvider({
      clientEmail: 'drive-bot@1515.iam.gserviceaccount.com',
      privateKeyPem,
      fetchFn: fetchMock,
    });

    await expect(provider.getAccessToken()).rejects.toThrow(DriveAuthenticationError);
  });
});
