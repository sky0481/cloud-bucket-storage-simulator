import {X} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {FormEvent} from 'react';
import {STANDARD_BUCKET_PRESETS} from '../types/storage';
import type {Bucket} from '../types/storage';

interface CreateBucketModalProps {
  isOpen: boolean;
  existingBuckets: Bucket[];
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    description: string;
    useDefaultFolders: boolean;
  }) => void;
}

export function CreateBucketModal({
  isOpen,
  existingBuckets,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}: CreateBucketModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [useDefaultFolders, setUseDefaultFolders] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setDescription('');
      setUseDefaultFolders(true);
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

  const existingNames = new Set(
    existingBuckets.map((b) => b.name.toLowerCase()),
  );
  const missingPresets = STANDARD_BUCKET_PRESETS.filter(
    (p) => !existingNames.has(p.name.toLowerCase()),
  );
  const matchedPreset = STANDARD_BUCKET_PRESETS.find(
    (p) => p.name.toLowerCase() === name.trim().toLowerCase(),
  );

  const handleSelectPreset = (presetName: string, presetDesc: string) => {
    setName(presetName);
    setDescription(presetDesc);
    setUseDefaultFolders(true);
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      name: name.trim().toLowerCase(),
      description: description.trim(),
      useDefaultFolders: Boolean(matchedPreset && useDefaultFolders),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-bucket-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2
            id="create-bucket-title"
            className="text-base font-semibold text-slate-900"
          >
            Buat Bucket Baru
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

        <form onSubmit={handleFormSubmit} className="p-6 space-y-5">
          {missingPresets.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-600">
                Preset Bucket Standar Institusi
              </p>
              <div className="flex flex-wrap gap-1.5">
                {missingPresets.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() =>
                      handleSelectPreset(preset.name, preset.description)
                    }
                    className={`px-2.5 py-1.5 text-xs font-mono rounded-md border transition-colors whitespace-nowrap ${
                      name.trim().toLowerCase() === preset.name
                        ? 'bg-teal-50 border-teal-600 text-teal-900 font-medium'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="bucket-name-input"
              className="block text-sm font-medium text-slate-800"
            >
              Nama Bucket
            </label>
            <input
              id="bucket-name-input"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="contoh: bucket-akademik"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
            <p className="text-xs text-slate-500">
              Gunakan 3–63 karakter huruf kecil, angka, tanda hubung (-), atau
              garis bawah (_).
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="bucket-desc-input"
              className="block text-sm font-medium text-slate-800"
            >
              Deskripsi Fungsi
            </label>
            <input
              id="bucket-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="contoh: Penyimpanan data mahasiswa"
              maxLength={180}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
            />
          </div>

          {matchedPreset && (
            <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useDefaultFolders}
                onChange={(e) => setUseDefaultFolders(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              <span>
                Buat folder default ({matchedPreset.defaultFolders.join(', ')})
              </span>
            </label>
          )}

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
              {isSubmitting ? 'Menyimpan...' : 'Buat bucket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
