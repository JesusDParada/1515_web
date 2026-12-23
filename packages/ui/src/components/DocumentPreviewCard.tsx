import { describeMediaKind, formatFileSize } from '../formatters/portalFormatters';

export interface DocumentPreviewCardProps {
  readonly title: string;
  readonly summary?: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly thumbnailUrl?: string;
  readonly webViewLink: string;
}

export function DocumentPreviewCard({
  title,
  summary,
  mimeType,
  sizeBytes,
  thumbnailUrl,
  webViewLink,
}: DocumentPreviewCardProps) {
  const mediaKind = describeMediaKind(mimeType);
  return (
    <article className="glass-card">
      <div className="doc-card__thumb">
        {thumbnailUrl ? (
          <img src={thumbnailUrl} alt={title} loading="lazy" />
        ) : (
          <span className="doc-card__fallback">{mediaKind}</span>
        )}
      </div>
      <div className="card-meta">
        <span>{mediaKind}</span>
        <span>{formatFileSize(sizeBytes)}</span>
      </div>
      <h3 className="card-title">{title}</h3>
      <p className="doc-card__summary">{summary ?? 'Archivo adjunto del reporte de obra.'}</p>
      <div className="doc-card__footer">
        <span className="doc-card__size">Google Drive</span>
        <a
          href={webViewLink}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-pill btn-pill--primary"
        >
          Abrir en Google Drive
        </a>
      </div>
    </article>
  );
}
