'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Pencil, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { updateUserRoleAction } from '@/actions/admin';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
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
import {
  formatDateOnlyId,
  TEAM_SPECIALTY_LABELS,
  USER_ROLE_LABELS,
} from '@/lib/utils';
import type { Department, Profile, TeamSpecialty, UserRole } from '@/types/database';

interface UsersManagementClientProps {
  currentAdminId: string;
  users: Profile[];
  departments: Department[];
}

export function UsersManagementClient({
  currentAdminId,
  users,
  departments,
}: UsersManagementClientProps) {
  const router = useRouter();
  const [search, setSearch] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState<'all' | UserRole>('all');

  const [editingUser, setEditingUser] = React.useState<Profile | null>(null);
  const [role, setRole] = React.useState<UserRole>('requester');
  const [specialty, setSpecialty] = React.useState<TeamSpecialty>('application');
  const [departmentId, setDepartmentId] = React.useState<string>('');
  const [isActive, setIsActive] = React.useState<boolean>(true);
  const [saving, setSaving] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.department?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter]);

  function openEdit(user: Profile) {
    setEditingUser(user);
    setRole(user.role);
    setSpecialty(user.team_specialty ?? 'application');
    setDepartmentId(user.department_id ?? '');
    setIsActive(user.is_active);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    const res = await updateUserRoleAction({
      user_id: editingUser.id,
      role,
      team_specialty: role === 'technician' ? specialty : null,
      department_id: departmentId || null,
      is_active: isActive,
    });
    setSaving(false);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal menyimpan pengguna.');
      return;
    }
    toast.success(res.message);
    setEditingUser(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email, atau departemen..."
            className="pl-9"
          />
        </div>
        <Select value={roleFilter} onValueChange={(v) => setRoleFilter(v as 'all' | UserRole)}>
          <SelectTrigger className="w-[170px]" aria-label="Filter role pengguna">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Role ({users.length})</SelectItem>
            <SelectItem value="requester">Requester</SelectItem>
            <SelectItem value="technician">Teknisi</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <ResponsiveTableWrapper label="Daftar pengguna sistem">
        <Table>
          <TableCaption>Manajemen pengguna, role, dan spesialisasi tim</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Nama &amp; Email</TableHead>
              <TableHead>Departemen</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Spesialisasi Tim</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Terdaftar</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-28 text-center text-muted-foreground">
                  Tidak ada pengguna yang cocok.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium text-foreground flex items-center gap-1.5">
                        {user.full_name}
                        {user.id === currentAdminId && (
                          <Badge variant="outline" className="text-[10px]">
                            Anda
                          </Badge>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </TableCell>
                  <TableCell>{user.department?.name ?? '-'}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        user.role === 'admin'
                          ? 'purple'
                          : user.role === 'technician'
                            ? 'info'
                            : 'secondary'
                      }
                    >
                      {USER_ROLE_LABELS[user.role]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {user.role === 'technician' && user.team_specialty ? (
                      <Badge variant="outline">{TEAM_SPECIALTY_LABELS[user.team_specialty]}</Badge>
                    ) : user.role === 'admin' ? (
                      <span className="text-xs text-muted-foreground">Semua Tim</span>
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.is_active ? 'success' : 'destructive'}>
                      {user.is_active ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatDateOnlyId(user.created_at)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => openEdit(user)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Atur Akses
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </ResponsiveTableWrapper>

      <Dialog open={Boolean(editingUser)} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
              Atur Role &amp; Spesialisasi Pengguna
            </DialogTitle>
            <DialogDescription>
              {editingUser?.full_name} ({editingUser?.email})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-user-role">Peran (Role)</Label>
              <Select
                value={role}
                onValueChange={(v) => setRole(v as UserRole)}
                disabled={editingUser?.id === currentAdminId}
              >
                <SelectTrigger id="edit-user-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="requester">Requester (Karyawan)</SelectItem>
                  <SelectItem value="technician">Technician / Agent (Tim IT)</SelectItem>
                  <SelectItem value="admin">Admin / IT Manager</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {role === 'technician' && (
              <div className="space-y-1.5">
                <Label htmlFor="edit-user-specialty">
                  Spesialisasi Tim <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={specialty}
                  onValueChange={(v) => setSpecialty(v as TeamSpecialty)}
                >
                  <SelectTrigger id="edit-user-specialty">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="application">Tim Aplikasi</SelectItem>
                    <SelectItem value="hardware">Tim Hardware</SelectItem>
                    <SelectItem value="both">Keduanya (Aplikasi &amp; Hardware)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="edit-user-dept">Departemen</Label>
              <Select
                value={departmentId || '__none__'}
                onValueChange={(v) => setDepartmentId(v === '__none__' ? '' : v)}
              >
                <SelectTrigger id="edit-user-dept">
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
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div className="space-y-0.5 pr-3">
                <Label htmlFor="edit-user-active" className="text-sm font-medium">
                  Status Akun Aktif
                </Label>
                <p className="text-xs text-muted-foreground">
                  Akun yang dinonaktifkan tidak dapat login atau mengakses sistem.
                </p>
              </div>
              <Switch
                id="edit-user-active"
                checked={isActive}
                onCheckedChange={setIsActive}
                disabled={editingUser?.id === currentAdminId}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingUser(null)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
