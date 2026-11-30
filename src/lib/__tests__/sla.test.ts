import { describe, expect, it } from 'vitest';
import {
  computeFirstResponseSla,
  computeResolutionSla,
  formatRemainingDuration,
} from '@/lib/sla';

describe('formatRemainingDuration', () => {
  it('formats durations under 1 minute', () => {
    expect(formatRemainingDuration(30_000)).toBe('< 1 menit');
    expect(formatRemainingDuration(0)).toBe('< 1 menit');
  });

  it('formats minutes, hours, and days cleanly', () => {
    expect(formatRemainingDuration(15 * 60_000)).toBe('15 menit');
    expect(formatRemainingDuration(2 * 60 * 60_000)).toBe('2 jam');
    expect(formatRemainingDuration(150 * 60_000)).toBe('2j 30m');
    expect(formatRemainingDuration(48 * 60 * 60_000)).toBe('2 hari');
    expect(formatRemainingDuration(27 * 60 * 60_000)).toBe('1h 3j');
  });
});

describe('computeResolutionSla', () => {
  const now = new Date('2026-11-30T10:00:00.000Z').getTime();

  it('returns on_track when elapsed time is below warning threshold', () => {
    const res = computeResolutionSla(
      {
        status: 'in_progress',
        created_at: new Date(now - 60 * 60_000).toISOString(),
        sla_resolution_due_at: new Date(now + 180 * 60_000).toISOString(),
        sla_paused_at: null,
        sla_paused_seconds: 0,
        sla_resolution_breached: false,
        resolved_at: null,
      },
      75,
      now
    );

    expect(res.state).toBe('on_track');
    expect(res.isBreached).toBe(false);
    expect(res.percentUsed).toBe(25);
  });

  it('returns warning when elapsed time reaches warning threshold', () => {
    const res = computeResolutionSla(
      {
        status: 'in_progress',
        created_at: new Date(now - 190 * 60_000).toISOString(),
        sla_resolution_due_at: new Date(now + 50 * 60_000).toISOString(),
        sla_paused_at: null,
        sla_paused_seconds: 0,
        sla_resolution_breached: false,
        resolved_at: null,
      },
      75,
      now
    );

    expect(res.state).toBe('warning');
    expect(res.isBreached).toBe(false);
    expect(res.percentUsed).toBeGreaterThanOrEqual(75);
  });

  it('returns paused when ticket is pending_user', () => {
    const res = computeResolutionSla(
      {
        status: 'pending_user',
        created_at: new Date(now - 120 * 60_000).toISOString(),
        sla_resolution_due_at: new Date(now + 120 * 60_000).toISOString(),
        sla_paused_at: new Date(now - 30 * 60_000).toISOString(),
        sla_paused_seconds: 0,
        sla_resolution_breached: false,
        resolved_at: null,
      },
      75,
      now
    );

    expect(res.state).toBe('paused');
    expect(res.label).toBe('SLA Dijeda');
    expect(res.isBreached).toBe(false);
  });

  it('returns breached when active ticket exceeds resolution deadline', () => {
    const res = computeResolutionSla(
      {
        status: 'open',
        created_at: new Date(now - 300 * 60_000).toISOString(),
        sla_resolution_due_at: new Date(now - 60 * 60_000).toISOString(),
        sla_paused_at: null,
        sla_paused_seconds: 0,
        sla_resolution_breached: false,
        resolved_at: null,
      },
      75,
      now
    );

    expect(res.state).toBe('breached');
    expect(res.isBreached).toBe(true);
    expect(res.percentUsed).toBe(100);
  });

  it('returns met when resolved before SLA deadline and breached when resolved late', () => {
    const met = computeResolutionSla(
      {
        status: 'resolved',
        created_at: new Date(now - 120 * 60_000).toISOString(),
        sla_resolution_due_at: new Date(now + 120 * 60_000).toISOString(),
        sla_paused_at: null,
        sla_paused_seconds: 0,
        sla_resolution_breached: false,
        resolved_at: new Date(now - 10 * 60_000).toISOString(),
      },
      75,
      now
    );
    expect(met.state).toBe('met');
    expect(met.isBreached).toBe(false);

    const late = computeResolutionSla(
      {
        status: 'closed',
        created_at: new Date(now - 300 * 60_000).toISOString(),
        sla_resolution_due_at: new Date(now - 60 * 60_000).toISOString(),
        sla_paused_at: null,
        sla_paused_seconds: 0,
        sla_resolution_breached: false,
        resolved_at: new Date(now - 10 * 60_000).toISOString(),
      },
      75,
      now
    );
    expect(late.state).toBe('breached');
    expect(late.isBreached).toBe(true);
  });

  it('subtracts accumulated paused seconds from effective elapsed percentage', () => {
    // 4h SLA extended by 2h pause -> total 6h wall-clock, 2h paused, effective 4h;
    // created 3h ago with 2h paused -> effective elapsed 1h (25% -> on_track)
    const res = computeResolutionSla(
      {
        status: 'in_progress',
        created_at: new Date(now - 180 * 60_000).toISOString(),
        sla_resolution_due_at: new Date(now + 180 * 60_000).toISOString(),
        sla_paused_at: null,
        sla_paused_seconds: 120 * 60,
        sla_resolution_breached: false,
        resolved_at: null,
      },
      75,
      now
    );

    expect(res.state).toBe('on_track');
    expect(res.percentUsed).toBe(25);
  });
});

describe('computeFirstResponseSla', () => {
  const now = new Date('2026-11-30T10:00:00.000Z').getTime();

  it('returns met when first response occurs before deadline', () => {
    const res = computeFirstResponseSla(
      {
        status: 'in_progress',
        created_at: new Date(now - 30 * 60_000).toISOString(),
        sla_response_due_at: new Date(now - 15 * 60_000).toISOString(),
        first_responded_at: new Date(now - 20 * 60_000).toISOString(),
        sla_response_breached: false,
      },
      75,
      now
    );

    expect(res.state).toBe('met');
    expect(res.isBreached).toBe(false);
  });

  it('returns breached when unresponded past deadline', () => {
    const res = computeFirstResponseSla(
      {
        status: 'open',
        created_at: new Date(now - 45 * 60_000).toISOString(),
        sla_response_due_at: new Date(now - 15 * 60_000).toISOString(),
        first_responded_at: null,
        sla_response_breached: false,
      },
      75,
      now
    );

    expect(res.state).toBe('breached');
    expect(res.isBreached).toBe(true);
  });
});
