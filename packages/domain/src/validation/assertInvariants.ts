import { ValidationError } from '../errors/DomainError';

export function assertNonEmpty(value: string, fieldName: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new ValidationError(`${fieldName} must not be empty.`);
  }
  return trimmed;
}

export function assertPositiveNumber(value: number, fieldName: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new ValidationError(`${fieldName} must be greater than zero.`);
  }
  return value;
}

export function assertPercentage(value: number, fieldName: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new ValidationError(`${fieldName} must be between 0 and 100.`);
  }
  return value;
}

export function assertHttpsUrl(value: string, fieldName: string): string {
  const trimmed = assertNonEmpty(value, fieldName);
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ValidationError(`${fieldName} must be a valid URL.`);
  }
  if (parsed.protocol !== 'https:') {
    throw new ValidationError(`${fieldName} must use HTTPS.`);
  }
  return trimmed;
}
