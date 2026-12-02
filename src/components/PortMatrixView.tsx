import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Edit3, Plus, Search } from 'lucide-react';
import { CustomerRecord, DpSummary } from '../types/odp';
import { ALMOST_FULL_THRESHOLD, TOTAL_PORTS_PER_ODP } from '../utils/odpUtils';

interface PortMatrixViewProps {
  dpList: DpSummary[];
  canEdit?: boolean;
  onAssignEmptyPort: (kodeDp: string, port: number) => void;
  onInspectCustomer: (customer: CustomerRecord) => void;
}

type MatrixAvailabilityFilter = 'all' | 'almostFull' | 'available' | 'full';
type MatrixSortMode = 'full-desc' | 'full-asc' | 'code-asc';

export const PortMatrixView: React.FC<PortMatrixViewProps> = ({
  dpList,
  canEdit = true,
  onAssignEmptyPort,
  onInspectCustomer,
}) => {
  const [dpQuery, setDpQuery] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<MatrixAvailabilityFilter>('all');
  const [sortMode, setSortMode] = useState<MatrixSortMode>('full-desc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const filtered = useMemo(() => {
    const q = dpQuery.trim().toLowerCase();
    const list = dpList.filter((dp) => {
      const matchesSearch =
        q === '' ||
        dp.kodeDp.toLowerCase().includes(q) ||
        dp.dominantTiang.toLowerCase().includes(q);
      const matchesAvail =
        availabilityFilter === 'all' ||
        (availabilityFilter === 'almostFull' &&
          dp.usedPorts >= ALMOST_FULL_THRESHOLD &&
          dp.usedPorts < TOTAL_PORTS_PER_ODP) ||
        (availabilityFilter === 'available' && dp.availablePorts > 0) ||
        (availabilityFilter === 'full' && dp.availablePorts === 0);
      return matchesSearch && matchesAvail;
    });

    list.sort((a, b) => {
      if (sortMode === 'full-desc') {
        return (
          b.usedPorts - a.usedPorts ||
          b.active - a.active ||
          a.kodeDp.localeCompare(b.kodeDp)
        );
      }
      if (sortMode === 'full-asc') {
        return (
          a.usedPorts - b.usedPorts ||
          a.active - b.active ||
          a.kodeDp.localeCompare(b.kodeDp)
        );
      }
      return a.kodeDp.localeCompare(b.kodeDp);
    });

    return list;
  }, [dpList, dpQuery, availabilityFilter, sortMode]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedDps = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const portsArray = Array.from({ length: TOTAL_PORTS_PER_ODP }, (_, idx) => idx + 1);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={dpQuery}
            onChange={(e) => {
              setDpQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari Kode DP (mis. BAG 010101) atau Tiang..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="hidden items-center gap-3 text-xs text-slate-600 md:flex">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
              Active (Terpakai)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs border border-dashed border-amber-400 bg-amber-50" aria-hidden="true" />
              Bekas Terminasi (Bisa Dipakai)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs border border-dashed border-slate-300 bg-white" aria-hidden="true" />
              Kosong
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center rounded-lg bg-slate-100 p-1 text-xs">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'almostFull', label: 'Mau Penuh (13–15)' },
                  { id: 'available', label: 'Tersedia' },
                  { id: 'full', label: 'Penuh' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setAvailabilityFilter(opt.id);
                    setPage(1);
                  }}
                  className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                    availabilityFilter === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Urutkan ODP"
              value={sortMode}
              onChange={(e) => {
                setSortMode(e.target.value as MatrixSortMode);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-600 focus:bg-white focus:outline-none"
            >
              <option value="full-desc">Urut: Full ke Rendah</option>
              <option value="full-asc">Urut: Rendah ke Full</option>
              <option value="code-asc">Urut: Kode DP (A–Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* ODP Matrix Grid */}
      {pagedDps.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-sm font-medium text-slate-900">Tidak ada ODP yang cocok dengan filter.</p>
          <p className="mt-1 text-xs text-slate-500">Coba ubah kata kunci Kode DP atau reset filter ketersediaan.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {pagedDps.map((dp) => {
              const isFull = dp.availablePorts === 0;
              const isAlmostFull =
                dp.usedPorts >= ALMOST_FULL_THRESHOLD && dp.usedPorts < TOTAL_PORTS_PER_ODP;
              return (
                <section
                  key={dp.kodeDp}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-mono text-base font-semibold text-slate-900">
                          {dp.kodeDp}
                        </h3>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-xs text-slate-500">
                          Tiang {dp.dominantTiang}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        {dp.usedPorts} Port Active · {dp.reclaimablePorts} Bekas Terminasi · {dp.totalCableLength.toLocaleString('id-ID')} m kabel
                      </p>
                    </div>

                    <div className="text-right font-mono text-xs tabular-nums">
                      {isFull ? (
                        <span className="font-semibold text-rose-700">PENUH (16/16)</span>
                      ) : isAlmostFull ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          MAU PENUH · SISA {dp.availablePorts} PORT
                        </span>
                      ) : (
                        <span className="font-semibold text-emerald-700">
                          {dp.availablePorts} PORT TERSEDIA
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 16-Port Grid */}
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {portsArray.map((portNum) => {
                      const activeOccupant = dp.activePortMap[portNum];
                      const allPortRecords = dp.portRecordsMap[portNum] || [];
                      const activeCount = allPortRecords.filter((r) => r.STATUS === 'ACTIVE').length;
                      const terminatedHistory = dp.terminatedHistoryMap[portNum] || [];

                      // Case 1: Port has ACTIVE customer(s)
                      if (activeOccupant) {
                        const isDoubleActive = activeCount >= 2;
                        const CardTag = canEdit ? 'button' : 'div';
                        return (
                          <CardTag
                            key={portNum}
                            {...(canEdit
                              ? {
                                  type: 'button' as const,
                                  onClick: () => onInspectCustomer(activeOccupant),
                                }
                              : {})}
                            title={
                              isDoubleActive
                                ? `KONFLIK DOUBLE AKTIF (${activeCount} ACTIVE di port ini) · ${activeOccupant.BP_FULLNAME}`
                                : terminatedHistory.length > 0
                                ? `${activeOccupant.BP_FULLNAME} (ACTIVE) · Bekas terminasi: ${terminatedHistory
                                    .map((t) => t.BP_FULLNAME)
                                    .join(', ')}`
                                : canEdit
                                ? `${activeOccupant.BP_FULLNAME} (ACTIVE) - Klik untuk edit / relokasi`
                                : `${activeOccupant.BP_FULLNAME} (ACTIVE)`
                            }
                            className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition-colors ${
                              canEdit ? 'focus-visible:outline-2 focus-visible:outline-sky-600' : ''
                            } ${
                              isDoubleActive
                                ? 'border-rose-300 bg-rose-50/70' +
                                  (canEdit ? ' hover:border-rose-500 hover:bg-rose-50' : '')
                                : 'border-emerald-200 bg-emerald-50/40' +
                                  (canEdit ? ' hover:border-emerald-400 hover:bg-emerald-50' : '')
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[11px] font-semibold text-slate-800 tabular-nums">
                                {activeOccupant['Port DP'] || `16.${portNum}`}
                                {isDoubleActive ? ` (${activeCount}x)` : ''}
                              </span>
                              <CheckCircle2
                                className={`h-3.5 w-3.5 ${
                                  isDoubleActive ? 'text-rose-600' : 'text-emerald-600'
                                }`}
                                aria-hidden="true"
                              />
                            </div>
                            <p className="mt-1.5 truncate text-[11px] font-semibold text-slate-900">
                              {activeOccupant.BP_FULLNAME}
                            </p>
                            <p
                              className="mt-0.5 truncate text-[10px] text-slate-500 tabular-nums"
                              title={
                                terminatedHistory.length > 0
                                  ? `Bekas: ${terminatedHistory[0].BP_FULLNAME}`
                                  : undefined
                              }
                            >
                              {isDoubleActive
                                ? 'DOUBLE AKTIF'
                                : terminatedHistory.length > 0
                                ? `Bekas: ${terminatedHistory[0].BP_FULLNAME}`
                                : `${activeOccupant['Panjang Kabel']}m`}
                            </p>
                          </CardTag>
                        );
                      }

                      // Case 2: Port is FREE / REUSABLE with TERMINATED history
                      if (terminatedHistory.length > 0) {
                        const latestTerm = terminatedHistory[terminatedHistory.length - 1];
                        return (
                          <div
                            key={portNum}
                            className={`group relative flex flex-col justify-between rounded-lg border border-dashed border-amber-300 bg-amber-50/40 p-2.5 text-left transition-colors ${
                              canEdit ? 'hover:border-sky-500 hover:bg-sky-50/60' : ''
                            }`}
                          >
                            {canEdit ? (
                              <button
                                type="button"
                                onClick={() => onAssignEmptyPort(dp.kodeDp, portNum)}
                                className="w-full text-left focus-visible:outline-2 focus-visible:outline-sky-600"
                                title={`Port 16.${portNum} kosong (bekas terminasi: ${terminatedHistory
                                  .map((t) => t.BP_FULLNAME)
                                  .join(', ')}). Klik untuk pasang pelanggan baru.`}
                              >
                                <div className="flex items-center justify-between pr-5">
                                  <span className="font-mono text-[11px] font-semibold text-amber-800 tabular-nums group-hover:text-sky-700">
                                    16.{portNum}
                                  </span>
                                  <Plus
                                    className="h-3.5 w-3.5 text-amber-600 group-hover:text-sky-600"
                                    aria-hidden="true"
                                  />
                                </div>
                                <p className="mt-1.5 text-[11px] font-semibold text-slate-700 group-hover:text-sky-800">
                                  Kosong · Pakai Ulang
                                </p>
                                <p
                                  className="mt-0.5 truncate text-[10px] text-amber-800/80"
                                  title={`Bekas terminasi: ${latestTerm.BP_FULLNAME}`}
                                >
                                  Bekas: {latestTerm.BP_FULLNAME}
                                </p>
                              </button>
                            ) : (
                              <div className="w-full text-left">
                                <div className="flex items-center justify-between">
                                  <span className="font-mono text-[11px] font-semibold text-amber-800 tabular-nums">
                                    16.{portNum}
                                  </span>
                                </div>
                                <p className="mt-1.5 text-[11px] font-semibold text-slate-700">
                                  Kosong · Bisa Pakai Ulang
                                </p>
                                <p
                                  className="mt-0.5 truncate text-[10px] text-amber-800/80"
                                  title={`Bekas terminasi: ${latestTerm.BP_FULLNAME}`}
                                >
                                  Bekas: {latestTerm.BP_FULLNAME}
                                </p>
                              </div>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => onInspectCustomer(latestTerm)}
                                title={`Edit catatan bekas terminasi (${latestTerm.BP_FULLNAME})`}
                                className="absolute right-1.5 top-1.5 rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                              >
                                <Edit3 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        );
                      }

                      // Case 3: Purely empty port
                      return canEdit ? (
                        <button
                          key={portNum}
                          type="button"
                          onClick={() => onAssignEmptyPort(dp.kodeDp, portNum)}
                          className="group flex flex-col justify-between rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-2.5 text-left transition-colors hover:border-sky-500 hover:bg-sky-50/60 focus-visible:outline-2 focus-visible:outline-sky-600"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums group-hover:text-sky-700">
                              16.{portNum}
                            </span>
                            <Plus
                              className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-600"
                              aria-hidden="true"
                            />
                          </div>
                          <p className="mt-2 text-[11px] font-medium text-slate-400 group-hover:text-sky-700">
                            Pasang Baru
                          </p>
                        </button>
                      ) : (
                        <div
                          key={portNum}
                          className="flex flex-col justify-between rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-2.5 text-left"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                              16.{portNum}
                            </span>
                          </div>
                          <p className="mt-2 text-[11px] font-medium text-slate-400">
                            Kosong
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {filtered.length > pageSize && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600 tabular-nums">
              <span>
                Menampilkan {pagedDps.length} dari {filtered.length} ODP · Halaman {safePage} dari{' '}
                {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-md border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-md border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
