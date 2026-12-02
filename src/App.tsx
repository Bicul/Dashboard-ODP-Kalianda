import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  CloudCog,
  Eye,
  Grid3X3,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  ShieldCheck,
  Table2,
  X,
  XCircle,
} from 'lucide-react';
import { AccessControlView } from './components/AccessControlView';
import { AnalyticsView } from './components/AnalyticsView';
import { CustomerFormDrawer } from './components/CustomerFormDrawer';
import { CustomerTableView } from './components/CustomerTableView';
import { DuplicateCheckView } from './components/DuplicateCheckView';
import { LoginScreen } from './components/LoginScreen';
import { PortMatrixView } from './components/PortMatrixView';
import { SyncCenterView } from './components/SyncCenterView';
import { useAuth } from './contexts/AuthContext';
import { fetchOdpDataSource, postAppsScriptSync } from './services/syncService';
import {
  AppView,
  CustomerRecord,
  CustomerStatus,
  DrawerTab,
  SyncConfig,
  SyncLogEntry,
} from './types/odp';
import {
  computeDpSummaries,
  DEFAULT_APPS_SCRIPT_URL,
  DEFAULT_DATA_SOURCE_URL,
  FALLBACK_LOCAL_DATA_URL,
  generateRecordId,
  PRESET_LAYANAN,
} from './utils/odpUtils';

const STORAGE_DATA_KEY = 'biznet_odp_records_v1';
const STORAGE_CONFIG_KEY = 'biznet_odp_sync_config_v3';

interface ToastBanner {
  id: string;
  type: 'success' | 'warning' | 'error';
  message: string;
}

const DEFAULT_CONFIG: SyncConfig = {
  dataSourceUrl: DEFAULT_DATA_SOURCE_URL,
  appsScriptUrl: DEFAULT_APPS_SCRIPT_URL,
  enableRemotePost: true,
  postContentType: 'text/plain',
};

interface NavItem {
  id: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Ringkasan & Analisis', icon: BarChart3 },
  { id: 'matrix', label: 'Peta 16-Port ODP', icon: Grid3X3 },
  { id: 'table', label: 'Data Pelanggan', icon: Table2 },
  { id: 'duplicates', label: 'Cek Data Double', icon: AlertTriangle },
  { id: 'sync', label: 'Sinkronisasi & Impor', icon: CloudCog, adminOnly: true },
  { id: 'access', label: 'Sandi Admin', icon: ShieldCheck, adminOnly: true },
];

