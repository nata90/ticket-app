'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Loader2, Save, TimerReset } from 'lucide-react';
import { toast } from 'sonner';
import { updateSlaSettingsAction } from '@/actions/admin';
import { PriorityBadge } from '@/components/tickets/ticket-badges';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  ResponsiveTableWrapper,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDurationMinutes, TICKET_PRIORITY_GUIDES } from '@/lib/utils';
import type { SlaPolicy, TicketPriority } from '@/types/database';

interface SlaSettingsClientProps {
  initialPolicies: SlaPolicy[];
  initialAutoCloseDays: number;
}

const PRIORITY_ORDER: TicketPriority[] = ['critical', 'high', 'medium', 'low'];

export function SlaSettingsClient({
  initialPolicies,
  initialAutoCloseDays,
}: SlaSettingsClientProps) {
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);
  const [autoCloseDays, setAutoCloseDays] = React.useState(initialAutoCloseDays);

  const [policies, setPolicies] = React.useState<
    Record<
      TicketPriority,
      {
        first_response_minutes: number;
        resolution_minutes: number;
        warning_threshold_percent: number;
      }
    >
  >(() => {
    const map: Record<
      TicketPriority,
      {
        first_response_minutes: number;
        resolution_minutes: number;
        warning_threshold_percent: number;
      }
    > = {
      critical: { first_response_minutes: 15, resolution_minutes: 240, warning_threshold_percent: 75 },
      high: { first_response_minutes: 30, resolution_minutes: 480, warning_threshold_percent: 75 },
      medium: { first_response_minutes: 120, resolution_minutes: 1440, warning_threshold_percent: 75 },
      low: { first_response_minutes: 240, resolution_minutes: 4320, warning_threshold_percent: 75 },
    };
    for (const p of initialPolicies) {
      map[p.priority] = {
        first_response_minutes: p.first_response_minutes,
        resolution_minutes: p.resolution_minutes,
        warning_threshold_percent: p.warning_threshold_percent,
      };
    }
    return map;
  });

  function updateField(
    priority: TicketPriority,
    field: 'first_response_minutes' | 'resolution_minutes' | 'warning_threshold_percent',
    value: number
  ) {
    setPolicies((prev) => ({
      ...prev,
      [priority]: {
        ...prev[priority],
        [field]: Number.isNaN(value) ? 0 : value,
      },
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await updateSlaSettingsAction({
      policies: PRIORITY_ORDER.map((priority) => ({
        priority,
        ...policies[priority],
      })),
      auto_close_days: autoCloseDays,
    });
    setSaving(false);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal menyimpan konfigurasi SLA.');
      return;
    }
    toast.success(res.message);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
            Target SLA per Level Prioritas
          </CardTitle>
          <CardDescription>
            Perubahan target SLA berlaku untuk tiket baru dan saat perubahan prioritas dilakukan
            pada proses triage.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveTableWrapper label="Konfigurasi SLA per prioritas">
            <Table>
              <TableCaption>Target First Response Time, Resolution Time, dan ambang warning</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Prioritas</TableHead>
                  <TableHead>Target First Response (Menit)</TableHead>
                  <TableHead>Target Resolution (Menit)</TableHead>
                  <TableHead>Ambang Warning (%)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {PRIORITY_ORDER.map((p) => {
                  const row = policies[p];
                  return (
                    <TableRow key={p}>
                      <TableCell className="min-w-[200px]">
                        <div className="space-y-1">
                          <PriorityBadge priority={p} />
                          <p className="text-xs text-muted-foreground">
                            {TICKET_PRIORITY_GUIDES[p]}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[160px]">
                        <div className="space-y-1">
                          <Input
                            type="number"
                            min={5}
                            max={43200}
                            value={row.first_response_minutes}
                            onChange={(e) =>
                              updateField(p, 'first_response_minutes', Number(e.target.value))
                            }
                            aria-label={`Target FRT ${p} dalam menit`}
                          />
                          <p className="text-[11px] text-muted-foreground">
                            ≈ {formatDurationMinutes(row.first_response_minutes)}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[160px]">
                        <div className="space-y-1">
                          <Input
                            type="number"
                            min={15}
                            max={86400}
                            value={row.resolution_minutes}
                            onChange={(e) =>
                              updateField(p, 'resolution_minutes', Number(e.target.value))
                            }
                            aria-label={`Target Resolution ${p} dalam menit`}
                          />
                          <p className="text-[11px] text-muted-foreground">
                            ≈ {formatDurationMinutes(row.resolution_minutes)}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[130px]">
                        <div className="space-y-1">
                          <Input
                            type="number"
                            min={10}
                            max={99}
                            value={row.warning_threshold_percent}
                            onChange={(e) =>
                              updateField(p, 'warning_threshold_percent', Number(e.target.value))
                            }
                            aria-label={`Ambang warning ${p} dalam persen`}
                          />
                          <p className="text-[11px] text-muted-foreground">
                            Warning saat {row.warning_threshold_percent}% waktu terpakai
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </ResponsiveTableWrapper>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TimerReset className="h-4 w-4 text-primary" aria-hidden="true" />
            Pengaturan Auto-Close Tiket Resolved
          </CardTitle>
          <CardDescription>
            Tiket berstatus <code>Resolved</code> yang tidak dikonfirmasi atau dibuka kembali oleh
            pelapor akan ditutup otomatis setelah durasi ini.
          </CardDescription>
        </CardHeader>
        <CardContent className="max-w-xs space-y-2">
          <Label htmlFor="auto-close-days">Durasi Auto-Close (Hari)</Label>
          <Input
            id="auto-close-days"
            type="number"
            min={1}
            max={90}
            value={autoCloseDays}
            onChange={(e) => setAutoCloseDays(Number(e.target.value))}
          />
          <p className="text-xs text-muted-foreground">
            Default PRD: 3 hari (72 jam) sejak status menjadi Resolved.
          </p>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving}>
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          Simpan Konfigurasi SLA
        </Button>
      </div>
    </form>
  );
}
