interface CachedToken {
  readonly accessToken: string;
  readonly expiresAtMs: number;
}

const EXPIRY_SAFETY_BUFFER_MS = 60_000;

export class TokenCache {
  private entry?: CachedToken;

  constructor(private readonly now: () => number = () => Date.now()) {}

  public getValidToken(): string | undefined {
    if (!this.entry) {
      return undefined;
    }
    if (this.entry.expiresAtMs - this.now() <= EXPIRY_SAFETY_BUFFER_MS) {
      this.entry = undefined;
      return undefined;
    }
    return this.entry.accessToken;
  }

  public store(accessToken: string, expiresInSeconds: number): void {
    this.entry = {
      accessToken,
      expiresAtMs: this.now() + expiresInSeconds * 1000,
    };
  }
}
