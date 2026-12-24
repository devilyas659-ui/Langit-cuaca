import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import {
  addDelegatedAdmin,
  BOOTSTRAPPED_ADMIN_EMAIL,
  fetchAdminUsers,
  fetchDelegatedAdmins,
  fetchUsageLogs,
  removeDelegatedAdmin,
  saveAppConfig,
  setUserBlockedStatus,
  type AdminUserRecord,
  type AppConfig,
  type DelegatedAdminRecord,
  type UsageLogRecord,
} from '../services/adminService';

interface AdminDashboardViewProps {
  currentUser: User;
  appConfig: AppConfig;
  onBackToApp: () => void;
}

type LogFilter = 'all' | 'login' | 'admin';

function formatRelativeTime(ms: number | null): string {
  if (!ms) return 'Belum tercatat';
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} hari lalu`;
}

export function AdminDashboardView({
  currentUser,
  appConfig,
  onBackToApp,
}: AdminDashboardViewProps) {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [logs, setLogs] = useState<UsageLogRecord[]>([]);
  const [delegatedAdmins, setDelegatedAdmins] = useState<DelegatedAdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Editable appConfig draft
  const [maintenanceMode, setMaintenanceMode] = useState(appConfig.maintenanceMode);
  const [maintenanceMessage, setMaintenanceMessage] = useState(appConfig.maintenanceMessage);
  const [announcementEnabled, setAnnouncementEnabled] = useState(appConfig.announcementEnabled);
  const [announcementText, setAnnouncementText] = useState(appConfig.announcementText);
  const [allowNewSignups, setAllowNewSignups] = useState(appConfig.allowNewSignups);
  const [savingConfig, setSavingConfig] = useState(false);

  // Search & filter state
  const [userSearch, setUserSearch] = useState('');
  const [logFilter, setLogFilter] = useState<LogFilter>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Delegated admin form
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);

  useEffect(() => {
    setMaintenanceMode(appConfig.maintenanceMode);
    setMaintenanceMessage(appConfig.maintenanceMessage);
    setAnnouncementEnabled(appConfig.announcementEnabled);
    setAnnouncementText(appConfig.announcementText);
    setAllowNewSignups(appConfig.allowNewSignups);
  }, [
    appConfig.maintenanceMode,
    appConfig.maintenanceMessage,
    appConfig.announcementEnabled,
    appConfig.announcementText,
    appConfig.allowNewSignups,
  ]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2800);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [uRes, lRes, aRes] = await Promise.all([
        fetchAdminUsers(),
        fetchUsageLogs(),
        fetchDelegatedAdmins(),
      ]);
      setUsers(uRes);
      setLogs(lRes);
      setDelegatedAdmins(aRes);
    } catch {
      setErrorMsg('Gagal memuat data admin. Pastikan akun Anda terverifikasi sebagai admin.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const active24hCount = useMemo(() => {
    const cutoff = Date.now() - 24 * 3600 * 1000;
    return users.filter((u) => (u.lastSeenMs ?? u.updatedAtMs ?? 0) >= cutoff).length;
  }, [users]);

  const blockedCount = useMemo(() => users.filter((u) => u.isBlocked).length, [users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.selectedCityId.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const filteredLogs = useMemo(() => {
    if (logFilter === 'login') return logs.filter((l) => l.action === 'login');
    if (logFilter === 'admin') return logs.filter((l) => l.action !== 'login');
    return logs;
  }, [logs, logFilter]);

  const handleSaveConfig = async (override?: Partial<AppConfig>, detailOverride?: string) => {
    const nextConfig = {
      maintenanceMode: override?.maintenanceMode ?? maintenanceMode,
      maintenanceMessage: override?.maintenanceMessage ?? maintenanceMessage,
      announcementEnabled: override?.announcementEnabled ?? announcementEnabled,
      announcementText: override?.announcementText ?? announcementText,
      allowNewSignups: override?.allowNewSignups ?? allowNewSignups,
    };
    setSavingConfig(true);
    setErrorMsg(null);
    try {
      await saveAppConfig(
        currentUser,
        nextConfig,
        override?.announcementEnabled !== undefined ? 'admin_announcement' : 'admin_config',
        detailOverride ||
          `Maintenance: ${nextConfig.maintenanceMode ? 'ON' : 'OFF'} · Pendaftaran: ${
            nextConfig.allowNewSignups ? 'Buka' : 'Tutup'
          }`
      );
      showToast('Pengaturan berhasil disimpan dan langsung aktif.');
      fetchUsageLogs().then(setLogs).catch(() => {});
    } catch {
      setErrorMsg('Gagal menyimpan pengaturan ke server.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleBlock = async (target: AdminUserRecord) => {
    if (target.uid === currentUser.uid) return;
    setBusyUid(target.uid);
    setErrorMsg(null);
    try {
      const nextBlocked = !target.isBlocked;
      await setUserBlockedStatus(currentUser, target.uid, target.displayName, nextBlocked);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, isBlocked: nextBlocked } : u))
      );
      showToast(
        nextBlocked
          ? `Akses ${target.displayName} berhasil diblokir.`
          : `Akses ${target.displayName} kembali aktif.`
      );
      fetchUsageLogs().then(setLogs).catch(() => {});
    } catch {
      setErrorMsg('Gagal mengubah status blokir pengguna.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim()) return;
    setAddingAdmin(true);
    setErrorMsg(null);
    try {
      await addDelegatedAdmin(currentUser, newAdminUid, newAdminLabel);
      setNewAdminUid('');
      setNewAdminLabel('');
      showToast('Admin baru berhasil ditambahkan.');
      const [aRes, lRes] = await Promise.all([fetchDelegatedAdmins(), fetchUsageLogs()]);
      setDelegatedAdmins(aRes);
      setLogs(lRes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambahkan admin.');
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (entry: DelegatedAdminRecord) => {
    setBusyUid(entry.uid);
    setErrorMsg(null);
    try {
      await removeDelegatedAdmin(currentUser, entry.uid, entry.label);
      setDelegatedAdmins((prev) => prev.filter((a) => a.uid !== entry.uid));
      showToast(`Akses admin ${entry.label} dihapus.`);
      fetchUsageLogs().then(setLogs).catch(() => {});
    } catch {
      setErrorMsg('Gagal menghapus akses admin.');
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToApp}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white/10 px-3.5 text-xs font-medium text-white transition hover:bg-white/18"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Aplikasi</span>
        </button>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white/10 px-3.5 text-xs font-medium text-white transition hover:bg-white/18 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Hero Summary */}
      <section className="ios-glass rounded-3xl p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-200">
              <ShieldCheck className="h-4 w-4" />
              <span>Panel Admin · {currentUser.email}</span>
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Kontrol Penggunaan Langit
            </h1>
            <p className="mt-1 text-sm text-white/75">
              Atur mode standby, siarkan pengumuman live, kelola pengguna, dan pantau aktivitas masuk secara real-time.
            </p>
          </div>
          {feedback && (
            <p className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300/30 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-100">
              <Check className="h-3.5 w-3.5" />
              <span>{feedback}</span>
            </p>
          )}
        </div>

        {errorMsg && (
          <p className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-100">
            {errorMsg}
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/12 pt-5 sm:grid-cols-4">
          <div>
            <span className="text-xs text-white/60">Total Pengguna</span>
            <p className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums sm:text-3xl">
              {users.length}
            </p>
          </div>
          <div>
            <span className="text-xs text-white/60">Aktif 24 Jam</span>
            <p className="mt-1 font-mono text-2xl font-semibold text-cyan-200 tabular-nums sm:text-3xl">
              {active24hCount}
            </p>
          </div>
          <div>
            <span className="text-xs text-white/60">Diblokir</span>
            <p className="mt-1 font-mono text-2xl font-semibold text-rose-200 tabular-nums sm:text-3xl">
              {blockedCount}
            </p>
          </div>
          <div>
            <span className="text-xs text-white/60">Status Server</span>
            <p className={`mt-1 font-display text-xl font-semibold ${appConfig.maintenanceMode ? 'text-amber-200' : 'text-emerald-200'}`}>
              {appConfig.maintenanceMode ? 'Standby' : 'Aktif'}
            </p>
          </div>
        </div>
      </section>

      {/* Live System & Usage Controls */}
      <section className="ios-glass rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-2 border-b border-white/12 pb-3">
          <Wrench className="h-4 w-4 text-amber-200" />
          <h2 className="font-display text-base font-semibold text-white">
            Kontrol Sistem Real-Time
          </h2>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {/* Toggle 1: Maintenance Mode */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/12 bg-white/6 p-4">
            <div>
              <p className="text-sm font-semibold text-white">Mode Standby / Off</p>
              <p className="mt-1 text-xs leading-relaxed text-white/70">
                Saat aktif, pengguna biasa melihat layar perbaikan. Admin tetap bisa masuk penuh.
              </p>
            </div>
            <button
              type="button"
              disabled={savingConfig}
              onClick={() => {
                const next = !maintenanceMode;
                setMaintenanceMode(next);
                handleSaveConfig(
                  { maintenanceMode: next },
                  `Mengubah Mode Standby menjadi ${next ? 'AKTIF' : 'NONAKTIF'}`
                );
              }}
              className={`min-h-[44px] w-full rounded-xl text-xs font-semibold transition disabled:opacity-60 ${
                maintenanceMode
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-white/14 text-white hover:bg-white/22'
              }`}
            >
              {maintenanceMode ? 'Sedang Aktif (Standby ON)' : 'Sedang Nonaktif (Publik ON)'}
            </button>
          </div>

          {/* Toggle 2: Allow New Signups */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/12 bg-white/6 p-4">
            <div>
              <p className="text-sm font-semibold text-white">Pendaftaran Baru</p>
              <p className="mt-1 text-xs leading-relaxed text-white/70">
                Tutup sementara jika ingin membatasi hanya pengguna lama atau admin yang dapat masuk.
              </p>
            </div>
            <button
              type="button"
              disabled={savingConfig}
              onClick={() => {
                const next = !allowNewSignups;
                setAllowNewSignups(next);
                handleSaveConfig(
                  { allowNewSignups: next },
                  `${next ? 'Membuka' : 'Menutup'} pendaftaran pengguna baru`
                );
              }}
              className={`min-h-[44px] w-full rounded-xl text-xs font-semibold transition disabled:opacity-60 ${
                allowNewSignups
                  ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                  : 'bg-rose-400/20 text-rose-100 border border-rose-300/35 hover:bg-rose-400/30'
              }`}
            >
              {allowNewSignups ? 'Dibuka (Normal)' : 'Ditutup Sementara'}
            </button>
          </div>

          {/* Toggle 3: Live Announcement */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/12 bg-white/6 p-4">
            <div>
              <p className="text-sm font-semibold text-white">Pengumuman Live</p>
              <p className="mt-1 text-xs leading-relaxed text-white/70">
                Tampilkan spanduk pengumuman penting (mis. peringatan hujan Nataru) ke semua pengguna.
              </p>
            </div>
            <button
              type="button"
              disabled={savingConfig}
              onClick={() => {
                const next = !announcementEnabled;
                setAnnouncementEnabled(next);
                handleSaveConfig(
                  { announcementEnabled: next },
                  `${next ? 'Mengaktifkan' : 'Menonaktifkan'} pengumuman live`
                );
              }}
              className={`min-h-[44px] w-full rounded-xl text-xs font-semibold transition disabled:opacity-60 ${
                announcementEnabled
                  ? 'bg-cyan-300 text-slate-950 hover:bg-cyan-200'
                  : 'bg-white/14 text-white hover:bg-white/22'
              }`}
            >
              {announcementEnabled ? 'Pengumuman Ditampilkan' : 'Pengumuman Disembunyikan'}
            </button>
          </div>
        </div>

        {/* Message Editors */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-white/75">
              Pesan Layar Standby (maks 240 karakter)
            </label>
            <textarea
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              maxLength={240}
              rows={2}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-white/6 px-3.5 py-2.5 text-xs text-white placeholder:text-white/40 focus:border-cyan-300 focus:outline-none"
            />
          </div>
          <div>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-white/75">
              <Megaphone className="h-3.5 w-3.5 text-cyan-200" />
              <span>Teks Pengumuman Live (maks 240 karakter)</span>
            </label>
            <textarea
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              maxLength={240}
              rows={2}
              placeholder="Contoh: Hati-hati hujan lebat jalur mudik Nataru malam ini."
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-white/6 px-3.5 py-2.5 text-xs text-white placeholder:text-white/40 focus:border-cyan-300 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            disabled={savingConfig}
            onClick={() => handleSaveConfig()}
            className="animate-neon-bg inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-xs font-semibold text-white transition hover:scale-[1.015] disabled:opacity-60"
          >
            {savingConfig ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            <span>Simpan Teks & Pengaturan</span>
          </button>
        </div>
      </section>

      {/* Users & Logs Split */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* User Management */}
        <section className="ios-glass rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-sky-200" />
              <h2 className="font-display text-base font-semibold text-white">
                Kelola Pengguna ({filteredUsers.length})
              </h2>
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Cari nama atau kota..."
                className="min-h-[38px] w-full rounded-xl border border-white/15 bg-white/8 pl-8 pr-3 text-xs text-white placeholder:text-white/45 focus:border-cyan-300 focus:outline-none"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-white/70">
              <Loader2 className="h-4 w-4 animate-spin text-sky-200" />
              <span>Memuat daftar pengguna...</span>
            </div>
          ) : filteredUsers.length === 0 ? (
            <p className="py-8 text-center text-xs text-white/60">
              Belum ada data pengguna yang cocok.
            </p>
          ) : (
            <div className="mt-2 divide-y divide-white/10">
              {filteredUsers.map((u) => {
                const isSelf = u.uid === currentUser.uid;
                const busy = busyUid === u.uid;
                return (
                  <div
                    key={u.uid}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {u.displayName}
                        {isSelf && (
                          <span className="ml-2 text-xs text-cyan-200">(Anda)</span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-white/60 tabular-nums">
                        Kota: {u.selectedCityId}
                        <span className="mx-1.5 text-white/30">·</span>
                        Aktif: {formatRelativeTime(u.lastSeenMs ?? u.updatedAtMs)}
                        <span className="mx-1.5 text-white/30">·</span>
                        <span className={u.isBlocked ? 'text-rose-200 font-medium' : 'text-emerald-200'}>
                          {u.isBlocked ? 'Diblokir' : 'Aktif'}
                        </span>
                      </p>
                    </div>

                    {!isSelf && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleBlock(u)}
                        className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition disabled:opacity-60 ${
                          u.isBlocked
                            ? 'bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                            : 'bg-rose-500/18 text-rose-100 hover:bg-rose-500/28'
                        }`}
                      >
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : u.isBlocked ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Ban className="h-3.5 w-3.5" />
                        )}
                        <span>{u.isBlocked ? 'Aktifkan' : 'Blokir'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Activity Audit Log */}
        <section className="ios-glass rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-fuchsia-200" />
              <h2 className="font-display text-base font-semibold text-white">
                Riwayat Aktivitas
              </h2>
            </div>

            <div className="flex gap-1 rounded-xl bg-white/8 p-1">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'login', label: 'Login' },
                  { id: 'admin', label: 'Admin' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLogFilter(f.id)}
                  className={`min-h-[30px] rounded-lg px-2.5 text-[11px] font-medium transition ${
                    logFilter === f.id
                      ? 'bg-white text-slate-900'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2 max-h-[360px] divide-y divide-white/8 overflow-y-auto pr-1">
            {filteredLogs.length === 0 ? (
              <p className="py-8 text-center text-xs text-white/60">
                Belum ada catatan aktivitas.
              </p>
            ) : (
              filteredLogs.map((l) => (
                <div key={l.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-white">
                      {l.actorName}
                    </span>
                    <span className="shrink-0 text-[11px] text-white/50 tabular-nums">
                      {formatRelativeTime(l.createdAtMs)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-white/70">{l.detail}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Delegated Admin Management */}
      <section className="ios-glass rounded-3xl p-5 sm:p-6">
        <div className="border-b border-white/12 pb-3">
          <h2 className="font-display text-base font-semibold text-white">
            Daftar Akses Admin
          </h2>
          <p className="mt-0.5 text-xs text-white/65">
            Admin utama terverifikasi otomatis. Anda dapat menambahkan UID Firebase pengguna lain sebagai admin tambahan.
          </p>
        </div>

        <div className="mt-3 divide-y divide-white/10">
          <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <div>
              <p className="font-medium text-white">{BOOTSTRAPPED_ADMIN_EMAIL}</p>
              <p className="text-xs text-cyan-200">Admin Utama (Pemilik)</p>
            </div>
          </div>

          {delegatedAdmins.map((a) => (
            <div key={a.uid} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{a.label}</p>
                <p className="truncate font-mono text-[11px] text-white/55">{a.uid}</p>
              </div>
              <button
                type="button"
                disabled={busyUid === a.uid}
                onClick={() => handleRemoveAdmin(a)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-200 transition hover:bg-rose-500/25"
                aria-label="Hapus admin"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddAdmin} className="mt-4 grid gap-2 sm:grid-cols-12">
          <input
            type="text"
            value={newAdminUid}
            onChange={(e) => setNewAdminUid(e.target.value)}
            placeholder="UID Firebase admin baru"
            className="min-h-[44px] rounded-xl border border-white/15 bg-white/8 px-3.5 text-xs text-white placeholder:text-white/45 focus:border-cyan-300 focus:outline-none sm:col-span-5"
          />
          <input
            type="text"
            value={newAdminLabel}
            onChange={(e) => setNewAdminLabel(e.target.value)}
            placeholder="Nama / Label admin"
            className="min-h-[44px] rounded-xl border border-white/15 bg-white/8 px-3.5 text-xs text-white placeholder:text-white/45 focus:border-cyan-300 focus:outline-none sm:col-span-4"
          />
          <button
            type="submit"
            disabled={addingAdmin || !newAdminUid.trim()}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-xs font-semibold text-slate-900 transition hover:bg-white/90 disabled:opacity-50 sm:col-span-3"
          >
            {addingAdmin ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>Tambah Admin</span>
          </button>
        </form>
      </section>
    </div>
  );
}