export default function App() {
  const { isAuthenticated, isAdmin, isAuthReady, logout } = useAuth();
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [records, setRecords] = useState<CustomerRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const [config, setConfig] = useState<SyncConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CONFIG_KEY);
      if (saved) return { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_CONFIG;
  });

  const [logs, setLogs] = useState<SyncLogEntry[]>([]);
  const [toast, setToast] = useState<ToastBanner | null>(null);

  // Table pre-filter when jumping from Analytics
  const [tableDpFilter, setTableDpFilter] = useState('');

  // Form Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('add');
  const [prefillDp, setPrefillDp] = useState('');
  const [prefillPort, setPrefillPort] = useState<number | undefined>(undefined);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);

  const showToast = useCallback((type: ToastBanner['type'], message: string) => {
    const id = `${Date.now()}`;
    setToast({ id, type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const appendLog = useCallback(
    (entry: Omit<SyncLogEntry, 'id' | 'timestamp'>) => {
      const now = new Date();
      const timestamp = now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setLogs((prev) => [
        { ...entry, id: `${Date.now()}_${Math.random()}`, timestamp },
        ...prev.slice(0, 29),
      ]);
    },
    []
  );

  const loadFromUrl = useCallback(
    async (url: string, notify = true) => {
      setIsSyncing(true);
      const res = await fetchOdpDataSource(url);
      setIsSyncing(false);

      if (res.ok) {
        setRecords(res.records);
        try {
          localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(res.records));
        } catch {
          // ignore
        }
        appendLog({
          method: 'GET',
          action: 'Fetch Data ODP',
          target: url,
          outcome: 'success',
          detail: `Berhasil memuat ${res.records.length} data pelanggan dari ${url}`,
        });
        if (notify) {
          showToast('success', `Berhasil memuat ${res.records.length} data pelanggan.`);
        }
      } else {
        appendLog({
          method: 'GET',
          action: 'Fetch Data ODP',
          target: url,
          outcome: 'error',
          detail: res.error || 'Gagal memuat data.',
        });
        if (notify) {
          showToast('error', res.error || 'Gagal memuat data dari URL.');
        }
      }
    },
    [appendLog, showToast]
  );

  // Reset restricted tabs if a user is downgraded to karyawan
  useEffect(() => {
    if (!isAdmin && (activeView === 'sync' || activeView === 'access')) {
      setActiveView('overview');
      setDrawerOpen(false);
    }
  }, [isAdmin, activeView]);

  // Initial load after local auth is ready: fetch live Sheet Script URL,
  // falling back to localStorage / /data.json if needed.
  useEffect(() => {
    if (!isAuthReady || !isAuthenticated) return;
    let mounted = true;

    const init = async () => {
      setIsLoading(true);
      const targetUrl = config.dataSourceUrl || DEFAULT_DATA_SOURCE_URL;
      const res = await fetchOdpDataSource(targetUrl);

      if (!mounted) return;

      if (res.ok && res.records.length > 0) {
        setRecords(res.records);
        try {
          localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(res.records));
        } catch {
          // ignore
        }
        appendLog({
          method: 'GET',
          action: 'Fetch Google Sheet',
          target: targetUrl,
          outcome: 'success',
          detail: `Berhasil memuat ${res.records.length} data dari ${targetUrl}`,
        });
        setIsLoading(false);
        return;
      }

      // Remote failed or returned empty: log diagnostic and fall back gracefully
      if (!res.ok) {
        appendLog({
          method: 'GET',
          action: 'Fetch Google Sheet',
          target: targetUrl,
          outcome: 'warning',
          detail: `${res.error || 'Gagal membaca Sheet Script.'} Menggunakan data cadangan lokal.`,
        });
        showToast(
          'warning',
          `${res.error || 'Gagal mengambil data dari Sheet Script.'} Menampilkan data cadangan lokal.`
        );
      }

      try {
        const cached = localStorage.getItem(STORAGE_DATA_KEY);
        if (cached) {
          const parsed = JSON.parse(cached) as CustomerRecord[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            if (mounted) {
              setRecords(parsed);
              setIsLoading(false);
            }
            return;
          }
        }
      } catch {
        // fallback to /data.json
      }

      const fallbackRes = await fetchOdpDataSource(FALLBACK_LOCAL_DATA_URL);
      if (mounted) {
        if (fallbackRes.ok) {
          setRecords(fallbackRes.records);
        }
        setIsLoading(false);
      }
    };

    void init();
    return () => {
      mounted = false;
    };
  }, [isAuthReady, isAuthenticated]);

  const persistRecords = useCallback((next: CustomerRecord[]) => {
    setRecords(next);
    try {
      localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }, []);

  const { dpList, duplicates, snDuplicates, reuseHistory, global } = useMemo(
    () => computeDpSummaries(records),
    [records]
  );

  const dpCodes = useMemo(() => dpList.map((d) => d.kodeDp), [dpList]);

  const layananOptions = useMemo(() => {
    const set = new Set<string>(PRESET_LAYANAN);
    records.forEach((r) => {
      if (r.Layanan) set.add(r.Layanan);
    });
    return Array.from(set).sort();
  }, [records]);

  const openAddDrawer = (dp = '', port?: number) => {
    if (!isAdmin) {
      showToast('warning', 'Mode Karyawan hanya dapat melihat data. Hubungi Admin untuk perubahan.');
      return;
    }
    setEditingCustomer(null);
    setPrefillDp(dp);
    setPrefillPort(port);
    setDrawerTab('add');
    setDrawerOpen(true);
  };

  const openEditDrawer = (customer: CustomerRecord) => {
    if (!isAdmin) {
      showToast('warning', 'Mode Karyawan hanya dapat melihat data. Hubungi Admin untuk perubahan.');
      return;
    }
    setEditingCustomer(customer);
    setPrefillDp('');
    setPrefillPort(undefined);
    setDrawerTab('add');
    setDrawerOpen(true);
  };

  const handleSubmitCustomer = async ({
    mode,
    targetId,
    record,
  }: {
    mode: 'add' | 'relocate';
    targetId?: string;
    record: Omit<CustomerRecord, '_id'>;
  }) => {
    if (!isAdmin) {
      showToast('error', 'Akses ditolak: hanya Admin yang dapat memperbarui data.');
      return;
    }
    setIsSyncing(true);

    const existingTarget =
      mode === 'relocate' && targetId
        ? records.find((item) => item._id === targetId)
        : undefined;

    // 1. Update local state immediately for snappy UX
    let updatedList: CustomerRecord[];
    if (mode === 'relocate' && targetId) {
      updatedList = records.map((item) =>
        item._id === targetId
          ? { ...record, _id: targetId, _sheetRow: item._sheetRow }
          : item
      );
    } else {
      updatedList = [{ ...record, _id: generateRecordId() }, ...records];
    }
    persistRecords(updatedList);

    // 2. Sync to Google Apps Script via Fetch API if enabled
    if (config.enableRemotePost && config.appsScriptUrl) {
      const isEdit = mode === 'relocate' && Boolean(existingTarget);
      const apiPayload = {
        action: isEdit ? 'updateCustomer' : 'addCustomer',
        sheetRow: existingTarget?._sheetRow,
        oldName: existingTarget?.BP_FULLNAME,
        oldKodeDp: existingTarget?.['Kode DP'],
        oldPortDp: existingTarget?.['Port DP'],
        bp_fullname: record.BP_FULLNAME,
        status: record.STATUS,
        nama_ke_2: record.NAMA_KE_2 || record.BP_FULLNAME,
        ord: record.ORD || '',
        no_sia: record.NO_SIA || '',
        no_sn: record.NO_SN || '',
        kode_dp: record['Kode DP'],
        port_dp: record['Port DP'],
        panjang_kabel: record['Panjang Kabel'],
        layanan: record.Layanan,
        tiang_listrik: record['Tiang Listrik'],
        tiang_provider: record['Tiang Provider'] || '',
      };

      const res = await postAppsScriptSync(
        config.appsScriptUrl,
        apiPayload,
        config.postContentType
      );

      if (res.ok) {
        appendLog({
          method: 'POST',
          action: isEdit ? 'Edit / Relokasi Pelanggan' : 'Tambah Pelanggan',
          target: config.appsScriptUrl,
          outcome: 'success',
          detail: `${record.BP_FULLNAME} -> ${record['Kode DP']} ${record['Port DP']} (${res.message})`,
        });
        showToast('success', `Data ${record.BP_FULLNAME} tersimpan & tersinkron ke Google Sheet.`);
        void loadFromUrl(config.dataSourceUrl || DEFAULT_DATA_SOURCE_URL, false);
      } else {
        appendLog({
          method: 'POST',
          action: isEdit ? 'Edit / Relokasi Pelanggan' : 'Tambah Pelanggan',
          target: config.appsScriptUrl,
          outcome: 'warning',
          detail: `Tersimpan lokal. Sheet belum berubah: ${res.message}`,
        });
        showToast(
          'warning',
          `Data disimpan lokal, namun Sheet belum berubah (${res.message}). Pastikan Kode.gs memiliki fungsi doPost().`
        );
      }
    } else {
      showToast('success', `Data ${record.BP_FULLNAME} berhasil disimpan secara lokal.`);
    }

    setIsSyncing(false);
    setDrawerOpen(false);
  };

  const handleStatusChange = async (
    customerOrName: CustomerRecord | string,
    newStatus: CustomerStatus
  ) => {
    if (!isAdmin) {
      showToast('error', 'Akses ditolak: hanya Admin yang dapat mengubah status pelanggan.');
      return;
    }
    setIsSyncing(true);
    const matched =
      typeof customerOrName === 'string'
        ? records.find(
            (r) => r.BP_FULLNAME.toLowerCase() === customerOrName.trim().toLowerCase()
          )
        : customerOrName;
    const customerName =
      typeof customerOrName === 'string' ? customerOrName.trim() : customerOrName.BP_FULLNAME;

    if (matched) {
      const next = records.map((r) =>
        r._id === matched._id ? { ...r, STATUS: newStatus } : r
      );
      persistRecords(next);
    }

    if (config.enableRemotePost && config.appsScriptUrl) {
      const res = await postAppsScriptSync(
        config.appsScriptUrl,
        {
          action: 'updateStatus',
          sheetRow: matched?._sheetRow,
          name: customerName,
          kode_dp: matched?.['Kode DP'],
          port_dp: matched?.['Port DP'],
          newStatus,
        },
        config.postContentType
      );

      if (res.ok) {
        appendLog({
          method: 'POST',
          action: 'Ubah Status',
          target: config.appsScriptUrl,
          outcome: 'success',
          detail: `${customerName} -> ${newStatus} (${res.message})`,
        });
        showToast('success', `Status ${customerName} diubah ke ${newStatus} di Google Sheet.`);
        void loadFromUrl(config.dataSourceUrl || DEFAULT_DATA_SOURCE_URL, false);
      } else {
        appendLog({
          method: 'POST',
          action: 'Ubah Status',
          target: config.appsScriptUrl,
          outcome: 'warning',
          detail: `Status lokal diperbarui. Sheet belum berubah: ${res.message}`,
        });
        showToast(
          'warning',
          `Status lokal diperbarui ke ${newStatus}, namun Sheet belum berubah (${res.message}).`
        );
      }
    } else {
      showToast('success', `Status ${customerName} berhasil diperbarui ke ${newStatus}.`);
    }

    setIsSyncing(false);
    setDrawerOpen(false);
  };

  const handleDeleteCustomer = async (customer: CustomerRecord) => {
    if (!isAdmin) {
      showToast('error', 'Akses ditolak: hanya Admin yang dapat menghapus data.');
      return;
    }
    const next = records.filter((r) => r._id !== customer._id);
    persistRecords(next);

    if (config.enableRemotePost && config.appsScriptUrl) {
      setIsSyncing(true);
      const res = await postAppsScriptSync(
        config.appsScriptUrl,
        {
          action: 'deleteCustomer',
          sheetRow: customer._sheetRow,
          name: customer.BP_FULLNAME,
          kode_dp: customer['Kode DP'],
          port_dp: customer['Port DP'],
        },
        config.postContentType
      );
      setIsSyncing(false);

      if (res.ok) {
        appendLog({
          method: 'POST',
          action: 'Hapus Baris',
          target: config.appsScriptUrl,
          outcome: 'success',
          detail: `${customer.BP_FULLNAME} (${customer['Kode DP']} ${customer['Port DP']}) dihapus dari Sheet.`,
        });
        showToast('success', `${customer.BP_FULLNAME} berhasil dihapus dari aplikasi & Google Sheet.`);
        void loadFromUrl(config.dataSourceUrl || DEFAULT_DATA_SOURCE_URL, false);
        return;
      }

      appendLog({
        method: 'POST',
        action: 'Hapus Baris',
        target: config.appsScriptUrl,
        outcome: 'warning',
        detail: `Dihapus lokal. Sheet belum berubah: ${res.message}`,
      });
      showToast(
        'warning',
        `${customer.BP_FULLNAME} dihapus lokal, namun Sheet belum berubah (${res.message}).`
      );
      return;
    }

    showToast('success', `${customer.BP_FULLNAME} dihapus dari daftar lokal.`);
  };

  const handleSaveConfig = (next: SyncConfig) => {
    if (!isAdmin) {
      showToast('error', 'Akses ditolak: hanya Admin yang dapat mengubah konfigurasi.');
      return;
    }
    setConfig(next);
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    showToast('success', 'Konfigurasi Fetch API berhasil disimpan.');
  };

  const handleImportRecords = (
    imported: CustomerRecord[],
    mode: 'replace' | 'merge',
    sourceName: string
  ) => {
    if (!isAdmin) {
      showToast('error', 'Akses ditolak: hanya Admin yang dapat mengimpor data.');
      return;
    }
    const next = mode === 'replace' ? imported : [...imported, ...records];
    persistRecords(next);
    appendLog({
      method: 'FILE',
      action: mode === 'replace' ? 'Impor Ganti Data' : 'Impor Gabung Data',
      target: sourceName,
      outcome: 'success',
      detail: `${imported.length} baris dimuat dari file ${sourceName}.`,
    });
    showToast('success', `${imported.length} data berhasil diimpor dari ${sourceName}.`);
  };

  if (!isAuthReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-xs text-slate-500">
        Memeriksa sesi login dan hak akses...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const currentNavLabel =
    visibleNavItems.find((n) => n.id === activeView)?.label || 'Ringkasan & Analisis';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Workspace Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-6">
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            ODP Biznet Studio
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Tutup menu"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label="Navigasi Utama">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const totalDupAlerts = global.duplicatePortCount + global.duplicateSnCount;
            const showDupCount = item.id === 'duplicates' && totalDupAlerts > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-50 text-sky-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? 'text-sky-600'
                        : showDupCount
                        ? 'text-amber-600'
                        : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {showDupCount && (
                  <span className="font-mono text-xs font-semibold text-amber-700 tabular-nums">
                    {totalDupAlerts}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500">
          <div className="flex items-center justify-between">
            <span>Total ODP</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {global.totalOdp}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span>Total Pelanggan</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {global.totalCustomers}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span>Mode Akses</span>
            <span
              className={`font-semibold ${isAdmin ? 'text-sky-700' : 'text-slate-700'}`}
            >
              {isAdmin ? 'Admin (Bisa Edit)' : 'Karyawan (Lihat)'}
            </span>
          </div>

          <div className="mt-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:text-rose-900"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {isAdmin ? 'Keluar Mode Admin' : 'Ganti ke Mode Admin'}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on Left, Primary Actions on Right */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka navigasi"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap">
                Analisis ODP
              </span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-semibold text-slate-900">{currentNavLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!isAdmin && (
              <span className="hidden items-center gap-1.5 text-xs font-medium text-slate-500 sm:inline-flex whitespace-nowrap">
                <Eye className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Mode Karyawan · Lihat Saja
              </span>
            )}

            <button
              type="button"
              disabled={isSyncing}
              onClick={() => void loadFromUrl(config.dataSourceUrl || DEFAULT_DATA_SOURCE_URL)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Sinkron Fetch</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => openAddDrawer()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Pelanggan</span>
              </button>
            )}
          </div>
        </header>

        {/* Non-blocking Toast Banner */}
        {toast && (
          <div className="mx-auto mt-4 w-full max-w-[1320px] px-4 sm:px-6 lg:px-8">
            <div
              role="status"
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
                toast.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : toast.type === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              <div className="flex items-center gap-2">
                {toast.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle
                    className={`h-4 w-4 shrink-0 ${
                      toast.type === 'warning' ? 'text-amber-600' : 'text-rose-600'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Tutup notifikasi"
                className="rounded p-1 hover:bg-black/5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Viewport Content */}
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeView === 'overview' && (
            <AnalyticsView
              dpList={dpList}
              global={global}
              isLoading={isLoading}
              canEdit={isAdmin}
              onSelectDp={(kodeDp) => {
                setTableDpFilter(kodeDp);
                setActiveView('table');
              }}
              onOpenAddForDp={(kodeDp, port) => openAddDrawer(kodeDp, port)}
              onNavigateMatrix={() => setActiveView('matrix')}
              onNavigateDuplicates={() => setActiveView('duplicates')}
            />
          )}

          {activeView === 'matrix' && (
            <PortMatrixView
              dpList={dpList}
              canEdit={isAdmin}
              onAssignEmptyPort={(kodeDp, port) => openAddDrawer(kodeDp, port)}
              onInspectCustomer={(customer) => openEditDrawer(customer)}
            />
          )}

          {activeView === 'table' && (
            <CustomerTableView
              records={records}
              dpCodes={dpCodes}
              layananOptions={layananOptions}
              canEdit={isAdmin}
              initialDpFilter={tableDpFilter}
              onClearInitialDpFilter={() => setTableDpFilter('')}
              onEditCustomer={(customer) => openEditDrawer(customer)}
              onToggleStatus={(customer, nextStatus) =>
                void handleStatusChange(customer, nextStatus)
              }
              onDeleteCustomer={(customer) => void handleDeleteCustomer(customer)}
              onOpenAdd={() => openAddDrawer()}
            />
          )}

          {activeView === 'duplicates' && (
            <DuplicateCheckView
              duplicates={duplicates}
              snDuplicates={snDuplicates}
              reuseHistory={reuseHistory}
              canEdit={isAdmin}
              onEditCustomer={(customer) => openEditDrawer(customer)}
              onToggleStatus={(customer, nextStatus) =>
                void handleStatusChange(customer, nextStatus)
              }
              onDeleteCustomer={(customer) => void handleDeleteCustomer(customer)}
            />
          )}

          {isAdmin && activeView === 'sync' && (
            <SyncCenterView
              config={config}
              logs={logs}
              isSyncing={isSyncing}
              recordCount={records.length}
              onSaveConfig={handleSaveConfig}
              onFetchRemoteSource={(url) => loadFromUrl(url)}
              onImportRecords={handleImportRecords}
              onResetDefault={() => loadFromUrl(FALLBACK_LOCAL_DATA_URL)}
            />
          )}

          {isAdmin && activeView === 'access' && (
            <AccessControlView
              onNotify={(type, message) => showToast(type, message)}
            />
          )}
        </main>
      </div>

      {/* Form Input Slide-Over Drawer (Admin Only) */}
      {isAdmin && (
        <CustomerFormDrawer
          isOpen={drawerOpen}
          initialTab={drawerTab}
          prefillDp={prefillDp}
          prefillPort={prefillPort}
          editingCustomer={editingCustomer}
          records={records}
          dpList={dpList}
          isSubmitting={isSyncing}
          remoteSyncEnabled={config.enableRemotePost}
          onClose={() => setDrawerOpen(false)}
          onSubmitCustomer={handleSubmitCustomer}
          onSubmitStatusChange={handleStatusChange}
        />
      )}
    </div>
  );
}
