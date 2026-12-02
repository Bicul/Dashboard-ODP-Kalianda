import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  CheckCircle2,
  Loader2,
  Plus,
  Search,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { CustomerRecord, CustomerStatus, DpSummary, DrawerTab } from '../types/odp';
import { parsePortNumber, PRESET_LAYANAN, TOTAL_PORTS_PER_ODP } from '../utils/odpUtils';

interface CustomerFormDrawerProps {
  isOpen: boolean;
  initialTab: DrawerTab;
  prefillDp?: string;
  prefillPort?: number;
  editingCustomer?: CustomerRecord | null;
  records: CustomerRecord[];
  dpList: DpSummary[];
  isSubmitting: boolean;
  remoteSyncEnabled: boolean;
  onClose: () => void;
  onSubmitCustomer: (payload: {
    mode: 'add' | 'relocate';
    targetId?: string;
    record: Omit<CustomerRecord, '_id'>;
  }) => Promise<void>;
  onSubmitStatusChange: (customerName: string, newStatus: CustomerStatus) => Promise<void>;
}

export const CustomerFormDrawer: React.FC<CustomerFormDrawerProps> = ({
  isOpen,
  initialTab,
  prefillDp = '',
  prefillPort,
  editingCustomer = null,
  records,
  dpList,
  isSubmitting,
  remoteSyncEnabled,
  onClose,
  onSubmitCustomer,
  onSubmitStatusChange,
}) => {
  const [activeTab, setActiveTab] = useState<DrawerTab>(initialTab);
  const [formMode, setFormMode] = useState<'add' | 'relocate'>('add');

  // Add / Relocate fields
  const [selectedRelocateId, setSelectedRelocateId] = useState('');
  const [bpFullname, setBpFullname] = useState('');
  const [kodeDp, setKodeDp] = useState('');
  const [portDp, setPortDp] = useState('');
  const [panjangKabel, setPanjangKabel] = useState('');
  const [layanan, setLayanan] = useState(PRESET_LAYANAN[0]);
  const [tiangListrik, setTiangListrik] = useState('');
  const [tiangProvider, setTiangProvider] = useState('');
  const [status, setStatus] = useState<CustomerStatus>('ACTIVE');
  const [ord, setOrd] = useState('');
  const [noSia, setNoSia] = useState('');
  const [noSn, setNoSn] = useState('');
  const [formError, setFormError] = useState('');

  // Status update tab state
  const [statusSearch, setStatusSearch] = useState('');
  const [selectedStatusName, setSelectedStatusName] = useState('');
  const [nextStatus, setNextStatus] = useState<CustomerStatus>('TERMINATED');
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setFormError('');
    setStatusError('');

    if (editingCustomer) {
      setFormMode('relocate');
      setSelectedRelocateId(editingCustomer._id);
      setBpFullname(editingCustomer.BP_FULLNAME);
      setKodeDp(editingCustomer['Kode DP']);
      const parsedPort = parsePortNumber(editingCustomer['Port DP']);
      setPortDp(!Number.isNaN(parsedPort) ? String(parsedPort) : editingCustomer['Port DP']);
      setPanjangKabel(editingCustomer['Panjang Kabel']);
      setLayanan(editingCustomer.Layanan || PRESET_LAYANAN[0]);
      setTiangListrik(editingCustomer['Tiang Listrik'] === '-' ? '' : editingCustomer['Tiang Listrik']);
      setTiangProvider(editingCustomer['Tiang Provider'] ?? '');
      setStatus(editingCustomer.STATUS);
      setOrd(editingCustomer.ORD ?? '');
      setNoSia(editingCustomer.NO_SIA ?? '');
      setNoSn(editingCustomer.NO_SN ?? '');
      setSelectedStatusName(editingCustomer.BP_FULLNAME);
      setStatusSearch(editingCustomer.BP_FULLNAME);
      setNextStatus(editingCustomer.STATUS === 'ACTIVE' ? 'TERMINATED' : 'ACTIVE');
    } else {
      setFormMode('add');
      setSelectedRelocateId('');
      setBpFullname('');
      setKodeDp(prefillDp || '');
      setPortDp(prefillPort ? String(prefillPort) : '');
      setPanjangKabel('');
      setLayanan(PRESET_LAYANAN[0]);
      setTiangListrik('');
      setTiangProvider('');
      setStatus('ACTIVE');
      setOrd('');
      setNoSia('');
      setNoSn('');
      setSelectedStatusName('');
      setStatusSearch('');
      setNextStatus('TERMINATED');
    }
  }, [isOpen, initialTab, prefillDp, prefillPort, editingCustomer]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const currentDpSummary = useMemo(() => {
    const clean = kodeDp.trim().toUpperCase();
    return dpList.find((d) => d.kodeDp.toUpperCase() === clean);
  }, [kodeDp, dpList]);

  // Live SN uniqueness check (1 ACTIVE customer = 1 unique SN)
  const snConflict = useMemo(() => {
    const cleanSn = noSn.trim().toUpperCase();
    if (!cleanSn || cleanSn === '-' || cleanSn === '0') return { active: null, terminated: [] as CustomerRecord[] };
    const matches = records.filter(
      (r) =>
        r._id !== selectedRelocateId &&
        (r.NO_SN ?? '').trim().toUpperCase() === cleanSn
    );
    return {
      active: matches.find((m) => m.STATUS === 'ACTIVE') ?? null,
      terminated: matches.filter((m) => m.STATUS === 'TERMINATED'),
    };
  }, [noSn, records, selectedRelocateId]);

  const statusSuggestions = useMemo(() => {
    const q = statusSearch.trim().toLowerCase();
    if (!q) return records.slice(0, 6);
    return records
      .filter(
        (r) =>
          r.BP_FULLNAME.toLowerCase().includes(q) ||
          r['Kode DP'].toLowerCase().includes(q) ||
          (r.NO_SN ?? '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [statusSearch, records]);

  const matchedCustomerForStatus = useMemo(() => {
    const target = (selectedStatusName || statusSearch).trim().toLowerCase();
    return records.find((r) => r.BP_FULLNAME.toLowerCase() === target);
  }, [selectedStatusName, statusSearch, records]);

  if (!isOpen) return null;

  const handleSelectRelocateCustomer = (id: string) => {
    setSelectedRelocateId(id);
    const found = records.find((r) => r._id === id);
    if (!found) return;
    setBpFullname(found.BP_FULLNAME);
    setKodeDp(found['Kode DP']);
    const parsedPort = parsePortNumber(found['Port DP']);
    setPortDp(!Number.isNaN(parsedPort) ? String(parsedPort) : found['Port DP']);
    setPanjangKabel(found['Panjang Kabel']);
    setLayanan(found.Layanan);
    setTiangListrik(found['Tiang Listrik'] === '-' ? '' : found['Tiang Listrik']);
    setTiangProvider(found['Tiang Provider'] ?? '');
    setStatus(found.STATUS);
    setOrd(found.ORD ?? '');
    setNoSia(found.NO_SIA ?? '');
    setNoSn(found.NO_SN ?? '');
  };

  const handleAddOrRelocateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = bpFullname.trim().toUpperCase();
    const cleanDp = kodeDp.trim().toUpperCase();
    const cleanPort = portDp.trim();
    const portNumber = parsePortNumber(cleanPort);

    if (!cleanName || !cleanDp || !cleanPort) {
      setFormError('BP Fullname, Kode DP, dan Port DP wajib diisi.');
      return;
    }

    if (Number.isNaN(portNumber) || portNumber < 1 || portNumber > TOTAL_PORTS_PER_ODP) {
      setFormError(`Port DP harus berupa angka antara 1 sampai ${TOTAL_PORTS_PER_ODP}.`);
      return;
    }

    if (status === 'ACTIVE') {
      const existingActiveOnPort = currentDpSummary?.activePortMap[portNumber];
      if (existingActiveOnPort && existingActiveOnPort._id !== selectedRelocateId) {
        setFormError(
          `Port 16.${portNumber} pada ${cleanDp} masih aktif dipakai oleh ${existingActiveOnPort.BP_FULLNAME}. Pilih port kosong / bekas terminasi, atau ubah status pelanggan lama terlebih dahulu.`
        );
        return;
      }

      if (snConflict.active) {
        setFormError(
          `No. SN ${noSn.trim().toUpperCase()} sedang dipakai pelanggan ACTIVE lain (${snConflict.active.BP_FULLNAME} di ${snConflict.active['Kode DP']} ${snConflict.active['Port DP']}). 1 pelanggan aktif hanya boleh memakai 1 SN unik.`
        );
        return;
      }
    }

    await onSubmitCustomer({
      mode: formMode,
      targetId: formMode === 'relocate' ? selectedRelocateId : undefined,
      record: {
        BP_FULLNAME: cleanName,
        STATUS: status,
        NAMA_KE_2: cleanName,
        ORD: ord.trim().toUpperCase(),
        NO_SIA: noSia.trim().toUpperCase(),
        NO_SN: noSn.trim().toUpperCase(),
        'Kode DP': cleanDp,
        'Port DP': `16.${portNumber}`,
        'Panjang Kabel': panjangKabel.replace(/[^\d]/g, '') || '0',
        Layanan: layanan.trim() || PRESET_LAYANAN[0],
        'Tiang Listrik': tiangListrik.trim().toUpperCase() || '-',
        'Tiang Provider': tiangProvider.trim().toUpperCase(),
      },
    });
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError('');
    const targetName = (selectedStatusName || statusSearch).trim();
    if (!targetName) {
      setStatusError('Masukkan atau pilih BP Fullname pelanggan terlebih dahulu.');
      return;
    }
    await onSubmitStatusChange(targetName, nextStatus);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Form Pelanggan ODP">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
      />

      {/* Slide-over Panel */}
      <div className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {formMode === 'relocate' && activeTab === 'add'
                ? 'Edit / Relokasi Pelanggan'
                : 'Form Data Pelanggan ODP'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {remoteSyncEnabled
                ? 'Perubahan otomatis disimpan & disinkronkan langsung ke Google Sheet'
                : 'Mode penyimpanan lokal aktif (aktifkan POST di tab Sinkronisasi untuk update GSheet)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-3">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('add')}
              className={`flex items-center justify-center gap-2 rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'add'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Tambah / Edit Data
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('status')}
              className={`flex items-center justify-center gap-2 rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'status'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Ubah Status Cepat
            </button>
          </div>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {activeTab === 'add' ? (
            <form id="customer-form" onSubmit={handleAddOrRelocateSubmit} className="space-y-5">
              {/* Mode Toggle: Baru vs Edit/Relokasi */}
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div>
                  <p className="text-xs font-semibold text-slate-800">Mode Formulir</p>
                  <p className="text-[11px] text-slate-500">
                    {formMode === 'add'
                      ? 'Tambahkan baris pelanggan baru ke Google Sheet'
                      : 'Perbarui atau pindahkan data pelanggan yang sudah ada'}
                  </p>
                </div>
                <div className="flex rounded-md bg-slate-200/70 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setFormMode('add');
                      setSelectedRelocateId('');
                    }}
                    className={`rounded px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      formMode === 'add'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Baru
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormMode('relocate')}
                    className={`rounded px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      formMode === 'relocate'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Edit / Relokasi
                  </button>
                </div>
              </div>

              {formMode === 'relocate' && (
                <div>
                  <label htmlFor="relocate-select" className="block text-xs font-semibold text-slate-700">
                    Pilih Pelanggan untuk Diedit / Direlokasi
                  </label>
                  <select
                    id="relocate-select"
                    value={selectedRelocateId}
                    onChange={(e) => handleSelectRelocateCustomer(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                  >
                    <option value="">-- Pilih pelanggan eksisting --</option>
                    {records.map((rec) => (
                      <option key={rec._id} value={rec._id}>
                        {rec.BP_FULLNAME} ({rec['Kode DP']} · {rec['Port DP']})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Identity & ONT SN */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="bp-fullname" className="block text-xs font-semibold text-slate-700">
                    BP Fullname (Nama Pelanggan) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="bp-fullname"
                    type="text"
                    required
                    value={bpFullname}
                    onChange={(e) => setBpFullname(e.target.value)}
                    placeholder="Contoh: BUDI SANTOSO"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="sn-input" className="block text-xs font-semibold text-slate-700">
                    No. SN (Serial Number ONT/Modem)
                  </label>
                  <input
                    id="sn-input"
                    type="text"
                    value={noSn}
                    onChange={(e) => setNoSn(e.target.value)}
                    placeholder="Contoh: 48575443F2286BAE"
                    className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                      snConflict.active && status === 'ACTIVE'
                        ? 'border-rose-400 focus:border-rose-600'
                        : 'border-slate-200 focus:border-sky-600'
                    }`}
                  />
                  {snConflict.active && status === 'ACTIVE' && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      SN sudah aktif dipakai {snConflict.active.BP_FULLNAME} ({snConflict.active['Kode DP']} {snConflict.active['Port DP']}).
                    </p>
                  )}
                  {!snConflict.active && snConflict.terminated.length > 0 && (
                    <p className="mt-1.5 text-xs text-amber-800">
                      SN bekas pelanggan terminasi: {snConflict.terminated.map((t) => t.BP_FULLNAME).join(', ')}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="kode-dp" className="block text-xs font-semibold text-slate-700">
                    Kode DP <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="kode-dp"
                    type="text"
                    list="dp-code-suggestions"
                    required
                    value={kodeDp}
                    onChange={(e) => setKodeDp(e.target.value)}
                    placeholder="Contoh: BAG 010101"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                  />
                  <datalist id="dp-code-suggestions">
                    {dpList.map((dp) => (
                      <option key={dp.kodeDp} value={dp.kodeDp}>
                        {dp.kodeDp} ({dp.availablePorts} port tersedia)
                      </option>
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="port-dp" className="block text-xs font-semibold text-slate-700">
                    Port DP (1–16) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="port-dp"
                    type="number"
                    min={1}
                    max={TOTAL_PORTS_PER_ODP}
                    required
                    value={portDp}
                    onChange={(e) => setPortDp(e.target.value)}
                    placeholder="1 - 16"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              {/* Interactive Visual 16-Port Picker */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    Pemilih Visual Port {kodeDp.trim() ? `(${kodeDp.trim().toUpperCase()})` : ''}
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {currentDpSummary
                      ? `${currentDpSummary.availablePorts} dari ${TOTAL_PORTS_PER_ODP} port tersedia`
                      : 'DP baru · 16 port tersedia'}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-8 gap-1.5">
                  {Array.from({ length: TOTAL_PORTS_PER_ODP }, (_, idx) => idx + 1).map((num) => {
                    const activeOcc = currentDpSummary?.activePortMap[num];
                    const termHistory = currentDpSummary?.terminatedHistoryMap[num] || [];
                    const isSelf = activeOcc && activeOcc._id === selectedRelocateId;
                    const isOccupiedActive = Boolean(activeOcc && !isSelf);
                    const hasTermHistory = !isOccupiedActive && termHistory.length > 0;
                    const isSelected = String(num) === portDp.trim();

                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setPortDp(String(num))}
                        title={
                          activeOcc
                            ? `Port 16.${num}: ${activeOcc.BP_FULLNAME} (ACTIVE)${
                                termHistory.length > 0
                                  ? ` · Bekas: ${termHistory.map((t) => t.BP_FULLNAME).join(', ')}`
                                  : ''
                              }`
                            : hasTermHistory
                            ? `Port 16.${num}: Kosong (Bekas terminasi: ${termHistory
                                .map((t) => t.BP_FULLNAME)
                                .join(', ')})`
                            : `Port 16.${num}: Kosong`
                        }
                        className={`flex h-9 flex-col items-center justify-center rounded-md border font-mono text-xs font-semibold transition-colors tabular-nums ${
                          isSelected
                            ? 'border-sky-700 bg-sky-600 text-white'
                            : isOccupiedActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-400'
                            : hasTermHistory
                            ? 'border-dashed border-amber-300 bg-amber-50/60 text-amber-800 hover:border-sky-500'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-sky-500 hover:text-sky-700'
                        }`}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const chosen = parsePortNumber(portDp);
                  const activeOcc = !Number.isNaN(chosen)
                    ? currentDpSummary?.activePortMap[chosen]
                    : undefined;
                  const termHistory = !Number.isNaN(chosen)
                    ? currentDpSummary?.terminatedHistoryMap[chosen] || []
                    : [];
                  if (activeOcc && activeOcc._id !== selectedRelocateId && status === 'ACTIVE') {
                    return (
                      <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-rose-700">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Port 16.{chosen} sedang aktif dipakai oleh {activeOcc.BP_FULLNAME}.
                      </p>
                    );
                  }
                  if (termHistory.length > 0) {
                    return (
                      <p className="mt-2.5 text-xs text-amber-800">
                        Port 16.{chosen} tersedia untuk dipakai kembali ·{' '}
                        <span className="font-semibold">
                          Bekas terminasi: {termHistory.map((t) => t.BP_FULLNAME).join(', ')}
                        </span>
                      </p>
                    );
                  }
                  return null;
                })()}
              </div>

              {/* ORD, SIA, Cable & Poles */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ord-input" className="block text-xs font-semibold text-slate-700">
                    Nomor ORD
                  </label>
                  <input
                    id="ord-input"
                    type="text"
                    value={ord}
                    onChange={(e) => setOrd(e.target.value)}
                    placeholder="Contoh: 90774568"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="sia-input" className="block text-xs font-semibold text-slate-700">
                    No. SIA
                  </label>
                  <input
                    id="sia-input"
                    type="text"
                    value={noSia}
                    onChange={(e) => setNoSia(e.target.value)}
                    placeholder="Contoh: 1001649702"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="panjang-kabel" className="block text-xs font-semibold text-slate-700">
                    Panjang Kabel (meter)
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="panjang-kabel"
                      type="number"
                      min={0}
                      value={panjangKabel}
                      onChange={(e) => setPanjangKabel(e.target.value)}
                      placeholder="150"
                      className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none tabular-nums"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                      M
                    </span>
                  </div>
                </div>

                <div>
                  <label htmlFor="status-add-select" className="block text-xs font-semibold text-slate-700">
                    Status Pelanggan
                  </label>
                  <select
                    id="status-add-select"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as CustomerStatus)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-sky-600 focus:outline-none"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="TERMINATED">TERMINATED</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="tiang-provider" className="block text-xs font-semibold text-slate-700">
                    Tiang Provider
                  </label>
                  <input
                    id="tiang-provider"
                    type="text"
                    value={tiangProvider}
                    onChange={(e) => setTiangProvider(e.target.value)}
                    placeholder="Contoh: 1"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="tiang-listrik" className="block text-xs font-semibold text-slate-700">
                    Tiang Listrik
                  </label>
                  <input
                    id="tiang-listrik"
                    type="text"
                    value={tiangListrik}
                    onChange={(e) => setTiangListrik(e.target.value)}
                    placeholder="Contoh: 2"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="layanan-input" className="block text-xs font-semibold text-slate-700">
                  Paket Layanan Biznet
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {PRESET_LAYANAN.map((pkg) => {
                    const active = layanan === pkg;
                    return (
                      <button
                        key={pkg}
                        type="button"
                        onClick={() => setLayanan(pkg)}
                        className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'border-sky-600 bg-sky-50 text-sky-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {pkg.replace('BIZNET ', '')}
                      </button>
                    );
                  })}
                </div>
                <input
                  id="layanan-input"
                  type="text"
                  value={layanan}
                  onChange={(e) => setLayanan(e.target.value)}
                  placeholder="Atau ketik nama paket layanan..."
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                />
              </div>

              {formError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}
            </form>
          ) : (
            <form id="status-form" onSubmit={handleStatusSubmit} className="space-y-5">
              <div>
                <label htmlFor="update-name-search" className="block text-xs font-semibold text-slate-700">
                  Cari Nama Pelanggan, Kode DP, atau No. SN <span className="text-rose-600">*</span>
                </label>
                <div className="relative mt-1.5">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="update-name-search"
                    type="text"
                    value={statusSearch}
                    onChange={(e) => {
                      setStatusSearch(e.target.value);
                      setSelectedStatusName(e.target.value);
                    }}
                    placeholder="Ketik nama pelanggan, kode DP, atau SN..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                  />
                </div>

                {/* Quick Pick List */}
                <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                  {statusSuggestions.length === 0 ? (
                    <p className="p-3 text-xs text-slate-500">
                      Nama tidak ditemukan di daftar lokal (tetap dapat dikirim ke API).
                    </p>
                  ) : (
                    statusSuggestions.map((rec) => {
                      const selected =
                        rec.BP_FULLNAME.toLowerCase() ===
                        (selectedStatusName || statusSearch).trim().toLowerCase();
                      return (
                        <button
                          key={rec._id}
                          type="button"
                          onClick={() => {
                            setStatusSearch(rec.BP_FULLNAME);
                            setSelectedStatusName(rec.BP_FULLNAME);
                            setNextStatus(rec.STATUS === 'ACTIVE' ? 'TERMINATED' : 'ACTIVE');
                          }}
                          className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors ${
                            selected ? 'bg-sky-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div>
                            <p className="font-semibold text-slate-900">{rec.BP_FULLNAME}</p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {rec['Kode DP']} · {rec['Port DP']}
                              {rec.NO_SN ? ` · SN ${rec.NO_SN}` : ''}
                            </p>
                          </div>
                          <span
                            className={`font-medium ${
                              rec.STATUS === 'ACTIVE' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {rec.STATUS}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {matchedCustomerForStatus && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {matchedCustomerForStatus.BP_FULLNAME}
                    </span>
                    <span className="font-mono text-slate-600">
                      {matchedCustomerForStatus['Kode DP']} · {matchedCustomerForStatus['Port DP']}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-500">
                    Status saat ini:{' '}
                    <strong className="text-slate-800">{matchedCustomerForStatus.STATUS}</strong> ·{' '}
                    {matchedCustomerForStatus.Layanan}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-slate-700">Pilih Status Baru</p>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setNextStatus('ACTIVE')}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                      nextStatus === 'ACTIVE'
                        ? 'border-emerald-600 bg-emerald-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      ACTIVE
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      Layanan aktif berjalan di port ODP.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNextStatus('TERMINATED')}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors ${
                      nextStatus === 'TERMINATED'
                        ? 'border-rose-600 bg-rose-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-rose-800">
                      <XCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
                      TERMINATED
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      Berhenti berlangganan / port siap dipakai kembali.
                    </p>
                  </button>
                </div>
              </div>

              {statusError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{statusError}</span>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            Batal
          </button>

          {activeTab === 'add' ? (
            <button
              type="submit"
              form="customer-form"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserCheck className="h-4 w-4" aria-hidden="true" />
              )}
              {formMode === 'relocate' ? 'Simpan Perubahan ke GSheet' : 'Tambah Pelanggan ke GSheet'}
            </button>
          ) : (
            <button
              type="submit"
              form="status-form"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Perbarui Status ke GSheet
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
