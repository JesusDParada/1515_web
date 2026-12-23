export { DatabaseError } from './errors/DatabaseError';
export { ResourceNotFoundError } from './errors/ResourceNotFoundError';

export type {
  DriveDocumentRow,
  ProfileRow,
  ProjectAssignmentRow,
  ProjectRow,
  ProjectStatus,
  SiteReportAttachmentJoinRow,
  SiteReportRow,
  SiteReportWithAttachmentsRow,
} from './types/DatabaseRows';

export { ActorContextMapper } from './mappers/ActorContextMapper';
export { DriveDocumentMapper } from './mappers/DriveDocumentMapper';
export { SiteReportMapper } from './mappers/SiteReportMapper';

export type {
  ActorRepository,
  ProjectRepository,
  ProjectSummary,
  SiteReportRepository,
} from './repositories/Contracts';
export type {
  QueryErrorLike,
  QueryResult,
  SupabaseClientLike,
  SupabaseQueryBuilderLike,
} from './repositories/SupabaseClientLike';
export { SupabaseActorRepository } from './repositories/SupabaseActorRepository';
export { SupabaseProjectRepository } from './repositories/SupabaseProjectRepository';
export { SupabaseSiteReportRepository } from './repositories/SupabaseSiteReportRepository';

export { ClientPortalService } from './services/ClientPortalService';
