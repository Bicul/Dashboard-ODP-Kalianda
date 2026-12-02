import React, { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface AccessControlViewProps {
  onNotify: (type: 'success' | 'warning' | 'error', message: string) => void;
}

export const AccessControlView: React.FC<AccessControlViewProps> = ({ onNotify }) => {
  const { changeAdminPassword } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.trim().length < 4) {
      setError('Sandi Admin baru minimal 4 karakter.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setError('Konfirmasi sandi baru tidak cocok.');
      return;
    }

    setIsSaving(true);
    const res = await changeAdminPassword(currentPassword, newPassword);
    setIsSaving(false);

    if (!res.ok) {
      setError(res.error || 'Gagal mengganti sandi Admin.');
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    onNotify('success', 'Sandi Admin berhasil diperbarui.');
  };

  return (
    <div className="max-w-lg space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Keamanan Sandi Admin
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Ubah sandi untuk masuk ke mode Admin. Karyawan bisa langsung melihat data tanpa sandi, tetapi tidak dapat mengedit data.
            </p>
          </div>
          <ShieldCheck className="h-5 w-5 shrink-0 text-sky-600" aria-hidden="true" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label htmlFor="current-admin-pass" className="block text-xs font-semibold text-slate-700">
              Sandi Admin Saat Ini
            </label>
            <input
              id="current-admin-pass"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                setError('');
              }}
              placeholder="Masukkan sandi saat ini"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-admin-pass" className="block text-xs font-semibold text-slate-700">
              Sandi Admin Baru (min. 4 karakter)
            </label>
            <input
              id="new-admin-pass"
              type="password"
              required
              minLength={4}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setError('');
              }}
              placeholder="Masukkan sandi baru"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="confirm-admin-pass" className="block text-xs font-semibold text-slate-700">
              Ulangi Sandi Baru
            </label>
            <input
              id="confirm-admin-pass"
              type="password"
              required
              minLength={4}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setError('');
              }}
              placeholder="Ketik ulang sandi baru"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isSaving ? 'Menyimpan...' : 'Simpan Sandi Baru'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
