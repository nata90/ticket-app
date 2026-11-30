'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Globe, Loader2, Pencil, Plus, Search, Trash2, User } from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteCannedResponseAction,
  upsertCannedResponseAction,
} from '@/actions/canned-responses';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Textarea } from '@/components/ui/textarea';
import { TICKET_TYPE_LABELS } from '@/lib/utils';
import type { CannedResponse, Profile, TicketType } from '@/types/database';

interface CannedResponsesClientProps {
  profile: Profile;
  items: CannedResponse[];
}

const VARIABLES = ['{{requester_name}}', '{{ticket_number}}', '{{technician_name}}'];

export function CannedResponsesClient({ profile, items }: CannedResponsesClientProps) {
  const router = useRouter();
  const isAdmin = profile.role === 'admin';

  const [search, setSearch] = React.useState('');
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const [editingId, setEditingId] = React.useState<string | undefined>(undefined);
  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [ticketType, setTicketType] = React.useState<'general' | TicketType>('general');
  const [isGlobal, setIsGlobal] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.title.toLowerCase().includes(q) || i.body.toLowerCase().includes(q)
    );
  }, [items, search]);

  function openCreate() {
    setEditingId(undefined);
    setTitle('');
    setBody('');
    setTicketType('general');
    setIsGlobal(isAdmin);
    setDialogOpen(true);
  }

  function openEdit(item: CannedResponse) {
    setEditingId(item.id);
    setTitle(item.title);
    setBody(item.body);
    setTicketType(item.ticket_type ?? 'general');
    setIsGlobal(item.is_global);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await upsertCannedResponseAction({
      id: editingId,
      title,
      body,
      ticket_type: ticketType === 'general' ? null : ticketType,
      is_global: isAdmin ? isGlobal : false,
    });
    setSaving(false);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal menyimpan template.');
      return;
    }
    toast.success(res.message);
    setDialogOpen(false);
    router.refresh();
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    const res = await deleteCannedResponseAction(id);
    setDeletingId(null);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal menghapus template.');
      return;
    }
    toast.success(res.message);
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
            placeholder="Cari template balasan..."
            className="pl-9"
          />
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Buat Template Baru
        </Button>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-2">
            <p className="font-medium text-sm">Belum ada template balasan cepat.</p>
            <p className="text-xs text-muted-foreground">
              Buat template untuk mempercepat respons berulang kepada pengguna.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => {
            const canMutate = isAdmin || (item.created_by === profile.id && !item.is_global);
            return (
              <Card key={item.id} className="flex flex-col">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <CardDescription className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">
                          {item.ticket_type ? TICKET_TYPE_LABELS[item.ticket_type] : 'Umum'}
                        </Badge>
                        {item.is_global ? (
                          <Badge variant="default">
                            <Globe className="h-3 w-3" aria-hidden="true" />
                            Global
                          </Badge>
                        ) : (
                          <Badge variant="secondary">
                            <User className="h-3 w-3" aria-hidden="true" />
                            Pribadi
                          </Badge>
                        )}
                      </CardDescription>
                    </div>

                    {canMutate && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Edit ${item.title}`}
                          onClick={() => openEdit(item)}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          aria-label={`Hapus ${item.title}`}
                          onClick={() => handleDelete(item.id)}
                          disabled={deletingId === item.id}
                        >
                          {deletingId === item.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          )}
                        </Button>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground rounded-lg bg-secondary/50 p-3">
                    {item.body}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingId ? 'Edit Template Balasan' : 'Tambah Template Balasan Cepat'}
            </DialogTitle>
            <DialogDescription>
              Gunakan variabel dinamis untuk menyisipkan nama pelapor, nomor tiket, dan nama teknisi
              secara otomatis.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tpl-title">Judul Template</Label>
              <Input
                id="tpl-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Permintaan Screenshot Error"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tpl-category">Kategori</Label>
              <Select
                value={ticketType}
                onValueChange={(v) => setTicketType(v as 'general' | TicketType)}
              >
                <SelectTrigger id="tpl-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">Umum (Semua Tiket)</SelectItem>
                  <SelectItem value="application">Aplikasi</SelectItem>
                  <SelectItem value="hardware">Hardware</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="tpl-body">Isi Template</Label>
                <div className="flex flex-wrap gap-1">
                  {VARIABLES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setBody((prev) => `${prev}${prev ? ' ' : ''}${v}`)}
                      className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-primary hover:bg-accent cursor-pointer"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <Textarea
                id="tpl-body"
                required
                rows={5}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Halo {{requester_name}}, terima kasih telah melaporkan tiket {{ticket_number}}..."
              />
            </div>

            {isAdmin && (
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="tpl-global" className="text-sm font-medium">
                    Template Global
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Jika aktif, seluruh Teknisi dapat menggunakan template ini.
                  </p>
                </div>
                <Switch id="tpl-global" checked={isGlobal} onCheckedChange={setIsGlobal} />
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Simpan Template
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
