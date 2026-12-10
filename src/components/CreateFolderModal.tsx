import {X} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {FormEvent} from 'react';

interface CreateFolderModalProps {
  isOpen: boolean;
  targetPathLabel: string;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (folderName: string) => void;
}

export function CreateFolderModal({
  isOpen,
  targetPathLabel,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}: CreateFolderModalProps) {
  const [name, setName] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit(name.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-folder-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2
            id="create-folder-title"
            className="text-base font-semibold text-slate-900"
          >
            Buat Folder Baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="text-xs text-slate-600">
            Lokasi tujuan:{' '}
            <span className="font-mono font-medium text-slate-900">
              {targetPathLabel}
            </span>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="folder-name-input"
              className="block text-sm font-medium text-slate-800"
            >
              Nama Folder
            </label>
            <input
              id="folder-name-input"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="contoh: Data_Mahasiswa"
              maxLength={100}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D5D56] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {isSubmitting ? 'Membuat...' : 'Buat folder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
