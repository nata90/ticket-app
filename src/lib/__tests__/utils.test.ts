import { describe, expect, it } from 'vitest';
import {
  formatDateOnlyId,
  formatDateTimeId,
  formatDurationMinutes,
  getInitials,
  interpolateCannedResponse,
} from '@/lib/utils';

describe('interpolateCannedResponse', () => {
  it('replaces all supported placeholders including repeated occurrences', () => {
    const template =
      'Halo {{requester_name}}, tiket {{ticket_number}} sedang ditangani oleh {{technician_name}}. Terima kasih {{requester_name}}.';
    const result = interpolateCannedResponse(template, {
      requester_name: 'Titik Garyanti',
      ticket_number: 'TKT-20261130-0001',
      technician_name: 'Budi IT',
    });

    expect(result).toBe(
      'Halo Titik Garyanti, tiket TKT-20261130-0001 sedang ditangani oleh Budi IT. Terima kasih Titik Garyanti.'
    );
  });

  it('uses sensible defaults when optional variables are omitted', () => {
    const result = interpolateCannedResponse(
      'Halo {{requester_name}}, salam dari {{technician_name}}.',
      {}
    );
    expect(result).toBe('Halo Rekan, salam dari Tim IT.');
  });
});

describe('formatDurationMinutes', () => {
  it('handles invalid, minute, hour, and day durations', () => {
    expect(formatDurationMinutes(null)).toBe('-');
    expect(formatDurationMinutes(-5)).toBe('-');
    expect(formatDurationMinutes(45)).toBe('45 menit');
    expect(formatDurationMinutes(120)).toBe('2 jam');
    expect(formatDurationMinutes(135)).toBe('2 jam 15 mnt');
    expect(formatDurationMinutes(1440)).toBe('1 hari');
    expect(formatDurationMinutes(1560)).toBe('1 hari 2 jam');
  });
});

describe('getInitials', () => {
  it('extracts initials from single and multi-word names', () => {
    expect(getInitials('Nata')).toBe('NA');
    expect(getInitials('Titik Garyanti')).toBe('TG');
    expect(getInitials('Budi Santoso Wijaya')).toBe('BW');
    expect(getInitials(null)).toBe('U');
  });
});

describe('Indonesian date formatters', () => {
  it('returns fallback dash for null or invalid inputs', () => {
    expect(formatDateTimeId(null)).toBe('-');
    expect(formatDateOnlyId('not-a-date')).toBe('-');
  });

  it('formats valid ISO timestamps with WIB suffix', () => {
    const formatted = formatDateTimeId('2026-11-30T07:00:00.000Z');
    expect(formatted).toContain('WIB');
    expect(formatted).toContain('2026');
  });
});
