import {Download, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {
  PREVIEWABLE_IMAGE_EXTENSIONS,
  PREVIEWABLE_PDF_EXTENSIONS,
  PREVIEWABLE_TEXT_EXTENSIONS,
} from '../types/storage';
import type {FileObject} from '../types/storage';
import {formatBytes, formatDateTime, getFileTypeLabel} from '../utils/format';
import {FileTypeIcon} from './FileTypeIcon';

interface FilePreviewModalProps {
  file: FileObject | null;
  locationLabel: string;
  onClose: () => void;
}

export function FilePreviewModal({
  file,
  locationLabel,
  onClose,
}: FilePreviewModalProps) {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textError, setTextError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  const ext = file?.extension.toLowerCase() ?? '';
  const isImage = PREVIEWABLE_IMAGE_EXTENSIONS.includes(ext);
  const isPdf = PREVIEWABLE_PDF_EXTENSIONS.includes(ext);
  const isText = PREVIEWABLE_TEXT_EXTENSIONS.includes(ext);

  useEffect(() => {
    setTextContent(null);
    setTextError(null);
    setImageError(false);

    if (!file || !isText) return;

    let cancelled = false;
    fetch(`/api/files/${encodeURIComponent(file.id)}/preview`)
      .then((res) => {
        if (!res.ok) throw new Error('Gagal memuat isi dokumen.');
        return res.text();
      })
      .then((content) => {
        if (!cancelled) {
          setTextContent(content);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setTextError(err.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [file, isText]);

  useEffect(() => {
    if (!file) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [file, onClose]);

  if (!file) return null;

  const previewUrl = `/api/files/${encodeURIComponent(file.id)}/preview`;
  const downloadUrl = `/api/files/${encodeURIComponent(file.id)}/download`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-file-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeIcon extension={file.extension} className="w-5 h-5" />
            <div className="min-w-0">
              <h2
                id="preview-file-title"
                className="text-base font-semibold text-slate-900 truncate"
              >
                {file.name}
              </h2>
              <p className="text-xs text-slate-500 truncate tabular-nums">
                {getFileTypeLabel(file.extension)} · {formatBytes(file.size)} ·{' '}
                {formatDateTime(file.createdAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={downloadUrl}
              download={file.name}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D5D56] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh file
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700"
              aria-label="Tutup pratinjau"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6 bg-slate-50">
          {isImage && !imageError && (
            <div className="flex items-center justify-center bg-white border border-slate-200 rounded-lg p-4">
              <img
                src={previewUrl}
                alt={file.name}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="max-h-[60vh] max-w-full object-contain rounded"
              />
            </div>
          )}

          {isImage && imageError && (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
              Pratinjau gambar tidak dapat dimuat. Silakan unduh berkas untuk
              membukanya secara lokal.
            </div>
          )}

          {isPdf && (
            <iframe
              src={previewUrl}
              title={`Pratinjau ${file.name}`}
              className="w-full h-[65vh] bg-white border border-slate-200 rounded-lg"
            />
          )}

          {isText && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 overflow-auto max-h-[65vh]">
              {textError ? (
                <p className="text-sm text-red-600">{textError}</p>
              ) : textContent === null ? (
                <p className="text-sm text-slate-500">Memuat isi dokumen...</p>
              ) : (
                <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap break-words leading-relaxed">
                  {textContent}
                </pre>
              )}
            </div>
          )}

          {!isImage && !isPdf && !isText && (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
              <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center">
                <FileTypeIcon extension={file.extension} className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Pratinjau langsung tidak tersedia untuk {file.extension}
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Lokasi: <span className="font-mono">{locationLabel}</span>.
                  Klik tombol &ldquo;Unduh file&rdquo; di kanan atas untuk
                  membuka dokumen di perangkat Anda.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
