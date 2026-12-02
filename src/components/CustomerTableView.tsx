import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  Download,
  Edit3,
  FileJson,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { CustomerRecord, CustomerStatus } from '../types/odp';
import { exportToCsv, exportToJson, parsePortNumber } from '../utils/odpUtils';

interface CustomerTableViewProps {
  records: CustomerRecord[];
  dpCodes: string[];
  layananOptions: string[];
  canEdit?: boolean;
  initialDpFilter?: string;
  onClearInitialDpFilter?: () => void;
  onEditCustomer: (customer: CustomerRecord) => void;
  onToggleStatus: (customer: CustomerRecord, nextStatus: CustomerStatus) => void;
  onDeleteCustomer: (customer: CustomerRecord) => void;
  onOpenAdd: () => void;
}

type SortKey = 'BP_FULLNAME' | 'Kode DP' | 'Port DP' | 'Panjang Kabel';

export const CustomerTableView: React.FC<CustomerTableViewProps> = ({
  records,
  dpCodes,
  layananOptions,
  canEdit = true,
  initialDpFilter = '',
  onClearInitialDpFilter,
  onEditCustomer,
  onToggleStatus,
  onDeleteCustomer,
  onOpenAdd,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | CustomerStatus>('');
  const [layananFilter, setLayananFilter] = useState('');
  const [dpFilter, setDpFilter] = useState(initialDpFilter);
  const [sortKey, setSortKey] = useState<SortKey>('Kode DP');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  React.useEffect(() => {
    setDpFilter(initialDpFilter);
    setPage(1);
  }, [initialDpFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = records.filter((item) => {
      const matchQuery =
        q === '' ||
        item.BP_FULLNAME.toLowerCase().includes(q) ||
        item['Kode DP'].toLowerCase().includes(q) ||
        item['Tiang Listrik'].toLowerCase().includes(q) ||
        (item.ORD ?? '').toLowerCase().includes(q) ||
        (item.NO_SN ?? '').toLowerCase().includes(q);
      const matchStatus = statusFilter === '' || item.STATUS === statusFilter;
      const matchLayanan = layananFilter === '' || item.Layanan === layananFilter;
      const matchDp = dpFilter === '' || item['Kode DP'] === dpFilter;
      return matchQuery && matchStatus && matchLayanan && matchDp;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'Port DP') {
        const pa = parsePortNumber(a['Port DP']);
        const pb = parsePortNumber(b['Port DP']);
        cmp = (Number.isNaN(pa) ? 0 : pa) - (Number.isNaN(pb) ? 0 : pb);
      } else if (sortKey === 'Panjang Kabel') {
        const na = parseFloat(a['Panjang Kabel']) || 0;
        const nb = parseFloat(b['Panjang Kabel']) || 0;
        cmp = na - nb;
      } else {
        cmp = (a[sortKey] || '').localeCompare(b[sortKey] || '');
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [records, search, statusFilter, layananFilter, dpFilter, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setLayananFilter('');
    setDpFilter('');
    onClearInitialDpFilter?.();
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Filter & Export Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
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
              placeholder="Cari BP Fullname, Kode DP, Tiang, ORD, atau SN..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Segmented Status Filter */}
          <div className="flex items-center rounded-lg bg-slate-100 p-1">
            {(['', 'ACTIVE', 'TERMINATED'] as const).map((st) => (
              <button
                key={st || 'ALL'}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === '' ? 'Semua Status' : st === 'ACTIVE' ? 'Active' : 'Terminated'}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter Kode DP"
            value={dpFilter}
            onChange={(e) => {
              setDpFilter(e.target.value);
              if (e.target.value === '') onClearInitialDpFilter?.();
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-sky-600 focus:outline-none"
          >
            <option value="">Semua Kode DP</option>
            {dpCodes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Layanan"
            value={layananFilter}
            onChange={(e) => {
              setLayananFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-sky-600 focus:outline-none max-w-[210px]"
          >
            <option value="">Semua Layanan</option>
            {layananOptions.map((lay) => (
              <option key={lay} value={lay}>
                {lay}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
            <span>
              Menampilkan <strong className="font-semibold text-slate-900">{filtered.length}</strong> dari{' '}
              {records.length} pelanggan
            </span>
            {(search || statusFilter || layananFilter || dpFilter) && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-medium text-sky-700 hover:text-sky-900"
              >
                Reset Filter
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportToCsv(filtered)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={() => exportToJson(filtered)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
              Ekspor JSON
            </button>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {paginated.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">Tidak ada data pelanggan ditemukan.</p>
            <p className="mt-1 text-xs text-slate-500">
              {canEdit
                ? 'Ubah kata kunci pencarian atau tambahkan data pelanggan baru.'
                : 'Ubah kata kunci atau filter pencarian untuk melihat data lainnya.'}
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onOpenAdd}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-sky-700"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Tambah Pelanggan
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('BP_FULLNAME')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      BP FULLNAME
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3">STATUS</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('Kode DP')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Kode DP
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('Port DP')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Port
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Layanan</th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('Panjang Kabel')}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Kabel
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Tiang</th>
                  {canEdit && <th className="px-5 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginated.map((item) => {
                  const isActive = item.STATUS === 'ACTIVE';
                  return (
                    <tr key={item._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-2.5">
                        <div className="font-semibold text-slate-900">{item.BP_FULLNAME}</div>
                        {(item.ORD || item.NO_SN) && (
                          <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                            {item.ORD ? item.ORD : ''}
                            {item.ORD && item.NO_SN ? ' · ' : ''}
                            {item.NO_SN ? item.NO_SN : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${
                            isActive ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {isActive ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {item.STATUS}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-slate-800 whitespace-nowrap">
                        {item['Kode DP'] || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                        {item['Port DP'] ? item['Port DP'] : '-'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 max-w-[200px] truncate" title={item.Layanan}>
                        {item.Layanan || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {item['Panjang Kabel'] ? `${item['Panjang Kabel']} m` : '-'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap">
                        {item['Tiang Listrik'] || '-'}
                      </td>
                      {canEdit && (
                        <td className="px-5 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                onToggleStatus(item, isActive ? 'TERMINATED' : 'ACTIVE')
                              }
                              title={isActive ? 'Ubah ke TERMINATED' : 'Aktifkan kembali'}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditCustomer(item)}
                              title="Edit atau Relokasi"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-sky-50 hover:text-sky-700"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCustomer(item)}
                              title="Hapus dari daftar"
                              className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
        )}

        {/* Pagination */}
        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span>Baris per halaman:</span>
              <select
                aria-label="Baris per halaman"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-mono"
              >
                {[10, 15, 25, 50].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3 tabular-nums">
              <span>
                Halaman {safePage} dari {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
