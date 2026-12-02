import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Edit3,
  History,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  CustomerRecord,
  CustomerStatus,
  PortDuplicateGroup,
  SnDuplicateGroup,
} from '../types/odp';
import { exportToCsv } from '../utils/odpUtils';

interface DuplicateCheckViewProps {
  duplicates: PortDuplicateGroup[];
  snDuplicates: SnDuplicateGroup[];
  reuseHistory: PortDuplicateGroup[];
  canEdit?: boolean;
  onEditCustomer: (customer: CustomerRecord) => void;
  onToggleStatus: (customer: CustomerRecord, nextStatus: CustomerStatus) => void;
  onDeleteCustomer: (customer: CustomerRecord) => void;
}

export const DuplicateCheckView: React.FC<DuplicateCheckViewProps> = ({
  duplicates,
  snDuplicates,
  reuseHistory,
  canEdit = true,
  onEditCustomer,
  onToggleStatus,
  onDeleteCustomer,
}) => {
  const [search, setSearch] = useState('');
  const [viewTab, setViewTab] = useState<'ports' | 'sn' | 'reuse'>(
    duplicates.length === 0 && snDuplicates.length > 0 ? 'sn' : 'ports'
  );
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const filteredPortGroups = useMemo(() => {
    const src = viewTab === 'ports' ? duplicates : reuseHistory;
    const q = search.trim().toLowerCase();
    if (!q) return src;
    return src.filter(
      (grp) =>
        grp.kodeDp.toLowerCase().includes(q) ||
        String(grp.portNumber).includes(q) ||
        grp.records.some(
          (r) =>
            r.BP_FULLNAME.toLowerCase().includes(q) ||
            (r.ORD ?? '').toLowerCase().includes(q) ||
            (r.NO_SN ?? '').toLowerCase().includes(q)
        )
    );
  }, [viewTab, duplicates, reuseHistory, search]);

  const filteredSnGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return snDuplicates;
    return snDuplicates.filter(
      (grp) =>
        grp.sn.toLowerCase().includes(q) ||
        grp.records.some(
          (r) =>
            r.BP_FULLNAME.toLowerCase().includes(q) ||
            r['Kode DP'].toLowerCase().includes(q) ||
            (r.ORD ?? '').toLowerCase().includes(q)
        )
    );
  }, [snDuplicates, search]);

  const activeListLength =
    viewTab === 'sn' ? filteredSnGroups.length : filteredPortGroups.length;
  const totalPages = Math.max(1, Math.ceil(activeListLength / pageSize));
  const safePage = Math.min(page, totalPages);

  const pagedPortGroups = filteredPortGroups.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );
  const pagedSnGroups = filteredSnGroups.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const handleExport = () => {
    if (viewTab === 'sn') {
      exportToCsv(
        filteredSnGroups.flatMap((g) => g.records),
        'crosscheck_double_sn_aktif.csv'
      );
      return;
    }
    const filename =
      viewTab === 'ports'
        ? 'crosscheck_double_port_aktif.csv'
        : 'riwayat_port_bekas_terminasi.csv';
    exportToCsv(
      filteredPortGroups.flatMap((g) => g.records),
      filename
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Konflik Port Double Aktif</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-rose-700 tabular-nums">
            {duplicates.length}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            2+ pelanggan berstatus ACTIVE di Kode DP & Port yang sama
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Konflik No. SN Double Aktif</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-rose-700 tabular-nums">
            {snDuplicates.length}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Serial Number ONT dipakai 2+ pelanggan ACTIVE secara bersamaan
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Port Bekas Terminasi</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-amber-700 tabular-nums">
            {reuseHistory.length}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Catatan port yang memiliki riwayat terminasi sebelumnya (normal)
          </p>
        </div>
      </div>

      {/* Filter & Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari No. SN, Kode DP, Nama Pelanggan, ORD..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center rounded-lg bg-slate-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setViewTab('ports');
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                viewTab === 'ports'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Double Port ({duplicates.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setViewTab('sn');
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                viewTab === 'sn'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Double SN ({snDuplicates.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setViewTab('reuse');
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                viewTab === 'reuse'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bekas Terminasi ({reuseHistory.length})
            </button>
          </div>

          <button
            type="button"
            disabled={activeListLength === 0}
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Ekspor CSV
          </button>
        </div>
      </div>

      {/* Content Area */}
      {activeListLength === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            {viewTab === 'sn'
              ? snDuplicates.length === 0
                ? 'Tidak ada No. SN yang double aktif!'
                : 'Tidak ada No. SN yang cocok dengan pencarian.'
              : viewTab === 'ports'
              ? duplicates.length === 0
                ? 'Tidak ada konflik Port & ODP yang double aktif!'
                : 'Tidak ada grup port yang cocok dengan pencarian.'
              : 'Belum ada catatan riwayat bekas terminasi.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {viewTab === 'sn'
              ? 'Setiap pelanggan berstatus ACTIVE hanya memakai 1 No. SN unik.'
              : 'Port bekas terminasi otomatis dianggap tersedia untuk dipakai kembali.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {viewTab === 'sn'
            ? pagedSnGroups.map((grp) => (
                <section
                  key={grp.sn}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Cpu className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-sm font-semibold text-slate-900">
                          SN: {grp.sn}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-semibold text-rose-700">
                          Dipakai {grp.activeCount} Pelanggan ACTIVE
                        </span>
                      </div>
                    </div>

                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      {grp.records.length} baris ({grp.activeCount} ACTIVE, {grp.terminatedCount} TERM)
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-500">
                          <th className="px-5 py-2.5 font-medium">Baris Sheet</th>
                          <th className="px-4 py-2.5 font-medium">BP FULLNAME</th>
                          <th className="px-4 py-2.5 font-medium">STATUS</th>
                          <th className="px-4 py-2.5 font-medium">Kode DP</th>
                          <th className="px-4 py-2.5 font-medium">Port</th>
                          <th className="px-4 py-2.5 font-medium">ORD</th>
                          {canEdit && (
                            <th className="px-5 py-2.5 text-right font-medium">Tindakan Crosscheck</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {grp.records.map((rec) => {
                          const isActive = rec.STATUS === 'ACTIVE';
                          return (
                            <tr key={rec._id} className="hover:bg-slate-50/70">
                              <td className="px-5 py-2.5 font-mono text-slate-500 tabular-nums">
                                {rec._sheetRow ? `#${rec._sheetRow}` : 'Baru'}
                              </td>
                              <td className="px-4 py-2.5 font-semibold text-slate-900">
                                {rec.BP_FULLNAME}
                              </td>
                              <td className="px-4 py-2.5 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1 font-medium ${
                                    isActive ? 'text-emerald-700' : 'text-rose-700'
                                  }`}
                                >
                                  {isActive ? (
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                  {rec.STATUS}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 font-mono font-semibold text-slate-800">
                                {rec['Kode DP'] || '-'}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-700">
                                {rec['Port DP'] || '-'}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-500">
                                {rec.ORD || '-'}
                              </td>
                              {canEdit && (
                                <td className="px-5 py-2.5 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onToggleStatus(rec, isActive ? 'TERMINATED' : 'ACTIVE')
                                      }
                                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                                    >
                                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                                      Status
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onEditCustomer(rec)}
                                      className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50/70 px-2 py-1 text-[11px] font-medium text-sky-800 hover:bg-sky-100"
                                    >
                                      <Edit3 className="h-3 w-3" aria-hidden="true" />
                                      Edit SN / Port
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteCustomer(rec)}
                                      className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
                                    >
                                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                                      Hapus
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))
            : pagedPortGroups.map((grp) => {
                const isCritical = grp.severity === 'critical';
                const formerNames = grp.records
                  .filter((r) => r.STATUS === 'TERMINATED')
                  .map((r) => r.BP_FULLNAME);
                return (
                  <section
                    key={grp.key}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
                      <div className="flex items-center gap-3">
                        {isCritical ? (
                          <AlertTriangle
                            className="h-4 w-4 shrink-0 text-rose-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <History
                            className="h-4 w-4 shrink-0 text-amber-600"
                            aria-hidden="true"
                          />
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono text-sm font-semibold text-slate-900">
                            {grp.kodeDp}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="font-mono font-semibold text-slate-800">
                            Port 16.{grp.portNumber}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              isCritical ? 'text-rose-700' : 'text-amber-700'
                            }`}
                          >
                            {isCritical
                              ? `Konflik Double Aktif (${grp.activeCount} ACTIVE)`
                              : formerNames.length > 0
                              ? `Bekas terminasi: ${formerNames.join(', ')}`
                              : 'Riwayat Port'}
                          </span>
                        </div>
                      </div>

                      <span className="font-mono text-xs text-slate-600 tabular-nums">
                        {grp.records.length} baris ({grp.activeCount} ACTIVE, {grp.terminatedCount} TERM)
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-slate-500">
                            <th className="px-5 py-2.5 font-medium">Baris Sheet</th>
                            <th className="px-4 py-2.5 font-medium">BP FULLNAME</th>
                            <th className="px-4 py-2.5 font-medium">STATUS</th>
                            <th className="px-4 py-2.5 font-medium">Port Asli</th>
                            <th className="px-4 py-2.5 font-medium">ORD / No. SN</th>
                            <th className="px-4 py-2.5 text-right font-medium">Kabel</th>
                            {canEdit && (
                              <th className="px-5 py-2.5 text-right font-medium">Tindakan Crosscheck</th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {grp.records.map((rec) => {
                            const isActive = rec.STATUS === 'ACTIVE';
                            return (
                              <tr key={rec._id} className="hover:bg-slate-50/70">
                                <td className="px-5 py-2.5 font-mono text-slate-500 tabular-nums">
                                  {rec._sheetRow ? `#${rec._sheetRow}` : 'Baru'}
                                </td>
                                <td className="px-4 py-2.5 font-semibold text-slate-900">
                                  {rec.BP_FULLNAME}
                                </td>
                                <td className="px-4 py-2.5 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center gap-1 font-medium ${
                                      isActive ? 'text-emerald-700' : 'text-rose-700'
                                    }`}
                                  >
                                    {isActive ? (
                                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    ) : (
                                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    )}
                                    {rec.STATUS}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 font-mono text-slate-700">
                                  {rec['Port DP']}
                                </td>
                                <td className="px-4 py-2.5 font-mono text-slate-500">
                                  {[rec.ORD, rec.NO_SN].filter(Boolean).join(' · ') || '-'}
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                                  {rec['Panjang Kabel']} m
                                </td>
                                {canEdit && (
                                  <td className="px-5 py-2.5 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onToggleStatus(rec, isActive ? 'TERMINATED' : 'ACTIVE')
                                        }
                                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                                      >
                                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                                        Status
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onEditCustomer(rec)}
                                        className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50/70 px-2 py-1 text-[11px] font-medium text-sky-800 hover:bg-sky-100"
                                      >
                                        <Edit3 className="h-3 w-3" aria-hidden="true" />
                                        Edit / Pindah
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onDeleteCustomer(rec)}
                                        className="inline-flex items-center gap-1 rounded-md border border-rose-200 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
                                      >
                                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                                        Hapus
                                      </button>
                                    </div>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                );
              })}

          {activeListLength > pageSize && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 text-xs text-slate-600 tabular-nums">
              <span>
                Halaman {safePage} dari {totalPages} ({activeListLength} grup)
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
        </div>
      )}
    </div>
  );
};
