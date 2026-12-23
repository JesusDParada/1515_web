import { describe, expect, it } from 'vitest';
import {
  clampProgress,
  describeMediaKind,
  formatFileSize,
  formatProjectStatus,
  formatReportDate,
} from '../src/formatters/portalFormatters';

describe('portalFormatters', () => {
  it('formats byte sizes cleanly across B, KB, MB, and GB', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(formatFileSize(2.5 * 1024 * 1024 * 1024)).toBe('2.5 GB');
  });

  it('translates project statuses into clear Spanish labels', () => {
    expect(formatProjectStatus('design')).toBe('Diseño');
    expect(formatProjectStatus('construction')).toBe('En obra');
    expect(formatProjectStatus('paused')).toBe('Pausado');
    expect(formatProjectStatus('completed')).toBe('Finalizado');
    expect(formatProjectStatus('cancelled')).toBe('Cancelado');
  });

  it('formats UTC ISO dates cleanly for es-CO locale', () => {
    const formatted = formatReportDate('2026-12-15T00:00:00.000Z');
    expect(formatted).toContain('15');
    expect(formatted).toContain('2026');
    expect(formatted.toLowerCase()).toContain('dic');
  });

  it('classifies Drive MIME types into human-readable media labels', () => {
    expect(describeMediaKind('image/webp')).toBe('Imagen');
    expect(describeMediaKind('video/mp4')).toBe('Video');
    expect(describeMediaKind('application/pdf')).toBe('PDF');
    expect(describeMediaKind('application/vnd.ms-excel')).toBe('Documento');
  });

  it('clamps progress percentages to integers between 0 and 100', () => {
    expect(clampProgress(-12)).toBe(0);
    expect(clampProgress(42.6)).toBe(43);
    expect(clampProgress(130)).toBe(100);
    expect(clampProgress(Number.NaN)).toBe(0);
  });
});
