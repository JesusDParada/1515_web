export class DomainError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends DomainError {
  constructor(message: string) {
    super('VALIDATION_ERROR', message);
  }
}

export class UnauthorizedActionError extends DomainError {
  constructor(message: string) {
    super('UNAUTHORIZED_ACTION', message);
  }
}

export class InvalidStateTransitionError extends DomainError {
  constructor(message: string) {
    super('INVALID_STATE_TRANSITION', message);
  }
}
