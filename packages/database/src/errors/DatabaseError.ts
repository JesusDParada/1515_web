import { DomainError } from '@1515/domain';

export class DatabaseError extends DomainError {
  constructor(message: string) {
    super('DATABASE_ERROR', message);
  }
}
