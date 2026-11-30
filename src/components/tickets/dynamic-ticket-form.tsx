'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { AppWindow, Cpu, Info, Loader2, Send } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { createTicketAction } from '@/actions/tickets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn, TICKET_PRIORITY_GUIDES, TICKET_PRIORITY_LABELS } from '@/lib/utils';
import { createTicketSchema, type CreateTicketInput } from '@/lib/validations/ticket';
import type {
  ApplicationItem,
  HardwareType,
  LocationItem,
  TicketPriority,
  TicketSubcategory,
} from '@/types/database';

interface DynamicTicketFormProps {
  applications: ApplicationItem[];
  hardwareTypes: HardwareType[];
  locations: LocationItem[];
  subcategories: TicketSubcategory[];
}

const APP_ENVIRONMENTS = [
  'Production Web',
  'Aplikasi Desktop',
  'Mobile App',
  'Staging / UAT',
  'Lainnya',
];

export function DynamicTicketForm({
  applications,
  hardwareTypes,
  locations,
  subcategories,
}: DynamicTicketFormProps) {
  const router = useRouter();

  const {
    register,
    control,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateTicketInput>({
    resolver: zodResolver(createTicketSchema),
    defaultValues: {
      ticket_type: 'application',
      title: '',
      subcategory_id: '',
      priority: 'medium',
      description: '',
      application_id: '',
      app_module: '',
      app_environment: '',
      error_message: '',
      hardware_type_id: '',
      location_id: '',
      asset_code: '',
    },
  });

  const ticketType = watch('ticket_type');
  const priority = watch('priority');
  const titleValue = watch('title');

  const filteredSubcategories = React.useMemo(
    () => subcategories.filter((s) => s.ticket_type === ticketType),
    [subcategories, ticketType]
  );

  // Reset sub-kategori saat berpindah tipe masalah
  function handleTypeSwitch(nextType: 'application' | 'hardware') {
    if (nextType === ticketType) return;
    setValue('ticket_type', nextType, { shouldValidate: false });
    setValue('subcategory_id', '', { shouldValidate: false });
  }

  async function onSubmit(values: CreateTicketInput) {
    const res = await createTicketAction(values);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal membuat tiket.');
      return;
    }
    toast.success(res.message ?? 'Tiket berhasil dibuat.');
    router.push(`/tickets/${res.data?.id ?? ''}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      {/* 1. Pilih Tipe Masalah */}
      <Card>
        <CardHeader>
          <CardTitle>1. Pilih Kategori Masalah</CardTitle>
          <CardDescription>
            Formulir akan menyesuaikan input secara otomatis berdasarkan kategori yang Anda pilih.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Tipe Masalah">
            <button
              type="button"
              role="radio"
              aria-checked={ticketType === 'application'}
              onClick={() => handleTypeSwitch('application')}
              className={cn(
                'flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-all cursor-pointer',
                ticketType === 'application'
                  ? 'border-primary bg-accent/60 shadow-xs'
                  : 'border-border bg-card hover:bg-secondary/50'
              )}
            >
              <div
                className={cn(
                  'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                  ticketType === 'application'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary text-muted-foreground'
                )}
              >
                <AppWindow className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-semibold text-sm">Gangguan Aplikasi</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Bug, error sistem, kendala akses/login, performa lambat, ERP, HRIS, POS, Email,
                  VPN.
                </p>
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={ticketType === 'hardware'}
              onClick={() => handleTypeSwitch('hardware')}
              className={cn(
                'flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-all cursor-pointer',
                ticketType === 'hardware'
                  ? 'border-primary bg-accent/60 shadow-xs'
                  : 'border-border bg-card hover:bg-secondary/50'
              )}
            >
              <div
                className={cn(
                  'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                  ticketType === 'hardware'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary text-muted-foreground'
                )}
              >
                <Cpu className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-semibold text-sm">Gangguan Hardware</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Kerusakan laptop/PC, monitor, printer, scanner, jaringan Wi-Fi/LAN, atau perangkat
                  kantor.
                </p>
              </div>
            </button>
          </div>
        </CardContent>
      </Card>

      {/* 2. Informasi Utama Tiket */}
      <Card>
        <CardHeader>
          <CardTitle>2. Informasi Utama Kendala</CardTitle>
          <CardDescription>
            Berikan ringkasan jelas agar tim IT dapat memprioritaskan dan menangani lebih cepat.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="ticket-title">
                Judul Masalah <span className="text-destructive">*</span>
              </Label>
              <span className="text-xs text-muted-foreground">
                {titleValue?.length ?? 0}/150
              </span>
            </div>
            <Input
              id="ticket-title"
              maxLength={150}
              placeholder={
                ticketType === 'application'
                  ? 'Contoh: Gagal export laporan invoice bulanan di ERP (Error 500)'
                  : 'Contoh: Printer jaringan Lantai 2 tidak merespons saat mencetak'
              }
              aria-invalid={Boolean(errors.title)}
              {...register('title')}
            />
            {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ticket-subcategory">
                Sub-Kategori <span className="text-destructive">*</span>
              </Label>
              <Controller
                control={control}
                name="subcategory_id"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ticket-subcategory" aria-invalid={Boolean(errors.subcategory_id)}>
                      <SelectValue placeholder="Pilih sub-kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredSubcategories.length === 0 ? (
                        <SelectItem value="__empty__" disabled>
                          Belum ada sub-kategori aktif
                        </SelectItem>
                      ) : (
                        filteredSubcategories.map((sub) => (
                          <SelectItem key={sub.id} value={sub.id}>
                            {sub.name}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.subcategory_id && (
                <p className="text-xs text-destructive">{errors.subcategory_id.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ticket-priority">
                Prioritas Awal <span className="text-destructive">*</span>
              </Label>
              <Controller
                control={control}
                name="priority"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="ticket-priority">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(['low', 'medium', 'high', 'critical'] as TicketPriority[]).map((p) => (
                        <SelectItem key={p} value={p}>
                          {TICKET_PRIORITY_LABELS[p]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          {/* Panduan Dampak Prioritas */}
          <div className="flex items-start gap-2 rounded-lg bg-secondary/70 p-3 text-xs text-muted-foreground">
            <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold text-foreground">
                Panduan {TICKET_PRIORITY_LABELS[priority]}:{' '}
              </span>
              {TICKET_PRIORITY_GUIDES[priority]}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ticket-description">
              Deskripsi Detail <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="ticket-description"
              rows={4}
              placeholder="Jelaskan kronologi masalah, sejak kapan terjadi, dan dampaknya terhadap pekerjaan Anda..."
              aria-invalid={Boolean(errors.description)}
              {...register('description')}
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description.message}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 3. Field Dinamis Khusus Aplikasi vs Hardware */}
      {ticketType === 'application' ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AppWindow className="h-4 w-4 text-primary" aria-hidden="true" />
              3. Detail Khusus Aplikasi
            </CardTitle>
            <CardDescription>
              Informasi aplikasi dan pesan error membantu Tim Aplikasi melakukan reproduksi masalah.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="app-id">
                  Nama Aplikasi <span className="text-destructive">*</span>
                </Label>
                <Controller
                  control={control}
                  name="application_id"
                  render={({ field }) => (
                    <Select value={field.value || ''} onValueChange={field.onChange}>
                      <SelectTrigger id="app-id" aria-invalid={Boolean(errors.application_id)}>
                        <SelectValue placeholder="Pilih aplikasi" />
                      </SelectTrigger>
                      <SelectContent>
                        {applications.map((app) => (
                          <SelectItem key={app.id} value={app.id}>
                            {app.name}
                            {app.code ? ` (${app.code})` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.application_id && (
                  <p className="text-xs text-destructive">{errors.application_id.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="app-module">Modul / Fitur (Opsional)</Label>
                <Input
                  id="app-module"
                  placeholder="Contoh: Modul Pembelian / Menu Absensi"
                  {...register('app_module')}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="app-env">URL / Environment (Opsional)</Label>
              <Controller
                control={control}
                name="app_environment"
                render={({ field }) => (
                  <Select
                    value={field.value || '__none__'}
                    onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                  >
                    <SelectTrigger id="app-env">
                      <SelectValue placeholder="Pilih environment" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Tidak ditentukan</SelectItem>
                      {APP_ENVIRONMENTS.map((env) => (
                        <SelectItem key={env} value={env}>
                          {env}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="error-message">
                Pesan Error / Langkah Reproduksi (Opsional)
              </Label>
              <Textarea
                id="error-message"
                rows={3}
                placeholder="Salin kode/pesan error yang muncul di layar serta langkah untuk memicunya..."
                {...register('error_message')}
              />
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-primary" aria-hidden="true" />
              3. Detail Khusus Hardware
            </CardTitle>
            <CardDescription>
              Informasi perangkat dan lokasi memudahkan Tim Hardware mendatangi lokasi Anda.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="hw-type">
                  Jenis Perangkat <span className="text-destructive">*</span>
                </Label>
                <Controller
                  control={control}
                  name="hardware_type_id"
                  render={({ field }) => (
                    <Select value={field.value || ''} onValueChange={field.onChange}>
                      <SelectTrigger id="hw-type" aria-invalid={Boolean(errors.hardware_type_id)}>
                        <SelectValue placeholder="Pilih jenis perangkat" />
                      </SelectTrigger>
                      <SelectContent>
                        {hardwareTypes.map((hw) => (
                          <SelectItem key={hw.id} value={hw.id}>
                            {hw.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.hardware_type_id && (
                  <p className="text-xs text-destructive">{errors.hardware_type_id.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hw-location">
                  Lokasi / Ruangan <span className="text-destructive">*</span>
                </Label>
                <Controller
                  control={control}
                  name="location_id"
                  render={({ field }) => (
                    <Select value={field.value || ''} onValueChange={field.onChange}>
                      <SelectTrigger id="hw-location" aria-invalid={Boolean(errors.location_id)}>
                        <SelectValue placeholder="Pilih lokasi perangkat" />
                      </SelectTrigger>
                      <SelectContent>
                        {locations.map((loc) => (
                          <SelectItem key={loc.id} value={loc.id}>
                            {loc.name}
                            {loc.building_floor ? ` (${loc.building_floor})` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.location_id && (
                  <p className="text-xs text-destructive">{errors.location_id.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="asset-code">Kode Aset / Serial Number (Opsional)</Label>
              <Input
                id="asset-code"
                placeholder="Contoh: AST-LPT-2025-042 atau SN pada stiker perangkat"
                {...register('asset_code')}
              />
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => router.back()}>
          Batal
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          {isSubmitting ? 'Mengirim Tiket...' : 'Kirim Tiket Helpdesk'}
        </Button>
      </div>
    </form>
  );
}
