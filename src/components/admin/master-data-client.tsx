'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import {
  toggleMasterItemActiveAction,
  upsertApplicationAction,
  upsertDepartmentAction,
  upsertHardwareTypeAction,
  upsertLocationAction,
  upsertSubcategoryAction,
} from '@/actions/admin';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { TICKET_TYPE_LABELS } from '@/lib/utils';
import type {
  ApplicationItem,
  Department,
  HardwareType,
  LocationItem,
  TicketSubcategory,
  TicketType,
} from '@/types/database';

interface MasterDataClientProps {
  applications: ApplicationItem[];
  hardwareTypes: HardwareType[];
  subcategories: TicketSubcategory[];
  locations: LocationItem[];
  departments: Department[];
}

type EntityTab = 'applications' | 'hardware_types' | 'ticket_subcategories' | 'locations' | 'departments';

export function MasterDataClient({
  applications,
  hardwareTypes,
  subcategories,
  locations,
  departments,
}: MasterDataClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<EntityTab>('applications');
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  // Form states
  const [editId, setEditId] = React.useState<string | undefined>();
  const [name, setName] = React.useState('');
  const [code, setCode] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [buildingFloor, setBuildingFloor] = React.useState('');
  const [subType, setSubType] = React.useState<TicketType>('application');
  const [isActive, setIsActive] = React.useState(true);

  function openNewModal(tab: EntityTab) {
    setActiveTab(tab);
    setEditId(undefined);
    setName('');
    setCode('');
    setDescription('');
    setBuildingFloor('');
    setSubType('application');
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEditApp(item: ApplicationItem) {
    setActiveTab('applications');
    setEditId(item.id);
    setName(item.name);
    setCode(item.code ?? '');
    setDescription(item.description ?? '');
    setIsActive(item.is_active);
    setDialogOpen(true);
  }

  function openEditHw(item: HardwareType) {
    setActiveTab('hardware_types');
    setEditId(item.id);
    setName(item.name);
    setDescription(item.description ?? '');
    setIsActive(item.is_active);
    setDialogOpen(true);
  }

  function openEditSub(item: TicketSubcategory) {
    setActiveTab('ticket_subcategories');
    setEditId(item.id);
    setName(item.name);
    setSubType(item.ticket_type);
    setIsActive(item.is_active);
    setDialogOpen(true);
  }

  function openEditLoc(item: LocationItem) {
    setActiveTab('locations');
    setEditId(item.id);
    setName(item.name);
    setBuildingFloor(item.building_floor ?? '');
    setIsActive(item.is_active);
    setDialogOpen(true);
  }

  function openEditDept(item: Department) {
    setActiveTab('departments');
    setEditId(item.id);
    setName(item.name);
    setIsActive(item.is_active);
    setDialogOpen(true);
  }

  async function handleToggle(table: EntityTab, id: string, nextActive: boolean) {
    const res = await toggleMasterItemActiveAction(table, id, nextActive);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal mengubah status.');
      return;
    }
    toast.success(res.message);
    router.refresh();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    let res;
    if (activeTab === 'applications') {
      res = await upsertApplicationAction({
        id: editId,
        name,
        code,
        description,
        is_active: isActive,
      });
    } else if (activeTab === 'hardware_types') {
      res = await upsertHardwareTypeAction({
        id: editId,
        name,
        description,
        is_active: isActive,
      });
    } else if (activeTab === 'ticket_subcategories') {
      res = await upsertSubcategoryAction({
        id: editId,
        ticket_type: subType,
        name,
        is_active: isActive,
      });
    } else if (activeTab === 'locations') {
      res = await upsertLocationAction({
        id: editId,
        name,
        building_floor: buildingFloor,
        is_active: isActive,
      });
    } else {
      res = await upsertDepartmentAction({
        id: editId,
        name,
        is_active: isActive,
      });
    }

    setSaving(false);
    if (!res.success) {
      toast.error(res.error ?? 'Gagal menyimpan data.');
      return;
    }
    toast.success(res.message);
    setDialogOpen(false);
    router.refresh();
  }

  const modalTitles: Record<EntityTab, string> = {
    applications: 'Aplikasi Internal',
    hardware_types: 'Jenis Perangkat Hardware',
    ticket_subcategories: 'Sub-Kategori Tiket',
    locations: 'Lokasi / Ruangan',
    departments: 'Departemen',
  };

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as EntityTab)}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="applications">Aplikasi ({applications.length})</TabsTrigger>
            <TabsTrigger value="hardware_types">Hardware ({hardwareTypes.length})</TabsTrigger>
            <TabsTrigger value="ticket_subcategories">
              Sub-Kategori ({subcategories.length})
            </TabsTrigger>
            <TabsTrigger value="locations">Lokasi ({locations.length})</TabsTrigger>
            <TabsTrigger value="departments">Departemen ({departments.length})</TabsTrigger>
          </TabsList>

          <Button onClick={() => openNewModal(activeTab)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah {modalTitles[activeTab]}
          </Button>
        </div>

        {/* Applications */}
        <TabsContent value="applications">
          <ResponsiveTableWrapper label="Master data aplikasi">
            <Table>
              <TableCaption>Daftar aplikasi internal perusahaan</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Aplikasi</TableHead>
                  <TableHead>Kode</TableHead>
                  <TableHead>Deskripsi</TableHead>
                  <TableHead>Aktif</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {applications.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="font-mono text-xs">{item.code || '-'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-md truncate">
                      {item.description || '-'}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={item.is_active}
                        onCheckedChange={(v) => handleToggle('applications', item.id, v)}
                        aria-label={`Status aktif ${item.name}`}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => openEditApp(item)}>
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ResponsiveTableWrapper>
        </TabsContent>

        {/* Hardware Types */}
        <TabsContent value="hardware_types">
          <ResponsiveTableWrapper label="Master data jenis hardware">
            <Table>
              <TableCaption>Daftar jenis perangkat hardware</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Jenis Perangkat</TableHead>
                  <TableHead>Deskripsi</TableHead>
                  <TableHead>Aktif</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {hardwareTypes.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-md truncate">
                      {item.description || '-'}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={item.is_active}
                        onCheckedChange={(v) => handleToggle('hardware_types', item.id, v)}
                        aria-label={`Status aktif ${item.name}`}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => openEditHw(item)}>
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ResponsiveTableWrapper>
        </TabsContent>

        {/* Subcategories */}
        <TabsContent value="ticket_subcategories">
          <ResponsiveTableWrapper label="Master data sub-kategori tiket">
            <Table>
              <TableCaption>Daftar sub-kategori tiket Aplikasi dan Hardware</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Sub-Kategori</TableHead>
                  <TableHead>Tipe Masalah</TableHead>
                  <TableHead>Aktif</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subcategories.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>
                      <Badge variant={item.ticket_type === 'application' ? 'purple' : 'outline'}>
                        {TICKET_TYPE_LABELS[item.ticket_type]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={item.is_active}
                        onCheckedChange={(v) => handleToggle('ticket_subcategories', item.id, v)}
                        aria-label={`Status aktif ${item.name}`}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => openEditSub(item)}>
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ResponsiveTableWrapper>
        </TabsContent>

        {/* Locations */}
        <TabsContent value="locations">
          <ResponsiveTableWrapper label="Master data lokasi ruangan">
            <Table>
              <TableCaption>Daftar lokasi dan ruangan kantor</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Lokasi / Ruangan</TableHead>
                  <TableHead>Gedung / Lantai</TableHead>
                  <TableHead>Aktif</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {locations.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.building_floor || '-'}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={item.is_active}
                        onCheckedChange={(v) => handleToggle('locations', item.id, v)}
                        aria-label={`Status aktif ${item.name}`}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => openEditLoc(item)}>
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ResponsiveTableWrapper>
        </TabsContent>

        {/* Departments */}
        <TabsContent value="departments">
          <ResponsiveTableWrapper label="Master data departemen">
            <Table>
              <TableCaption>Daftar departemen karyawan</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Departemen</TableHead>
                  <TableHead>Aktif</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell>
                      <Switch
                        checked={item.is_active}
                        onCheckedChange={(v) => handleToggle('departments', item.id, v)}
                        aria-label={`Status aktif ${item.name}`}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => openEditDept(item)}>
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ResponsiveTableWrapper>
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editId ? `Edit ${modalTitles[activeTab]}` : `Tambah ${modalTitles[activeTab]}`}
            </DialogTitle>
            <DialogDescription>
              Master data menggunakan soft-delete agar referensi pada tiket historis tetap utuh.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="md-name">Nama</Label>
              <Input
                id="md-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`Masukkan nama ${modalTitles[activeTab].toLowerCase()}`}
              />
            </div>

            {activeTab === 'applications' && (
              <div className="space-y-1.5">
                <Label htmlFor="md-code">Kode / Singkatan (Opsional)</Label>
                <Input
                  id="md-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Contoh: ERP, HRIS, POS"
                />
              </div>
            )}

            {(activeTab === 'applications' || activeTab === 'hardware_types') && (
              <div className="space-y-1.5">
                <Label htmlFor="md-desc">Deskripsi (Opsional)</Label>
                <Textarea
                  id="md-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Keterangan singkat..."
                />
              </div>
            )}

            {activeTab === 'ticket_subcategories' && (
              <div className="space-y-1.5">
                <Label htmlFor="md-type">Tipe Masalah</Label>
                <Select value={subType} onValueChange={(v) => setSubType(v as TicketType)}>
                  <SelectTrigger id="md-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="application">Aplikasi</SelectItem>
                    <SelectItem value="hardware">Hardware</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {activeTab === 'locations' && (
              <div className="space-y-1.5">
                <Label htmlFor="md-floor">Gedung / Lantai (Opsional)</Label>
                <Input
                  id="md-floor"
                  value={buildingFloor}
                  onChange={(e) => setBuildingFloor(e.target.value)}
                  placeholder="Contoh: Gedung Utama Lt. 2"
                />
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <Label htmlFor="md-active" className="text-sm font-medium">
                Tampilkan di Formulir (Aktif)
              </Label>
              <Switch id="md-active" checked={isActive} onCheckedChange={setIsActive} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
