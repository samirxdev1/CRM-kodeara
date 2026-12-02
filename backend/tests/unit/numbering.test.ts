import { describe, it, expect } from 'vitest';
import { formatDocumentNumber } from '../../src/utils/numbering';

describe('numbering: formatDocumentNumber', () => {
  it('formats the default quotation pattern with 3-digit padding', () => {
    expect(formatDocumentNumber('KDR-{YYYY} / {NNN}', 2026, 1)).toBe('KDR-2026 / 001');
    expect(formatDocumentNumber('KDR-{YYYY} / {NNN}', 2026, 42)).toBe('KDR-2026 / 042');
  });

  it('formats invoice and receipt patterns', () => {
    expect(formatDocumentNumber('KDR-INV-{YYYY} / {NNN}', 2026, 7)).toBe('KDR-INV-2026 / 007');
    expect(formatDocumentNumber('KDR-RCT-{YYYY} / {NNN}', 2026, 123)).toBe('KDR-RCT-2026 / 123');
  });

  it('honours a wider padding token', () => {
    expect(formatDocumentNumber('KDR-{YYYY} / {NNNN}', 2026, 7)).toBe('KDR-2026 / 0007');
  });

  it('does not pad numbers already wider than the token', () => {
    expect(formatDocumentNumber('KDR-{YYYY} / {NNN}', 2026, 1234)).toBe('KDR-2026 / 1234');
  });

  it('falls back to appending the sequence when no token is present', () => {
    expect(formatDocumentNumber('KDR-{YYYY}', 2026, 5)).toBe('KDR-2026-5');
  });
});
