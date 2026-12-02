import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpRight, Cable, CheckCircle2, Layers, Network, Search, Server, XCircle } from 'lucide-react';
import { DpSummary, GlobalStats } from '../types/odp';
import { ALMOST_FULL_THRESHOLD, TOTAL_PORTS_PER_ODP } from '../utils/odpUtils';

interface AnalyticsViewProps {
  dpList: DpSummary[];
  global: GlobalStats;
  isLoading: boolean;
  canEdit?: boolean;
  onSelectDp: (kodeDp: string) => void;
  onOpenAddForDp: (kodeDp: string, port?: number) => void;
  onNavigateMatrix: () => void;
  onNavigateDuplicates: () => void;
}

type ChartMode = 'top' | 'full' | 'almostFull' | 'available';
type InfraStatusFilter = 'all' | 'full' | 'almostFull' | 'available';
type InfraSortMode = 'full-desc' | 'full-asc' | 'code-asc';

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  dpList,
  global,
  isLoading,
  canEdit = true,
  onSelectDp,
  onOpenAddForDp,
  onNavigateMatrix,
  onNavigateDuplicates,
}) => {
  const [hoveredDp, setHoveredDp] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<ChartMode>('top');
  const [infraSearch, setInfraSearch] = useState('');
  const [infraStatusFilter, setInfraStatusFilter] = useState<InfraStatusFilter>('all');
  const [infraSort, setInfraSort] = useState<InfraSortMode>('full-desc');
  const [infraPage, setInfraPage] = useState(1);
  const infraPageSize = 10;

  const chartDps = useMemo(() => {
    let base = [...dpList];
    if (chartMode === 'full') {
      base = base.filter((d) => d.usedPorts >= TOTAL_PORTS_PER_ODP);
    } else if (chartMode === 'almostFull') {
      base = base.filter(
        (d) => d.usedPorts >= ALMOST_FULL_THRESHOLD && d.usedPorts < TOTAL_PORTS_PER_ODP
      );
    } else if (chartMode === 'available') {
      base = base.filter((d) => d.usedPorts < TOTAL_PORTS_PER_ODP);
    }
    base.sort(
      (a, b) =>
        b.usedPorts - a.usedPorts ||
        b.active - a.active ||
        a.kodeDp.localeCompare(b.kodeDp)
    );
    return base.slice(0, 12);
  }, [dpList, chartMode]);

  const filteredInfra = useMemo(() => {
    const q = infraSearch.trim().toLowerCase();
    const list = dpList.filter((d) => {
      const matchesSearch =
        !q ||
        d.kodeDp.toLowerCase().includes(q) ||
        d.dominantTiang.toLowerCase().includes(q);
      const matchesStatus =
        infraStatusFilter === 'all' ||
        (infraStatusFilter === 'full' && d.usedPorts >= TOTAL_PORTS_PER_ODP) ||
        (infraStatusFilter === 'almostFull' &&
          d.usedPorts >= ALMOST_FULL_THRESHOLD &&
          d.usedPorts < TOTAL_PORTS_PER_ODP) ||
        (infraStatusFilter === 'available' && d.usedPorts < ALMOST_FULL_THRESHOLD);
      return matchesSearch && matchesStatus;
    });

    list.sort((a, b) => {
      if (infraSort === 'full-desc') {
        return (
          b.usedPorts - a.usedPorts ||
          b.active - a.active ||
          a.kodeDp.localeCompare(b.kodeDp)
        );
      }
      if (infraSort === 'full-asc') {
        return (
          a.usedPorts - b.usedPorts ||
          a.active - b.active ||
          a.kodeDp.localeCompare(b.kodeDp)
        );
      }
      return a.kodeDp.localeCompare(b.kodeDp);
    });

    return list;
  }, [dpList, infraSearch, infraStatusFilter, infraSort]);

  const infraTotalPages = Math.max(1, Math.ceil(filteredInfra.length / infraPageSize));
  const safeInfraPage = Math.min(infraPage, infraTotalPages);
  const pagedInfra = filteredInfra.slice(
    (safeInfraPage - 1) * infraPageSize,
    safeInfraPage * infraPageSize
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl border border-slate-200 bg-white p-5 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="h-80 rounded-xl border border-slate-200 bg-white lg:col-span-2 animate-pulse" />
          <div className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
        </div>
      </div>
    );
  }

  const totalUsedPorts = dpList.reduce((acc, d) => acc + d.usedPorts, 0);
  const utilizationPct =
    global.totalPortsCapacity > 0
      ? Math.round((totalUsedPorts / global.totalPortsCapacity) * 100)
      : 0;

  const activePct =
    global.totalCustomers > 0
      ? Math.round((global.activeCustomers / global.totalCustomers) * 100)
      : 0;

  const terminatedPct = global.totalCustomers > 0 ? 100 - activePct : 0;

  const layananEntries = Object.entries(global.layananCounts).sort((a, b) => b[1] - a[1]);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const activeStroke = (activePct / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* Duplicate ODP/Port & SN Alert Banner */}
      {(global.duplicatePortCount > 0 || global.duplicateSnCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50/70 px-5 py-3.5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <div className="text-xs">
              <p className="font-semibold text-slate-900">
                Terdeteksi{' '}
                {[
                  global.duplicatePortCount > 0
                    ? `${global.duplicatePortCount} titik Port & ODP double aktif`
                    : '',
                  global.duplicateSnCount > 0
                    ? `${global.duplicateSnCount} No. SN double aktif`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' dan ')}
              </p>
              <p className="mt-0.5 text-slate-600">
                Setiap pelanggan aktif hanya boleh memakai 1 port ODP dan 1 Serial Number unik (port bekas terminasi otomatis dianggap tersedia).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateDuplicates}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
          >
            Crosscheck Data Double
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total ODP Terdaftar</span>
            <Server className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <p className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {global.totalOdp}
            </p>
            <span className="text-xs text-slate-500 tabular-nums">
              {global.totalPortsCapacity.toLocaleString('id-ID')} total port
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-sky-600 transition-all duration-200"
              style={{ width: `${Math.min(100, utilizationPct)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            Okupansi port fisik {utilizationPct}% ({totalUsedPorts.toLocaleString('id-ID')} terisi)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Kapasitas ODP</span>
            <Layers className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline gap-3">
            <div>
              <p className="font-mono text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums">
                {global.availableOdp - global.almostFullOdp}
              </p>
              <p className="text-[11px] text-slate-500">Aman (&lt;13)</p>
            </div>
            <span className="h-7 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <p className="font-mono text-2xl font-semibold tracking-tight text-amber-700 tabular-nums">
                {global.almostFullOdp}
              </p>
              <p className="text-[11px] text-amber-700 font-medium">Mau Penuh (13–15)</p>
            </div>
            <span className="h-7 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <p className="font-mono text-2xl font-semibold tracking-tight text-rose-700 tabular-nums">
                {global.fullOdp}
              </p>
              <p className="text-[11px] text-slate-500">Penuh (16)</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500 tabular-nums">
            Sisa {Math.max(0, global.totalPortsCapacity - totalUsedPorts).toLocaleString('id-ID')} port siap pakai ({global.reclaimablePortTotal.toLocaleString('id-ID')} bekas terminasi)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Status Pelanggan</span>
            <Network className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline gap-4">
            <div>
              <p className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {global.activeCustomers.toLocaleString('id-ID')}
              </p>
              <p className="flex items-center gap-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Active
              </p>
            </div>
            <span className="h-8 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <p className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {global.terminatedCustomers.toLocaleString('id-ID')}
              </p>
              <p className="flex items-center gap-1 text-xs font-medium text-rose-700">
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Terminated
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500 tabular-nums">
            Total {global.totalCustomers.toLocaleString('id-ID')} record pelanggan
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Panjang Kabel</span>
            <Cable className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <p className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {global.totalCableMeters.toLocaleString('id-ID')}
              <span className="ml-1 text-base font-normal text-slate-500">m</span>
            </p>
          </div>
          <p className="mt-3 text-xs text-slate-500 tabular-nums">
            Rata-rata{' '}
            {global.totalCustomers > 0
              ? Math.round(global.totalCableMeters / global.totalCustomers)
              : 0}{' '}
            m per sambungan pelanggan
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Stacked Port Utilization Bar Chart (Top 12 by Filter) */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Utilisasi Port per Kode DP (Top 12)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Kapasitas {TOTAL_PORTS_PER_ODP} port per ODP · Klik DP untuk memfilter tabel pelanggan
              </p>
            </div>
            <div className="flex flex-wrap items-center rounded-lg bg-slate-100 p-1 text-xs">
              {(
                [
                  { id: 'top', label: 'Full ke Rendah' },
                  { id: 'almostFull', label: `Mau Penuh (${global.almostFullOdp})` },
                  { id: 'full', label: 'Penuh' },
                  { id: 'available', label: 'Tersedia' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartMode(tab.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                    chartMode === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {chartDps.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-sm text-slate-500">
              Tidak ada ODP untuk kategori filter ini.
            </div>
          ) : (
            <div className="mt-4 max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
              {chartDps.map((dp) => {
                const activeW = (dp.usedPorts / TOTAL_PORTS_PER_ODP) * 100;
                const reclaimW = (dp.reclaimablePorts / TOTAL_PORTS_PER_ODP) * 100;
                const isHovered = hoveredDp === dp.kodeDp;
                const isFull = dp.usedPorts >= TOTAL_PORTS_PER_ODP;
                const isAlmostFull =
                  dp.usedPorts >= ALMOST_FULL_THRESHOLD && dp.usedPorts < TOTAL_PORTS_PER_ODP;

                return (
                  <button
                    key={dp.kodeDp}
                    type="button"
                    onMouseEnter={() => setHoveredDp(dp.kodeDp)}
                    onMouseLeave={() => setHoveredDp(null)}
                    onClick={() => onSelectDp(dp.kodeDp)}
                    className={`group block w-full rounded-lg p-2 text-left transition-colors ${
                      isHovered ? 'bg-slate-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900">
                          {dp.kodeDp}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">·</span>
                        <span className="text-slate-500">
                          {dp.usedPorts} aktif · {dp.reclaimablePorts} bekas term
                        </span>
                        {isAlmostFull && (
                          <>
                            <span className="text-slate-400" aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              Mau Penuh (Sisa {dp.availablePorts})
                            </span>
                          </>
                        )}
                      </div>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          isFull
                            ? 'text-rose-700'
                            : isAlmostFull
                            ? 'text-amber-700'
                            : 'text-sky-700'
                        }`}
                      >
                        {dp.usedPorts}/{TOTAL_PORTS_PER_ODP}
                      </span>
                    </div>
                    <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded bg-slate-100">
                      <div
                        className={`h-full transition-all duration-200 ${
                          isFull
                            ? 'bg-rose-600'
                            : isAlmostFull
                            ? 'bg-amber-500'
                            : 'bg-sky-600'
                        }`}
                        style={{ width: `${activeW}%` }}
                      />
                      <div
                        className="h-full bg-amber-200 transition-all duration-200"
                        style={{ width: `${reclaimW}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Status Donut & Layanan Breakdown */}
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Rasio Status & Layanan
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Komposisi pelanggan aktif vs terminated
            </p>
          </div>

          <div className="mt-5 flex items-center gap-6">
            <div className="relative h-32 w-32 shrink-0">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="14"
                />
                {global.totalCustomers > 0 && (
                  <>
                    <circle
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="14"
                      strokeDasharray={circumference}
                      strokeDashoffset={0}
                    />
                    <circle
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="14"
                      strokeDasharray={`${activeStroke} ${circumference}`}
                      strokeLinecap="butt"
                    />
                  </>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-xl font-semibold text-slate-900 tabular-nums">
                  {activePct}%
                </span>
                <span className="text-[11px] text-slate-500">Active</span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex items-center gap-2 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-xs bg-sky-600" aria-hidden="true" />
                  <span>Active</span>
                </div>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {global.activeCustomers.toLocaleString('id-ID')} ({activePct}%)
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
                  <span>Terminated</span>
                </div>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {global.terminatedCustomers.toLocaleString('id-ID')} ({terminatedPct}%)
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h3 className="text-xs font-semibold text-slate-700">Distribusi Paket Layanan</h3>
            <div className="mt-3 max-h-44 space-y-2.5 overflow-y-auto pr-1">
              {layananEntries.slice(0, 6).map(([name, count]) => {
                const pct =
                  global.totalCustomers > 0
                    ? Math.round((count / global.totalCustomers) * 100)
                    : 0;
                return (
                  <div key={name}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate pr-2 text-slate-700" title={name}>
                        {name}
                      </span>
                      <span className="shrink-0 font-mono font-medium text-slate-900 tabular-nums">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full bg-slate-700" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Ringkasan Infrastruktur per ODP (Paginated & Searchable for 240+ DPs) */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Ringkasan Infrastruktur & Kabel per ODP
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Menampilkan {filteredInfra.length} DP · Panjang kabel total, rata-rata dropwire, dan sisa port
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={infraSearch}
                onChange={(e) => {
                  setInfraSearch(e.target.value);
                  setInfraPage(1);
                }}
                placeholder="Cari Kode DP..."
                className="w-40 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter kapasitas ODP"
              value={infraStatusFilter}
              onChange={(e) => {
                setInfraStatusFilter(e.target.value as InfraStatusFilter);
                setInfraPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-600 focus:bg-white focus:outline-none"
            >
              <option value="all">Semua Kapasitas</option>
              <option value="almostFull">Mau Penuh (13–15 terisi)</option>
              <option value="full">Penuh (16/16)</option>
              <option value="available">Aman (&lt;13 terisi)</option>
            </select>

            <select
              aria-label="Urutkan kapasitas ODP"
              value={infraSort}
              onChange={(e) => {
                setInfraSort(e.target.value as InfraSortMode);
                setInfraPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-600 focus:bg-white focus:outline-none"
            >
              <option value="full-desc">Urut: Full ke Rendah</option>
              <option value="full-asc">Urut: Rendah ke Full</option>
              <option value="code-asc">Urut: Kode DP (A–Z)</option>
            </select>

            <button
              type="button"
              onClick={onNavigateMatrix}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Buka Peta 16-Port
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-6 py-3">Kode DP</th>
                <th className="px-4 py-3 text-right">Port Terisi</th>
                <th className="px-4 py-3">Status &amp; Sisa Port</th>
                <th className="px-4 py-3 text-right">Total Kabel</th>
                <th className="px-4 py-3 text-right">Rata-rata</th>
                <th className="px-4 py-3">Tiang Dominan</th>
                <th className="px-6 py-3 text-right">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedInfra.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-xs text-slate-500">
                    Tidak ada ODP yang sesuai dengan filter kapasitas saat ini.
                  </td>
                </tr>
              ) : (
                pagedInfra.map((dp) => {
                  const isFull = dp.usedPorts >= TOTAL_PORTS_PER_ODP;
                  const isAlmostFull =
                    dp.usedPorts >= ALMOST_FULL_THRESHOLD && dp.usedPorts < TOTAL_PORTS_PER_ODP;
                  return (
                    <tr key={dp.kodeDp} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-3 font-mono text-xs font-semibold text-slate-900">
                        {dp.kodeDp}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {dp.usedPorts} / {TOTAL_PORTS_PER_ODP}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">
                        {isFull ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
                            <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Penuh (0 sisa)
                          </span>
                        ) : isAlmostFull ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Mau Penuh · sisa {dp.availablePorts}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Tersedia · sisa {dp.availablePorts}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {dp.totalCableLength.toLocaleString('id-ID')} m
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {dp.avgCableLength} m
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {dp.dominantTiang}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectDp(dp.kodeDp)}
                            className="text-xs font-medium text-sky-700 hover:text-sky-900 whitespace-nowrap"
                          >
                            Filter Tabel
                          </button>
                          {canEdit && !isFull && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">|</span>
                              <button
                                type="button"
                                onClick={() => onOpenAddForDp(dp.kodeDp)}
                                className="text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
                              >
                                + Pasang Port
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredInfra.length > infraPageSize && (
          <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-xs text-slate-600 tabular-nums">
            <span>
              Halaman {safeInfraPage} dari {infraTotalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeInfraPage <= 1}
                onClick={() => setInfraPage((p) => Math.max(1, p - 1))}
                className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={safeInfraPage >= infraTotalPages}
                onClick={() => setInfraPage((p) => Math.min(infraTotalPages, p + 1))}
                className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
