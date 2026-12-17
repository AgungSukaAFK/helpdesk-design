"use client";

import { useEffect, useState, useCallback } from "react";
import { PeringatanLisensiUser } from "@/components/asset-software/lisensi-user";
import { Content } from "@/components/content";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Search,
  Users,
  ShieldAlert,
  ShieldCheck,
  Building2,
  Edit,
  Trash2,
  Loader2,
  RefreshCw,
  UserCheck,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { ProfileOrgFields } from "@/components/profile-org-fields";
import { ROLE_OPTIONS } from "@/lib/profile-options";

interface UserItem {
  id: string;
  email: string;
  name: string;
  role: string;
  departemen: string;
  perusahaan: string;
  lokasi: string;
  avatar_url?: string | null;
  created_at: string;
  last_sign_in_at?: string;
}

const LIMIT_OPTIONS = [10, 25, 50, 100];

export default function UserManagementPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [total, setTotal] = useState<number>(0);
  const [departemens, setDepartemens] = useState<string[]>([]);
  const [perusahaans, setPerusahaans] = useState<string[]>([]);

  // Filter & Pagination States
  const [search, setSearch] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [companyFilter, setCompanyFilter] = useState<string>("all");
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(25);

  // Delete Dialog States
  const [usersToDelete, setUsersToDelete] = useState<UserItem[]>([]);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const emptyNewUser = {
    email: "",
    name: "",
    password: "",
    role: "user",
    perusahaan: "",
    lokasi: "",
    departemen: "",
  };
  const [newUser, setNewUser] = useState(emptyNewUser);

  // Fetch Users
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(limit));
      if (search.trim()) params.set("search", search.trim());
      if (roleFilter !== "all") params.set("role", roleFilter);
      if (deptFilter !== "all") params.set("departemen", deptFilter);
      if (companyFilter !== "all") params.set("perusahaan", companyFilter);

      const res = await fetch(`/api/user-management?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const json = await res.json();
      setUsers(json.data || []);
      setTotal(json.total || 0);
      if (json.departemens) setDepartemens(json.departemens);
      if (json.perusahaans) setPerusahaans(json.perusahaans);
    } catch (err: any) {
      console.error("Fetch users error:", err);
      toast.error("Gagal memuat data pengguna: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, roleFilter, deptFilter, companyFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Debounce search input reset page to 1
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
    setSelectedUserIds([]);
  };

  const handleRoleChange = (val: string) => {
    setRoleFilter(val);
    setPage(1);
    setSelectedUserIds([]);
  };

  const handleDeptChange = (val: string) => {
    setDeptFilter(val);
    setPage(1);
    setSelectedUserIds([]);
  };

  const handleCompanyChange = (val: string) => {
    setCompanyFilter(val);
    setPage(1);
    setSelectedUserIds([]);
  };

  // Delete User Handler
  const handleDeleteConfirm = async () => {
    if (usersToDelete.length === 0) return;
    const targets = usersToDelete;
    setIsDeleting(true);
    const results = await Promise.allSettled(
      targets.map(async (user) => {
        const res = await fetch(`/api/user-management/${user.id}`, { method: "DELETE" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || `Gagal menghapus ${user.email}`);
        return user.id;
      })
    );
    const failedIds = results.flatMap((result, index) =>
      result.status === "rejected" ? [targets[index].id] : []
    );
    const deletedCount = targets.length - failedIds.length;

    if (deletedCount > 0) {
      toast.success(`${deletedCount} pengguna berhasil dihapus`);
    }
    if (failedIds.length > 0) {
      toast.error(`${failedIds.length} pengguna gagal dihapus`);
    }

    setSelectedUserIds(failedIds);
    setUsersToDelete([]);
    await fetchUsers();
    setIsDeleting(false);
  };

  const handleCreateUser = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newUser.departemen.trim()) {
      toast.error("Departemen wajib diisi");
      return;
    }
    setIsCreatingUser(true);
    try {
      const res = await fetch("/api/user-management", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newUser),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal menambahkan pengguna");

      toast.success("Pengguna berhasil ditambahkan dan bisa langsung login");
      setIsAddDialogOpen(false);
      setNewUser(emptyNewUser);
      setSelectedUserIds([]);
      if (page === 1) await fetchUsers();
      else setPage(1);
    } catch (err: any) {
      toast.error("Gagal menambahkan pengguna: " + err.message);
    } finally {
      setIsCreatingUser(false);
    }
  };

  const toggleUserSelection = (userId: string, checked: boolean) => {
    setSelectedUserIds((current) =>
      checked
        ? current.includes(userId) ? current : [...current, userId]
        : current.filter((id) => id !== userId)
    );
  };

  const selectedOnPage = users.filter((user) => selectedUserIds.includes(user.id)).length;
  const allUsersOnPageSelected = users.length > 0 && selectedOnPage === users.length;

  const handleSelectPage = (checked: boolean) => {
    const currentPageIds = new Set(users.map((user) => user.id));
    setSelectedUserIds((current) => {
      const remaining = current.filter((id) => !currentPageIds.has(id));
      return checked ? [...remaining, ...currentPageIds] : remaining;
    });
  };

  const handleBulkDelete = () => {
    setUsersToDelete(users.filter((user) => selectedUserIds.includes(user.id)));
  };

  // Compute summary stats
  const adminCount = users.filter((u) => u.role === "admin").length;
  const userCount = users.filter((u) => u.role === "user").length;

  const totalPages = Math.ceil(total / limit);

  return (
    <Content size="lg">
      <div className="space-y-6">
        {/* HEADER & STATS */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <Users className="h-6 w-6 text-primary" />
              User Management
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Kelola akun, role, dan departemen seluruh pengguna sistem Helpdesk.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchUsers}
              disabled={loading}
              className="flex items-center gap-1.5"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Segarkan
            </Button>
            <Button size="sm" onClick={() => setIsAddDialogOpen(true)} className="gap-1.5">
              <UserPlus className="h-4 w-4" />
              Tambah User
            </Button>
          </div>
        </div>

        {/* SUMMARY CARDS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-lg border bg-card/60 flex items-center gap-3">
            <div className="p-2 rounded-md bg-primary/10 text-primary">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Akun</p>
              <p className="text-xl font-bold text-foreground">{total}</p>
            </div>
          </div>

          <div className="p-3.5 rounded-lg border bg-card/60 flex items-center gap-3">
            <div className="p-2 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Role Admin</p>
              <p className="text-xl font-bold text-foreground">{adminCount}</p>
            </div>
          </div>

          <div className="p-3.5 rounded-lg border bg-card/60 flex items-center gap-3">
            <div className="p-2 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Role User</p>
              <p className="text-xl font-bold text-foreground">{userCount}</p>
            </div>
          </div>

          <div className="p-3.5 rounded-lg border bg-card/60 flex items-center gap-3">
            <div className="p-2 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Departemen</p>
              <p className="text-xl font-bold text-foreground">{departemens.length}</p>
            </div>
          </div>
        </div>

        {/* FILTERS */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative w-full sm:flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cari nama, email, perusahaan, lokasi, atau departemen..."
              value={search}
              onChange={handleSearchChange}
              className="pl-9"
            />
          </div>

          {/* Role Filter */}
          <Select value={roleFilter} onValueChange={handleRoleChange}>
            <SelectTrigger className="w-full sm:w-[160px]">
              <SelectValue placeholder="Pilih Role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Role</SelectItem>
              {ROLE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Perusahaan Filter */}
          <Select value={companyFilter} onValueChange={handleCompanyChange}>
            <SelectTrigger className="w-full sm:w-[220px]">
              <SelectValue placeholder="Pilih Perusahaan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Perusahaan</SelectItem>
              {perusahaans.map((p) => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Departemen Filter */}
          <Select value={deptFilter} onValueChange={handleDeptChange}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue placeholder="Pilih Departemen" />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              <SelectItem value="all">Semua Departemen</SelectItem>
              {departemens.map((dept) => (
                <SelectItem key={dept} value={dept}>
                  {dept}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedUserIds.length > 0 && (
          <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/30 px-3 py-2">
            <span className="text-sm text-muted-foreground">
              {selectedUserIds.length} pengguna dipilih di halaman ini
            </span>
            <Button
              variant="destructive"
              size="sm"
              className="gap-1.5"
              onClick={handleBulkDelete}
            >
              <Trash2 className="h-4 w-4" />
              Hapus Terpilih
            </Button>
          </div>
        )}

        {/* TABLE */}
        <div className="rounded-md border bg-card overflow-x-auto">
          <Table className="min-w-[860px]">
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead className="w-10">
                  <Checkbox
                    aria-label="Pilih semua pengguna di halaman ini"
                    checked={allUsersOnPageSelected ? true : selectedOnPage > 0 ? "indeterminate" : false}
                    onCheckedChange={(checked) => handleSelectPage(checked === true)}
                    disabled={loading || users.length === 0}
                  />
                </TableHead>
                <TableHead className="w-[50px]">No</TableHead>
                <TableHead>Pengguna</TableHead>
                <TableHead>Perusahaan / Lokasi</TableHead>
                <TableHead>Departemen</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden md:table-cell">Terdaftar</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center">
                    <div className="flex items-center justify-center gap-2 text-muted-foreground">
                      <Loader2 className="h-5 w-5 animate-spin" />
                      Memuat data pengguna...
                    </div>
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                    Tidak ada pengguna yang cocok dengan filter.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((u, index) => {
                  const initials = u.name
                    ? u.name
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()
                    : u.email.slice(0, 2).toUpperCase();

                  const isUserAdmin = u.role === "admin";

                  return (
                    <TableRow key={u.id} className="hover:bg-muted/30">
                      <TableCell>
                        <Checkbox
                          aria-label={`Pilih ${u.name || u.email}`}
                          checked={selectedUserIds.includes(u.id)}
                          onCheckedChange={(checked) => toggleUserSelection(u.id, checked === true)}
                        />
                      </TableCell>
                      <TableCell className="font-medium text-muted-foreground">
                        {(page - 1) * limit + index + 1}
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8 text-xs font-semibold">
                            {u.avatar_url && <AvatarImage src={u.avatar_url} alt={u.name} className="object-cover" />}
                            <AvatarFallback className={isUserAdmin ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold" : "bg-muted text-foreground"}>
                              {initials}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium text-foreground leading-tight">
                              {u.name}
                            </p>
                            <p className="text-xs text-muted-foreground">{u.email}</p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <p className="text-sm text-foreground leading-tight">
                          {u.perusahaan && u.perusahaan !== "-" ? u.perusahaan : "-"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {u.lokasi && u.lokasi !== "-" ? u.lokasi : "-"}
                        </p>
                      </TableCell>

                      <TableCell>
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-muted text-foreground">
                          {u.departemen && u.departemen !== "-" ? u.departemen : "-"}
                        </span>
                      </TableCell>

                      <TableCell>
                        {isUserAdmin ? (
                          <Badge className="bg-amber-500/15 text-amber-700 hover:bg-amber-500/25 border-amber-500/30 dark:text-amber-300 flex items-center gap-1 w-fit">
                            <ShieldCheck className="h-3 w-3" />
                            Admin
                          </Badge>
                        ) : u.role === "designer" ? (
                          <Badge className="bg-blue-500/10 text-blue-700 hover:bg-blue-500/15 border-blue-500/25 dark:text-blue-300">
                            Designer
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            User
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="hidden md:table-cell text-xs text-muted-foreground whitespace-nowrap">
                        {u.created_at
                          ? new Date(u.created_at).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : "-"}
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button variant="outline" size="sm" className="h-8 px-2.5" asChild>
                            <Link href={`/user-management/${u.id}`} className="flex items-center gap-1">
                              <Edit className="h-3.5 w-3.5" />
                              Edit
                            </Link>
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setUsersToDelete([u])}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* FOOTER & PAGINATION */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>Tampilkan</span>
            <Select
              value={String(limit)}
              onValueChange={(val) => {
                setLimit(Number(val));
                setPage(1);
                setSelectedUserIds([]);
              }}
            >
              <SelectTrigger className="w-[70px] h-8">
                <SelectValue placeholder={String(limit)} />
              </SelectTrigger>
              <SelectContent>
                {LIMIT_OPTIONS.map((opt) => (
                  <SelectItem key={opt} value={String(opt)}>
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span>pengguna per halaman (Total {total} pengguna)</span>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-3"
                disabled={page <= 1}
                onClick={() => {
                  setSelectedUserIds([]);
                  setPage((p) => Math.max(1, p - 1));
                }}
              >
                Sebelumnya
              </Button>
              <span className="text-xs px-2 text-muted-foreground">
                Halaman {page} dari {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-3"
                disabled={page >= totalPages}
                onClick={() => {
                  setSelectedUserIds([]);
                  setPage((p) => Math.min(totalPages, p + 1));
                }}
              >
                Selanjutnya
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* DIALOG KONFIRMASI HAPUS */}
      <Dialog
        open={usersToDelete.length > 0}
        onOpenChange={(open) => {
          if (!open) setUsersToDelete([]);
        }}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              Hapus Akun Pengguna
            </DialogTitle>
            <DialogDescription className="pt-2">
              {usersToDelete.length === 1 ? (
                <>
                  Apakah Anda yakin ingin menghapus akun{" "}
                  <strong className="text-foreground">
                    {usersToDelete[0].name || usersToDelete[0].email}
                  </strong>
                  ? Tindakan ini bersifat permanen dan tidak dapat dibatalkan.
                </>
              ) : (
                `Apakah Anda yakin ingin menghapus ${usersToDelete.length} akun? Tindakan ini bersifat permanen dan tidak dapat dibatalkan.`
              )}
            </DialogDescription>
          </DialogHeader>
          {usersToDelete.length > 0 && <PeringatanLisensiUser userIds={usersToDelete.map((u) => u.id)} />}
          <DialogFooter className="gap-2 sm:gap-0 pt-4">
            <Button
              variant="outline"
              onClick={() => setUsersToDelete([])}
              disabled={isDeleting}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="gap-1.5"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menghapus...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  Hapus {usersToDelete.length === 1 ? "Pengguna" : `${usersToDelete.length} Pengguna`}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" />
              Tambah User
            </DialogTitle>
            <DialogDescription>
              Akun langsung aktif dan bisa dipakai login dengan email dan password di bawah.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-user-name">Nama lengkap</Label>
              <Input
                id="new-user-name"
                value={newUser.name}
                onChange={(event) => setNewUser({ ...newUser, name: event.target.value })}
                autoComplete="name"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-user-email">Email</Label>
              <Input
                id="new-user-email"
                type="email"
                value={newUser.email}
                onChange={(event) => setNewUser({ ...newUser, email: event.target.value })}
                autoComplete="email"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-user-password">Password</Label>
              <Input
                id="new-user-password"
                type="password"
                value={newUser.password}
                onChange={(event) => setNewUser({ ...newUser, password: event.target.value })}
                autoComplete="new-password"
                minLength={6}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-user-role">Role</Label>
              <Select
                value={newUser.role}
                onValueChange={(role) => setNewUser({ ...newUser, role })}
              >
                <SelectTrigger id="new-user-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ProfileOrgFields
              key={isAddDialogOpen ? "buka" : "tutup"}
              idPrefix="new-user"
              value={newUser}
              onChange={(org) => setNewUser({ ...newUser, ...org })}
              disabled={isCreatingUser}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddDialogOpen(false)}
                disabled={isCreatingUser}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isCreatingUser} className="gap-1.5">
                {isCreatingUser && <Loader2 className="h-4 w-4 animate-spin" />}
                Tambah User
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Content>
  );
}
