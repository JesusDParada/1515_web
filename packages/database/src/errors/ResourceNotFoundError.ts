import { DomainError } from '@1515/domain';

export class ResourceNotFoundError extends DomainError {
  constructor(message: string) {
    super('RESOURCE_NOT_FOUND', message);
  }
}
