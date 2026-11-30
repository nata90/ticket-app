'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Loader2, Save, User } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { changePasswordAction, updateProfileAction } from '@/actions/auth';
import { Badge } from '@/components/ui/badge';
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
import { TEAM_SPECIALTY_LABELS, USER_ROLE_LABELS } from '@/lib/utils';
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from '@/lib/validations/auth';
import type { Department, Profile } from '@/types/database';

interface ProfileFormsProps {
  profile: Profile;
  departments: Department[];
}

export function ProfileForms({ profile, departments }: ProfileFormsProps) {
  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      full_name: profile.full_name,
      department_id: profile.department_id ?? '',
    },
  });

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      new_password: '',
      confirm_password: '',
    },
  });

  async function onProfileSubmit(values: UpdateProfileInput) {
    const res = await updateProfileAction(values);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal menyimpan profil.');
      return;
    }
    toast.success(res.message ?? 'Profil diperbarui.');
  }

  async function onPasswordSubmit(values: ChangePasswordInput) {
    const res = await changePasswordAction(values);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal mengubah password.');
      return;
    }
    toast.success(res.message ?? 'Password berhasil diubah.');
    passwordForm.reset();
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-4 w-4 text-primary" aria-hidden="true" />
            Informasi Profil
          </CardTitle>
          <CardDescription>Perbarui nama lengkap dan departemen Anda.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-4">
            <div className="rounded-lg bg-secondary/60 p-3 text-sm space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Email</span>
                <span className="font-medium truncate">{profile.email}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Peran (Role)</span>
                <Badge variant="default">{USER_ROLE_LABELS[profile.role]}</Badge>
              </div>
              {profile.role === 'technician' && profile.team_specialty && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Spesialisasi Tim</span>
                  <Badge variant="info">{TEAM_SPECIALTY_LABELS[profile.team_specialty]}</Badge>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prof-name">Nama Lengkap</Label>
              <Input
                id="prof-name"
                autoComplete="name"
                {...profileForm.register('full_name')}
              />
              {profileForm.formState.errors.full_name && (
                <p className="text-xs text-destructive">
                  {profileForm.formState.errors.full_name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prof-dept">Departemen</Label>
              <Controller
                control={profileForm.control}
                name="department_id"
                render={({ field }) => (
                  <Select
                    value={field.value || '__none__'}
                    onValueChange={(v) => field.onChange(v === '__none__' ? '' : v)}
                  >
                    <SelectTrigger id="prof-dept">
                      <SelectValue placeholder="Pilih departemen" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Tidak ditentukan</SelectItem>
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <Button type="submit" disabled={profileForm.formState.isSubmitting}>
              {profileForm.formState.isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              Simpan Perubahan
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
            Ubah Password
          </CardTitle>
          <CardDescription>
            Gunakan password minimal 8 karakter untuk menjaga keamanan akun Anda.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-pw">Password Baru</Label>
              <Input
                id="new-pw"
                type="password"
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
                {...passwordForm.register('new_password')}
              />
              {passwordForm.formState.errors.new_password && (
                <p className="text-xs text-destructive">
                  {passwordForm.formState.errors.new_password.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-pw">Konfirmasi Password Baru</Label>
              <Input
                id="confirm-pw"
                type="password"
                autoComplete="new-password"
                placeholder="Ulangi password baru"
                {...passwordForm.register('confirm_password')}
              />
              {passwordForm.formState.errors.confirm_password && (
                <p className="text-xs text-destructive">
                  {passwordForm.formState.errors.confirm_password.message}
                </p>
              )}
            </div>

            <Button type="submit" variant="outline" disabled={passwordForm.formState.isSubmitting}>
              {passwordForm.formState.isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              Perbarui Password
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
