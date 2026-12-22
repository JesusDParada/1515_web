import { DomainError } from '@1515/domain';

export class DriveError extends DomainError {
  constructor(code: string, message: string) {
    super(code, message);
  }
}

export class DriveAuthenticationError extends DriveError {
  constructor(message: string) {
    super('DRIVE_AUTH_ERROR', message);
  }
}

export class DriveApiError extends DriveError {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super('DRIVE_API_ERROR', message);
    this.statusCode = statusCode;
  }
}
