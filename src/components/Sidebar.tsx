import {Database, Plus, RotateCcw, X} from 'lucide-react';
import {STANDARD_BUCKET_PRESETS} from '../types/storage';
import type {Bucket, FileObject, FolderItem} from '../types/storage';
import {formatBytes} from '../utils/format';

interface SidebarProps {
  buckets: Bucket[];
  folders: FolderItem[];
  files: FileObject[];
  activeBucketId: string | null;
  mobileOpen: boolean;
  isRestoringPresets: boolean;
  onCloseMobile: () => void;
  onSelectBucket: (bucketId: string) => void;
  onOpenCreateBucket: () => void;
  onRestorePresets: () => void;
}

export function Sidebar({
  buckets,
  folders,
  files,
  activeBucketId,
  mobileOpen,
  isRestoringPresets,
  onCloseMobile,
  onSelectBucket,
  onOpenCreateBucket,
  onRestorePresets,
}: SidebarProps) {
  const totalBytesUsed = files.reduce((sum, f) => sum + f.size, 0);

  const existingNames = new Set(buckets.map((b) => b.name.toLowerCase()));
  const hasMissingPresets = STANDARD_BUCKET_PRESETS.some(
    (p) => !existingNames.has(p.name.toLowerCase()),
  );

  const sidebarBody = (
    <aside className="w-64 h-full flex flex-col bg-white border-r border-slate-200 shrink-0">
      <div className="px-5 pt-5 pb-4 border-b border-slate-200 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Bucket Storage
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Cloud Simulator · Akademik
            </p>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Tutup daftar bucket"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenCreateBucket}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D5D56] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          Buat bucket
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div className="px-2 pb-2 text-xs font-medium text-slate-500">
          Daftar Bucket ({buckets.length})
        </div>

        {buckets.length === 0 ? (
          <p className="px-2 py-4 text-xs text-slate-500 leading-relaxed">
            Belum ada bucket tersedia. Klik &ldquo;Buat bucket&rdquo; untuk
            memulai.
          </p>
        ) : (
          <nav aria-label="Daftar bucket penyimpanan" className="space-y-1">
            {buckets.map((bucket) => {
              const isActive = bucket.id === activeBucketId;
              const bucketFoldersCount = folders.filter(
                (f) => f.bucketId === bucket.id,
              ).length;
              const bucketFilesCount = files.filter(
                (f) => f.bucketId === bucket.id,
              ).length;
              const totalItems = bucketFoldersCount + bucketFilesCount;

              return (
                <button
                  key={bucket.id}
                  type="button"
                  onClick={() => {
                    onSelectBucket(bucket.id);
                    onCloseMobile();
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  title={`${bucket.name} — ${bucket.description}`}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
                    isActive
                      ? 'bg-teal-50 text-teal-950 font-semibold border border-teal-200'
                      : 'text-slate-700 hover:bg-slate-50 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Database
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-teal-700' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate font-mono text-[13px]">
                      {bucket.name}
                    </span>
                  </span>
                  <span
                    className={`text-xs tabular-nums shrink-0 ${
                      isActive ? 'text-teal-800 font-medium' : 'text-slate-400'
                    }`}
                  >
                    {totalItems}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      <div className="px-5 py-4 border-t border-slate-200 bg-slate-50/70 space-y-2.5">
        {hasMissingPresets && (
          <button
            type="button"
            onClick={onRestorePresets}
            disabled={isRestoringPresets}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {isRestoringPresets
              ? 'Memuat preset...'
              : 'Muat 5 bucket standar'}
          </button>
        )}
        <p className="text-xs text-slate-600 tabular-nums leading-relaxed">
          Total terpakai:{' '}
          <span className="font-semibold text-slate-900">
            {formatBytes(totalBytesUsed)}
          </span>{' '}
          di{' '}
          <span className="font-semibold text-slate-900">
            {buckets.length}
          </span>{' '}
          bucket
        </p>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{sidebarBody}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
