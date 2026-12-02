import React, { useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  Database,
  FileSpreadsheet,
  Globe,
  RefreshCw,
  RotateCcw,
  Save,
  XCircle,
} from 'lucide-react';
import { CustomerRecord, SyncConfig, SyncLogEntry } from '../types/odp';
import {
  APPS_SCRIPT_FULL_CODE,
  DEFAULT_APPS_SCRIPT_URL,
  DEFAULT_DATA_SOURCE_URL,
  normalizeRecords,
  parseCsvText,
} from '../utils/odpUtils';

interface SyncCenterViewProps {
  config: SyncConfig;
  logs: SyncLogEntry[];
  isSyncing: boolean;
  recordCount: number;
  onSaveConfig: (next: SyncConfig) => void;
  onFetchRemoteSource: (url: string) => Promise<void>;
  onImportRecords: (records: CustomerRecord[], mode: 'replace' | 'merge', sourceName: string) => void;
  onResetDefault: () => Promise<void>;
}

export const SyncCenterView: React.FC<SyncCenterViewProps> = ({
  config,
  logs,
  isSyncing,
  recordCount,
  onSaveConfig,
  onFetchRemoteSource,
  onImportRecords,
  onResetDefault,
}) => {
  const [dataUrl, setDataUrl] = useState(config.dataSourceUrl);
  const [scriptUrl, setScriptUrl] = useState(config.appsScriptUrl);
  const [enableRemotePost, setEnableRemotePost] = useState(config.enableRemotePost);
  const [postContentType, setPostContentType] = useState(config.postContentType);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  // File import state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [previewRecords, setPreviewRecords] = useState<CustomerRecord[] | null>(null);
  const [previewFilename, setPreviewFilename] = useState('');
  const [importError, setImportError] = useState('');

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig({
      dataSourceUrl: dataUrl.trim() || DEFAULT_DATA_SOURCE_URL,
      appsScriptUrl: scriptUrl.trim() || DEFAULT_APPS_SCRIPT_URL,
      enableRemotePost,
      postContentType,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const processFile = async (file: File) => {
    setImportError('');
    setPreviewRecords(null);

    try {
      const text = await file.text();
      let parsed: CustomerRecord[] = [];

      if (file.name.toLowerCase().endsWith('.json')) {
        const json = JSON.parse(text);
        parsed = normalizeRecords(json);
      } else if (file.name.toLowerCase().endsWith('.csv')) {
        const rows = parseCsvText(text);
        parsed = normalizeRecords(rows);
      } else {
        throw new Error('Format file harus .json atau .csv');
      }

      if (parsed.length === 0) {
        throw new Error('Tidak ditemukan baris data ODP yang valid di dalam file.');
      }

      setPreviewFilename(file.name);
      setPreviewRecords(parsed);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal membaca file.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Fetch API Configuration */}
        <form
          onSubmit={handleSaveSettings}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div className="flex items-start justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Konfigurasi Fetch API & Endpoint
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Sinkronisasi dua arah: baca JSON via GET dan kirim pembaruan via POST ke Google Apps Script.
              </p>
            </div>
            <Globe className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="data-source-url" className="block text-xs font-semibold text-slate-700">
                URL Sumber Data (Fetch GET)
              </label>
              <button
                type="button"
                onClick={() => setDataUrl(DEFAULT_DATA_SOURCE_URL)}
                className="text-[11px] font-medium text-sky-700 hover:text-sky-900"
              >
                Gunakan Sheet Script URL
              </button>
            </div>
            <div className="mt-1.5 flex gap-2">
              <input
                id="data-source-url"
                type="text"
                value={dataUrl}
                onChange={(e) => setDataUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => void onFetchRemoteSource(dataUrl.trim() || DEFAULT_DATA_SOURCE_URL)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                Baca Data
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              Pada Apps Script <code className="font-mono">doGet()</code>, gunakan{' '}
              <code className="font-mono">ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)</code>{' '}
              tanpa <code className="font-mono">.setHeaders()</code> agar tidak muncul TypeError.
            </p>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="apps-script-url" className="block text-xs font-semibold text-slate-700">
                Endpoint Google Apps Script (Fetch POST)
              </label>
              <button
                type="button"
                onClick={() => setScriptUrl(DEFAULT_APPS_SCRIPT_URL)}
                className="text-[11px] font-medium text-sky-700 hover:text-sky-900"
              >
                Gunakan URL Sheet Script
              </button>
            </div>
            <input
              id="apps-script-url"
              type="url"
              value={scriptUrl}
              onChange={(e) => setScriptUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={enableRemotePost}
                onChange={(e) => setEnableRemotePost(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
              />
              <span className="text-xs">
                <span className="block font-semibold text-slate-800">Aktifkan POST Otomatis</span>
                <span className="text-slate-500">Kirim update/add ke Google Sheets via Fetch</span>
              </span>
            </label>

            <div>
              <label htmlFor="content-type-mode" className="block text-xs font-semibold text-slate-700">
                Header Content-Type POST
              </label>
              <select
                id="content-type-mode"
                value={postContentType}
                onChange={(e) =>
                  setPostContentType(e.target.value as 'text/plain' | 'application/json')
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-sky-600 focus:outline-none"
              >
                <option value="text/plain">text/plain (Disarankan Apps Script CORS)</option>
                <option value="application/json">application/json</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => void onResetDefault()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Muat Ulang Data Bawaan
            </button>

            <div className="flex items-center gap-3">
              {savedNotice && (
                <span className="text-xs font-medium text-emerald-700">Tersimpan</span>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 whitespace-nowrap shrink-0"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Simpan Konfigurasi
              </button>
            </div>
          </div>
        </form>

        {/* Modern File Reader (JSON / CSV Drag & Drop) */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Pembaca File Modern (JSON / CSV)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Impor file <code className="font-mono">data.json</code> atau ekspor CSV Google Sheets secara langsung di browser.
                </p>
              </div>
              <FileSpreadsheet className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`mt-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                dragActive
                  ? 'border-sky-600 bg-sky-50/70'
                  : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <CloudUpload className="h-8 w-8 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-800">
                Tarik & lepas file JSON atau CSV di sini
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Atau klik untuk memilih file dari komputer Anda (otomatis mendeteksi kolom ODP)
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void processFile(f);
                  e.target.value = '';
                }}
              />
            </div>

            {importError && (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {importError}
              </div>
            )}

            {previewRecords && (
              <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50/50 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">{previewFilename}</span>
                  <span className="font-mono font-semibold text-sky-800 tabular-nums">
                    {previewRecords.length} baris valid
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Pilih cara menerapkan data baru ke dashboard (saat ini tersimpan {recordCount} data):
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onImportRecords(previewRecords, 'replace', previewFilename);
                      setPreviewRecords(null);
                    }}
                    className="rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    Ganti Semua Data
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onImportRecords(previewRecords, 'merge', previewFilename);
                      setPreviewRecords(null);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Gabungkan (Merge)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewRecords(null)}
                    className="px-2 py-2 text-xs font-medium text-slate-500 hover:text-slate-800"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              Data tersimpan otomatis di browser (localStorage)
            </span>
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {recordCount} record aktif
            </span>
          </div>
        </div>
      </div>

      {/* Kode.gs Template for 2-Way Google Sheets Sync */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Script Google Apps Script (doGet + doPost) untuk Sinkron 2 Arah
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Pasang kode ini di <code className="font-mono">Kode.gs</code> agar tambah, edit/relokasi, ubah status, dan hapus dari dashboard langsung mengubah Google Sheet Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(APPS_SCRIPT_FULL_CODE);
              setCopiedScript(true);
              setTimeout(() => setCopiedScript(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {copiedScript ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Salin Kode.gs
              </>
            )}
          </button>
        </div>

        <pre className="mt-4 max-h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-4 font-mono text-[11px] leading-relaxed text-slate-100">
          <code>{APPS_SCRIPT_FULL_CODE}</code>
        </pre>
      </div>

      {/* Fetch API Activity Log */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Riwayat Sinkronisasi Fetch API
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Catatan transaksi pengambilan data dan sinkronisasi ke Google Apps Script pada sesi ini
          </p>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Belum ada aktivitas sinkronisasi tercatat.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  {log.outcome === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  ) : log.outcome === 'warning' ? (
                    <RefreshCw className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-slate-800">{log.method}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-900">{log.action}</span>
                    </div>
                    <p className="mt-0.5 text-slate-500">{log.detail}</p>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {log.timestamp}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
