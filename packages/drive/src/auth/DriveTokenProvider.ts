import { ValidationError } from '@1515/domain';
import { DriveAuthenticationError } from '../errors/DriveError';
import { TokenCache } from './TokenCache';
import { signRs256Jwt } from './WebCryptoJwtSigner';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface DriveTokenProvider {
  getAccessToken(): Promise<string>;
}

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DEFAULT_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';
const ASSERTION_TTL_SECONDS = 3600;

interface GoogleTokenResponse {
  readonly access_token?: string;
  readonly expires_in?: number;
}

function requireNonEmpty(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new ValidationError(`${label} must not be empty.`);
  }
  return trimmed;
}

async function exchangeFormForToken(
  fetchFn: FetchLike,
  params: URLSearchParams
): Promise<{ accessToken: string; expiresInSeconds: number }> {
  const response = await fetchFn(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new DriveAuthenticationError(
      `Google token request failed with status ${response.status}: ${errorBody}`
    );
  }

  const payload = (await response.json()) as GoogleTokenResponse;
  if (!payload.access_token) {
    throw new DriveAuthenticationError('Google token response omitted access_token.');
  }

  return {
    accessToken: payload.access_token,
    expiresInSeconds: payload.expires_in ?? ASSERTION_TTL_SECONDS,
  };
}

export interface OAuthRefreshTokenOptions {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly refreshToken: string;
  readonly fetchFn?: FetchLike;
  readonly now?: () => number;
}

export class OAuthRefreshTokenProvider implements DriveTokenProvider {
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly refreshToken: string;
  private readonly fetchFn: FetchLike;
  private readonly cache: TokenCache;

  constructor(options: OAuthRefreshTokenOptions) {
    this.clientId = requireNonEmpty(options.clientId, 'OAuth clientId');
    this.clientSecret = requireNonEmpty(options.clientSecret, 'OAuth clientSecret');
    this.refreshToken = requireNonEmpty(options.refreshToken, 'OAuth refreshToken');
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
    this.cache = new TokenCache(options.now);
  }

  public async getAccessToken(): Promise<string> {
    const cached = this.cache.getValidToken();
    if (cached) {
      return cached;
    }

    const params = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      refresh_token: this.refreshToken,
      grant_type: 'refresh_token',
    });
    const token = await exchangeFormForToken(this.fetchFn, params);
    this.cache.store(token.accessToken, token.expiresInSeconds);
    return token.accessToken;
  }
}

export interface ServiceAccountJwtOptions {
  readonly clientEmail: string;
  readonly privateKeyPem: string;
  readonly scope?: string;
  readonly fetchFn?: FetchLike;
  readonly now?: () => number;
}

export class ServiceAccountJwtTokenProvider implements DriveTokenProvider {
  private readonly clientEmail: string;
  private readonly privateKeyPem: string;
  private readonly scope: string;
  private readonly fetchFn: FetchLike;
  private readonly now: () => number;
  private readonly cache: TokenCache;

  constructor(options: ServiceAccountJwtOptions) {
    this.clientEmail = requireNonEmpty(options.clientEmail, 'Service account clientEmail');
    this.privateKeyPem = requireNonEmpty(options.privateKeyPem, 'Service account privateKeyPem');
    this.scope = requireNonEmpty(options.scope ?? DEFAULT_DRIVE_SCOPE, 'OAuth scope');
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
    this.now = options.now ?? (() => Date.now());
    this.cache = new TokenCache(this.now);
  }

  public async getAccessToken(): Promise<string> {
    const cached = this.cache.getValidToken();
    if (cached) {
      return cached;
    }

    const issuedAt = Math.floor(this.now() / 1000);
    const assertion = await signRs256Jwt(
      {
        iss: this.clientEmail,
        scope: this.scope,
        aud: GOOGLE_TOKEN_URL,
        iat: issuedAt,
        exp: issuedAt + ASSERTION_TTL_SECONDS,
      },
      this.privateKeyPem
    );

    const params = new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    });
    const token = await exchangeFormForToken(this.fetchFn, params);
    this.cache.store(token.accessToken, token.expiresInSeconds);
    return token.accessToken;
  }
}
