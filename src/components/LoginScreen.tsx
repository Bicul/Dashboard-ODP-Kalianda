import React, { useState } from 'react';
import { ArrowRight, Eye, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export const LoginScreen: React.FC = () => {
  const {
    hasAdminPassword,
    authError,
    clearAuthError,
    enterAsKaryawan,
    setupAdminPassword,
    loginAsAdmin,
  } = useAuth();

  const [showAdminForm, setShowAdminForm] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    if (hasAdminPassword) {
      await loginAsAdmin(adminPassword);
    } else {
      await setupAdminPassword(adminPassword);
    }
    setIsSubmitting(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 text-slate-900">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7">
        <div className="border-b border-slate-100 pb-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-700">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pilih Akses Masuk</span>
          </div>
          <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900">
            Dashboard Analisis ODP Biznet
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Pilih masuk sebagai Karyawan untuk langsung melihat database, atau masuk Admin dengan sandi untuk mengedit data.
          </p>
        </div>

        <div className="mt-5 space-y-3">
          {/* Pilihan 1: Masuk Karyawan (1 klik langsung buka database) */}
          <button
            type="button"
            onClick={enterAsKaryawan}
            className="group flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left transition-colors hover:border-sky-500 hover:bg-sky-50/50"
          >
            <div className="flex items-start gap-3">
              <Eye className="mt-0.5 h-5 w-5 shrink-0 text-slate-600 group-hover:text-sky-700" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Masuk Karyawan
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Langsung buka database ODP &amp; peta port (hanya lihat, tidak bisa edit)
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-sky-700" aria-hidden="true" />
          </button>

          {/* Pilihan 2: Masuk Admin (masukkan sandi) */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <button
              type="button"
              onClick={() => {
                setShowAdminForm((prev) => !prev);
                clearAuthError();
              }}
              className="flex w-full items-center justify-between text-left"
            >
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Masuk Admin
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {hasAdminPassword
                      ? 'Masukkan sandi Admin untuk tambah, edit, relokasi & hapus data'
                      : 'Buat sandi Admin pertama kali untuk mengaktifkan fitur edit'}
                  </p>
                </div>
              </div>
              <KeyRound className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
            </button>

            {showAdminForm && (
              <form
                onSubmit={(e) => void handleAdminSubmit(e)}
                className="mt-4 space-y-3 border-t border-slate-100 pt-4"
              >
                <div>
                  <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700">
                    {hasAdminPassword
                      ? 'Sandi Admin'
                      : 'Buat Sandi Admin (min. 4 karakter)'}
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    required
                    minLength={4}
                    autoFocus
                    value={adminPassword}
                    onChange={(e) => {
                      setAdminPassword(e.target.value);
                      clearAuthError();
                    }}
                    placeholder={
                      hasAdminPassword
                        ? 'Masukkan sandi Admin...'
                        : 'Buat sandi baru untuk Admin...'
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none"
                  />
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                  >
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isSubmitting
                      ? 'Memeriksa...'
                      : hasAdminPassword
                      ? 'Buka Mode Admin'
                      : 'Simpan Sandi & Masuk Admin'}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
