import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Download,
  Eye,
  FolderOpen,
  FolderPlus,
  Menu,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {Fragment, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {DragEvent} from 'react';
import {ConfirmDeleteModal} from './components/ConfirmDeleteModal';
import {CreateBucketModal} from './components/CreateBucketModal';
import {CreateFolderModal} from './components/CreateFolderModal';
import {FilePreviewModal} from './components/FilePreviewModal';
import {FileTypeIcon} from './components/FileTypeIcon';
import {Sidebar} from './components/Sidebar';
import {ALLOWED_UPLOAD_EXTENSIONS} from './types/storage';
import type {
  Bucket,
  FileObject,
  FolderItem,
  StorageSnapshot,
} from './types/storage';
import {
  buildFolderBreadcrumb,
  computeFolderStats,
  formatBytes,
  formatDateTime,
  getFileTypeLabel,
  getFolderRelativePath,
} from './utils/format';

type SortField = 'name' | 'type' | 'size' | 'date';
type SortOrder = 'asc' | 'desc';

type DeleteTarget =
  | {kind: 'bucket'; bucket: Bucket; folderCount: number; fileCount: number}
  | {kind: 'folder'; folder: FolderItem; itemCount: number}
  | {kind: 'file'; file: FileObject};

interface FeedbackBanner {
  type: 'success' | 'error';
  message: string;
}

export default function App() {
  const [snapshot, setSnapshot] = useState<StorageSnapshot>({
    buckets: [],
    folders: [],
    files: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [activeBucketId, setActiveBucketId] = useState<string | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isCreateBucketOpen, setIsCreateBucketOpen] = useState(false);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [previewFile, setPreviewFile] = useState<FileObject | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isRestoringPresets, setIsRestoringPresets] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [banner, setBanner] = useState<FeedbackBanner | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);

  const fetchStorage = useCallback(async (preferredBucketId?: string | null) => {
    try {
      const res = await fetch('/api/storage');
      if (!res.ok) {
        throw new Error('Gagal memuat data penyimpanan.');
      }
      const data = (await res.json()) as StorageSnapshot;
      setSnapshot(data);

      setActiveBucketId((current) => {
        const candidate =
          preferredBucketId !== undefined ? preferredBucketId : current;
        if (candidate && data.buckets.some((b) => b.id === candidate)) {
          return candidate;
        }
        return data.buckets[0]?.id ?? null;
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal terhubung ke server.';
      setBanner({type: 'error', message: msg});
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStorage();
  }, [fetchStorage]);

  const activeBucket = useMemo(
    () => snapshot.buckets.find((b) => b.id === activeBucketId) ?? null,
    [snapshot.buckets, activeBucketId],
  );

  const bucketFolders = useMemo(
    () => snapshot.folders.filter((f) => f.bucketId === activeBucketId),
    [snapshot.folders, activeBucketId],
  );

  const bucketFiles = useMemo(
    () => snapshot.files.filter((f) => f.bucketId === activeBucketId),
    [snapshot.files, activeBucketId],
  );

  const breadcrumbs = useMemo(
    () => buildFolderBreadcrumb(bucketFolders, activeFolderId),
    [bucketFolders, activeFolderId],
  );

  const currentPathLabel = useMemo(() => {
    if (!activeBucket) return '';
    if (breadcrumbs.length === 0) return `${activeBucket.name}/`;
    return `${activeBucket.name}/${breadcrumbs.map((b) => b.name).join('/')}/`;
  }, [activeBucket, breadcrumbs]);

  const activeBucketTotalSize = useMemo(
    () => bucketFiles.reduce((sum, f) => sum + f.size, 0),
    [bucketFiles],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleFolders = useMemo(() => {
    if (!activeBucketId) return [];
    const base = normalizedQuery
      ? bucketFolders.filter((f) =>
          f.name.toLowerCase().includes(normalizedQuery),
        )
      : bucketFolders.filter((f) => f.parentId === activeFolderId);

    return [...base].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name, 'id');
      } else if (sortField === 'date') {
        cmp = a.createdAt.localeCompare(b.createdAt);
      } else if (sortField === 'size') {
        const sizeA = computeFolderStats(
          a.id,
          bucketFolders,
          bucketFiles,
        ).totalSize;
        const sizeB = computeFolderStats(
          b.id,
          bucketFolders,
          bucketFiles,
        ).totalSize;
        cmp = sizeA - sizeB;
      } else {
        cmp = a.name.localeCompare(b.name, 'id');
      }
      return sortOrder === 'asc' ? cmp : -cmp;
    });
  }, [
    activeBucketId,
    activeFolderId,
    bucketFiles,
    bucketFolders,
    normalizedQuery,
    sortField,
    sortOrder,
  ]);

  const visibleFiles = useMemo(() => {
    if (!activeBucketId) return [];
    const base = normalizedQuery
      ? bucketFiles.filter((f) =>
          f.name.toLowerCase().includes(normalizedQuery),
        )
      : bucketFiles.filter((f) => f.folderId === activeFolderId);

    return [...base].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name, 'id');
      } else if (sortField === 'type') {
        cmp = getFileTypeLabel(a.extension).localeCompare(
          getFileTypeLabel(b.extension),
          'id',
        );
      } else if (sortField === 'size') {
        cmp = a.size - b.size;
      } else if (sortField === 'date') {
        cmp = a.createdAt.localeCompare(b.createdAt);
      }
      return sortOrder === 'asc' ? cmp : -cmp;
    });
  }, [
    activeBucketId,
    activeFolderId,
    bucketFiles,
    normalizedQuery,
    sortField,
    sortOrder,
  ]);

  const handleSelectBucket = (bucketId: string) => {
    setActiveBucketId(bucketId);
    setActiveFolderId(null);
    setSearchQuery('');
    setBanner(null);
  };

  const handleToggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const handleCreateBucket = async (payload: {
    name: string;
    description: string;
    useDefaultFolders: boolean;
  }) => {
    setIsSubmitting(true);
    setModalError(null);
    try {
      const res = await fetch('/api/buckets', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || 'Gagal membuat bucket.');
        return;
      }
      setIsCreateBucketOpen(false);
      setActiveFolderId(null);
      setSearchQuery('');
      await fetchStorage(data.bucket.id);
      setBanner({
        type: 'success',
        message: `Bucket "${data.bucket.name}" berhasil dibuat.`,
      });
    } catch {
      setModalError('Terjadi kesalahan jaringan saat membuat bucket.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRestorePresets = async () => {
    setIsRestoringPresets(true);
    setBanner(null);
    try {
      const res = await fetch('/api/buckets/restore-presets', {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: 'error',
          message: data.error || 'Gagal memuat preset bucket.',
        });
        return;
      }
      await fetchStorage();
      setBanner({
        type: 'success',
        message:
          data.addedCount > 0
            ? `${data.addedCount} bucket standar institusi berhasil dipulihkan.`
            : 'Semua bucket standar sudah tersedia.',
      });
    } catch {
      setBanner({
        type: 'error',
        message: 'Terjadi kesalahan saat memulihkan bucket standar.',
      });
    } finally {
      setIsRestoringPresets(false);
    }
  };

  const handleCreateFolder = async (folderName: string) => {
    if (!activeBucketId) return;
    setIsSubmitting(true);
    setModalError(null);
    try {
      const res = await fetch('/api/folders', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          bucketId: activeBucketId,
          parentId: activeFolderId,
          name: folderName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || 'Gagal membuat folder.');
        return;
      }
      setIsCreateFolderOpen(false);
      await fetchStorage(activeBucketId);
      setBanner({
        type: 'success',
        message: `Folder "${data.folder.name}" berhasil dibuat.`,
      });
    } catch {
      setModalError('Terjadi kesalahan jaringan saat membuat folder.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    if (!activeBucketId) return;
    const filesArray = Array.from(fileList);
    if (filesArray.length === 0) return;

    const allowedSet = new Set<string>(ALLOWED_UPLOAD_EXTENSIONS);
    const invalidFiles = filesArray.filter((f) => {
      const dotIdx = f.name.lastIndexOf('.');
      const ext = dotIdx >= 0 ? f.name.slice(dotIdx).toLowerCase() : '';
      return !allowedSet.has(ext);
    });

    if (invalidFiles.length > 0) {
      setBanner({
        type: 'error',
        message: `Format file tidak didukung (${invalidFiles.map((f) => f.name).join(', ')}). Gunakan .pdf, .docx, .xlsx, .jpg, .png, .pptx, .csv, atau .txt.`,
      });
      return;
    }

    setIsUploading(true);
    setBanner(null);

    try {
      const formData = new FormData();
      formData.append('bucketId', activeBucketId);
      if (activeFolderId) {
        formData.append('folderId', activeFolderId);
      }
      for (const file of filesArray) {
        formData.append('files', file);
      }

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setBanner({
          type: 'error',
          message: data.error || 'Gagal mengunggah file.',
        });
        return;
      }

      await fetchStorage(activeBucketId);
      setBanner({
        type: 'success',
        message: `${data.files.length} file berhasil diunggah ke ${currentPathLabel}.`,
      });
    } catch {
      setBanner({
        type: 'error',
        message: 'Terjadi kesalahan saat mengunggah file ke server.',
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    try {
      if (deleteTarget.kind === 'bucket') {
        const res = await fetch(
          `/api/buckets/${encodeURIComponent(deleteTarget.bucket.id)}`,
          {method: 'DELETE'},
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Gagal menghapus bucket.');
        }
        const remainingBuckets = snapshot.buckets.filter(
          (b) => b.id !== deleteTarget.bucket.id,
        );
        setActiveFolderId(null);
        setSearchQuery('');
        await fetchStorage(remainingBuckets[0]?.id ?? null);
        setBanner({
          type: 'success',
          message: `Bucket "${deleteTarget.bucket.name}" berhasil dihapus.`,
        });
      } else if (deleteTarget.kind === 'folder') {
        const res = await fetch(
          `/api/folders/${encodeURIComponent(deleteTarget.folder.id)}`,
          {method: 'DELETE'},
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Gagal menghapus folder.');
        }
        if (activeFolderId === deleteTarget.folder.id) {
          setActiveFolderId(deleteTarget.folder.parentId);
        }
        await fetchStorage(activeBucketId);
        setBanner({
          type: 'success',
          message: `Folder "${deleteTarget.folder.name}" berhasil dihapus.`,
        });
      } else if (deleteTarget.kind === 'file') {
        const res = await fetch(
          `/api/files/${encodeURIComponent(deleteTarget.file.id)}`,
          {method: 'DELETE'},
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Gagal menghapus file.');
        }
        if (previewFile?.id === deleteTarget.file.id) {
          setPreviewFile(null);
        }
        await fetchStorage(activeBucketId);
        setBanner({
          type: 'success',
          message: `File "${deleteTarget.file.name}" berhasil dihapus.`,
        });
      }
      setDeleteTarget(null);
    } catch (err) {
      setBanner({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal menghapus objek.',
      });
      setDeleteTarget(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    if (e.dataTransfer.types.includes('Files')) {
      setIsDragOver(true);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragOver(false);
    if (!activeBucket || isUploading) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleUploadFiles(e.dataTransfer.files);
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return null;
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 inline ml-1 text-teal-700" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 inline ml-1 text-teal-700" />
    );
  };

  const deleteModalProps = (() => {
    if (!deleteTarget) return null;
    if (deleteTarget.kind === 'bucket') {
      return {
        title: 'Hapus bucket',
        description: `Apakah Anda yakin ingin menghapus bucket "${deleteTarget.bucket.name}"? Tindakan ini akan menghapus ${deleteTarget.folderCount} folder dan ${deleteTarget.fileCount} file di dalamnya secara permanen.`,
        confirmLabel: 'Hapus bucket',
      };
    }
    if (deleteTarget.kind === 'folder') {
      return {
        title: 'Hapus folder',
        description:
          deleteTarget.itemCount > 0
            ? `Folder "${deleteTarget.folder.name}" berisi ${deleteTarget.itemCount} item di dalamnya. Seluruh isi folder akan ikut terhapus secara permanen.`
            : `Apakah Anda yakin ingin menghapus folder "${deleteTarget.folder.name}"?`,
        confirmLabel: 'Hapus folder',
      };
    }
    return {
      title: 'Hapus file',
      description: `Apakah Anda yakin ingin menghapus file "${deleteTarget.file.name}" (${formatBytes(deleteTarget.file.size)}) dari bucket?`,
      confirmLabel: 'Hapus file',
    };
  })();

  const isEmptyDirectory =
    visibleFolders.length === 0 && visibleFiles.length === 0;

  return (
    <div className="h-screen w-full flex overflow-hidden bg-white text-slate-900">
      <Sidebar
        buckets={snapshot.buckets}
        folders={snapshot.folders}
        files={snapshot.files}
        activeBucketId={activeBucketId}
        mobileOpen={mobileSidebarOpen}
        isRestoringPresets={isRestoringPresets}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectBucket={handleSelectBucket}
        onOpenCreateBucket={() => {
          setModalError(null);
          setIsCreateBucketOpen(true);
        }}
        onRestorePresets={handleRestorePresets}
      />

      <main className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC]">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Buka daftar bucket"
            >
              <Menu className="w-5 h-5" />
            </button>

            {activeBucket ? (
              <nav
                aria-label="Navigasi lokasi direktori"
                className="flex items-center flex-wrap gap-1 text-sm min-w-0"
              >
                <button
                  type="button"
                  onClick={() => setActiveFolderId(null)}
                  className={`font-mono px-1.5 py-1 rounded-md transition-colors whitespace-nowrap ${
                    activeFolderId === null
                      ? 'font-semibold text-slate-900'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {activeBucket.name}
                </button>

                {breadcrumbs.map((folder, index) => {
                  const isLast = index === breadcrumbs.length - 1;
                  return (
                    <Fragment key={folder.id}>
                      <ChevronRight
                        className="w-4 h-4 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <button
                        type="button"
                        onClick={() => setActiveFolderId(folder.id)}
                        className={`px-1.5 py-1 rounded-md transition-colors truncate max-w-[180px] ${
                          isLast
                            ? 'font-semibold text-slate-900'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        }`}
                      >
                        {folder.name}
                      </button>
                    </Fragment>
                  );
                })}
              </nav>
            ) : (
              <span className="text-sm font-semibold text-slate-700">
                Tidak ada bucket aktif
              </span>
            )}
          </div>

          {activeBucket && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama..."
                  aria-label="Cari file atau folder"
                  className="w-48 sm:w-56 pl-9 pr-8 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus kata kunci pencarian"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setIsCreateFolderOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <FolderPlus
                  className="w-4 h-4 text-slate-600 shrink-0"
                  aria-hidden="true"
                />
                Folder baru
              </button>

              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D5D56] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                {isUploading ? 'Mengunggah...' : 'Unggah file'}
              </button>

              <button
                type="button"
                onClick={() =>
                  setDeleteTarget({
                    kind: 'bucket',
                    bucket: activeBucket,
                    folderCount: bucketFolders.length,
                    fileCount: bucketFiles.length,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#DC2626] bg-white border border-red-300 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                Hapus bucket
              </button>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ALLOWED_UPLOAD_EXTENSIONS.join(',')}
                onChange={(e) => {
                  if (e.target.files) {
                    handleUploadFiles(e.target.files);
                  }
                }}
                className="hidden"
                aria-hidden="true"
              />
            </div>
          )}
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
          {banner && (
            <div
              role={banner.type === 'error' ? 'alert' : 'status'}
              className={`flex items-center justify-between gap-3 px-4 py-3 text-sm rounded-lg border ${
                banner.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-teal-50 border-teal-200 text-teal-900'
              }`}
            >
              <span>{banner.message}</span>
              <button
                type="button"
                onClick={() => setBanner(null)}
                aria-label="Tutup pemberitahuan"
                className="p-1 rounded hover:bg-black/5 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="h-5 w-48 bg-slate-100 rounded animate-pulse" />
              <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-10 w-full bg-slate-100 rounded animate-pulse" />
            </div>
          ) : !activeBucket ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4 max-w-xl mx-auto mt-8">
              <h2 className="text-base font-semibold text-slate-900">
                Belum ada bucket penyimpanan
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Buat bucket baru untuk mulai mengorganisasikan dokumen akademik,
                atau muat 5 bucket standar institusi.
              </p>
              <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setModalError(null);
                    setIsCreateBucketOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D5D56] transition-colors whitespace-nowrap"
                >
                  Buat bucket
                </button>
                <button
                  type="button"
                  onClick={handleRestorePresets}
                  disabled={isRestoringPresets}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Muat 5 bucket standar
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div className="flex items-center flex-wrap gap-2">
                  <span className="font-medium text-slate-700">
                    {activeBucket.description}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {bucketFolders.length} folder
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{bucketFiles.length} file</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums font-mono text-slate-700">
                    {formatBytes(activeBucketTotalSize)}
                  </span>
                </div>
                {normalizedQuery && (
                  <span>
                    Menampilkan hasil pencarian di{' '}
                    <span className="font-mono font-medium text-slate-700">
                      {activeBucket.name}
                    </span>
                  </span>
                )}
              </div>

              <div
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => !isUploading && fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                aria-label={`Area seret dan lepas untuk mengunggah file ke ${currentPathLabel}`}
                className={`border-2 border-dashed rounded-xl px-6 py-5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
                  isDragOver
                    ? 'border-teal-600 bg-teal-50/80'
                    : 'border-slate-300 bg-white hover:border-teal-600/60 hover:bg-slate-50/70'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2 text-sm">
                  <Upload
                    className={`w-4 h-4 shrink-0 ${
                      isDragOver ? 'text-teal-700' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-slate-800">
                    Seret file ke sini untuk mengunggah ke{' '}
                    <span className="font-mono text-teal-800">
                      {currentPathLabel}
                    </span>
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Atau klik area ini untuk memilih berkas (.pdf, .docx, .xlsx,
                  .jpg, .png, .pptx, .csv, .txt)
                </p>
              </div>

              {isEmptyDirectory ? (
                <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center space-y-4">
                  <div className="mx-auto w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center">
                    <FolderOpen
                      className="w-5 h-5 text-slate-500"
                      aria-hidden="true"
                    />
                  </div>
                  {normalizedQuery ? (
                    <>
                      <p className="text-sm text-slate-600">
                        Tidak ada file atau folder yang cocok dengan{' '}
                        <span className="font-semibold text-slate-900">
                          &ldquo;{searchQuery}&rdquo;
                        </span>
                        .
                      </p>
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="inline-flex items-center px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                      >
                        Hapus pencarian
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-slate-600">
                        Folder ini kosong. Unggah file atau buat folder baru.
                      </p>
                      <div className="flex items-center justify-center gap-2.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setModalError(null);
                            setIsCreateFolderOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                        >
                          <FolderPlus className="w-3.5 h-3.5" />
                          Folder baru
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D5D56] transition-colors whitespace-nowrap"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Unggah file
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => handleToggleSort('name')}
                              className="inline-flex items-center hover:text-slate-900"
                            >
                              Nama
                              {renderSortIcon('name')}
                            </button>
                          </th>
                          <th className="py-3 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleSort('type')}
                              className="inline-flex items-center hover:text-slate-900"
                            >
                              Tipe
                              {renderSortIcon('type')}
                            </button>
                          </th>
                          <th className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleSort('size')}
                              className="inline-flex items-center hover:text-slate-900"
                            >
                              Ukuran
                              {renderSortIcon('size')}
                            </button>
                          </th>
                          <th className="py-3 px-4 whitespace-nowrap hidden md:table-cell">
                            <button
                              type="button"
                              onClick={() => handleToggleSort('date')}
                              className="inline-flex items-center hover:text-slate-900"
                            >
                              Tanggal Unggah
                              {renderSortIcon('date')}
                            </button>
                          </th>
                          <th className="py-3 px-4 text-right whitespace-nowrap">
                            Aksi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {visibleFolders.map((folder) => {
                          const stats = computeFolderStats(
                            folder.id,
                            bucketFolders,
                            bucketFiles,
                          );
                          const parentPath = normalizedQuery
                            ? getFolderRelativePath(
                                bucketFolders,
                                folder.parentId,
                              )
                            : '';

                          return (
                            <tr
                              key={folder.id}
                              className="hover:bg-slate-50/90 transition-colors"
                            >
                              <td className="py-2.5 px-4">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveFolderId(folder.id);
                                    setSearchQuery('');
                                  }}
                                  className="flex items-center gap-2.5 text-left group min-w-0"
                                >
                                  <FileTypeIcon isFolder className="w-4 h-4" />
                                  <div className="min-w-0">
                                    <span className="font-medium text-slate-900 group-hover:text-teal-800 group-hover:underline truncate block">
                                      {folder.name}
                                    </span>
                                    {parentPath && (
                                      <span className="text-xs font-mono text-slate-400 block truncate">
                                        {parentPath}/
                                      </span>
                                    )}
                                  </div>
                                </button>
                              </td>
                              <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                                Folder ·{' '}
                                <span className="tabular-nums">
                                  {stats.itemCount} item
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                {stats.totalSize > 0
                                  ? formatBytes(stats.totalSize)
                                  : '—'}
                              </td>
                              <td className="py-2.5 px-4 text-xs tabular-nums text-slate-500 whitespace-nowrap hidden md:table-cell">
                                {formatDateTime(folder.createdAt)}
                              </td>
                              <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveFolderId(folder.id);
                                      setSearchQuery('');
                                    }}
                                    className="px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-50 rounded-md transition-colors"
                                  >
                                    Buka
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({
                                        kind: 'folder',
                                        folder,
                                        itemCount: stats.itemCount,
                                      })
                                    }
                                    aria-label={`Hapus folder ${folder.name}`}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}

                        {visibleFiles.map((file) => {
                          const folderPath = normalizedQuery
                            ? getFolderRelativePath(
                                bucketFolders,
                                file.folderId,
                              )
                            : '';

                          return (
                            <tr
                              key={file.id}
                              className="hover:bg-slate-50/90 transition-colors"
                            >
                              <td className="py-2.5 px-4">
                                <button
                                  type="button"
                                  onClick={() => setPreviewFile(file)}
                                  className="flex items-center gap-2.5 text-left group min-w-0"
                                >
                                  <FileTypeIcon
                                    extension={file.extension}
                                    className="w-4 h-4"
                                  />
                                  <div className="min-w-0">
                                    <span className="font-medium text-slate-900 group-hover:text-teal-800 group-hover:underline truncate block max-w-[260px] sm:max-w-[380px]">
                                      {file.name}
                                    </span>
                                    {folderPath && (
                                      <span className="text-xs font-mono text-slate-400 block truncate">
                                        {folderPath}/
                                      </span>
                                    )}
                                  </div>
                                </button>
                              </td>
                              <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                                {getFileTypeLabel(file.extension)}
                              </td>
                              <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
                                {formatBytes(file.size)}
                              </td>
                              <td className="py-2.5 px-4 text-xs tabular-nums text-slate-500 whitespace-nowrap hidden md:table-cell">
                                {formatDateTime(file.createdAt)}
                              </td>
                              <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewFile(file)}
                                    title="Pratinjau file"
                                    aria-label={`Pratinjau ${file.name}`}
                                    className="p-1.5 text-slate-500 hover:text-teal-800 hover:bg-teal-50 rounded-md transition-colors"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <a
                                    href={`/api/files/${encodeURIComponent(file.id)}/download`}
                                    download={file.name}
                                    title="Unduh file"
                                    aria-label={`Unduh ${file.name}`}
                                    className="p-1.5 text-slate-500 hover:text-teal-800 hover:bg-teal-50 rounded-md transition-colors"
                                  >
                                    <Download className="w-4 h-4" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({kind: 'file', file})
                                    }
                                    title="Hapus file"
                                    aria-label={`Hapus ${file.name}`}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <CreateBucketModal
        isOpen={isCreateBucketOpen}
        existingBuckets={snapshot.buckets}
        isSubmitting={isSubmitting}
        error={modalError}
        onClose={() => setIsCreateBucketOpen(false)}
        onSubmit={handleCreateBucket}
      />

      <CreateFolderModal
        isOpen={isCreateFolderOpen}
        targetPathLabel={currentPathLabel}
        isSubmitting={isSubmitting}
        error={modalError}
        onClose={() => setIsCreateFolderOpen(false)}
        onSubmit={handleCreateFolder}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteModalProps)}
        title={deleteModalProps?.title ?? ''}
        description={deleteModalProps?.description ?? ''}
        confirmLabel={deleteModalProps?.confirmLabel ?? 'Hapus'}
        isSubmitting={isSubmitting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <FilePreviewModal
        file={previewFile}
        locationLabel={
          previewFile && activeBucket
            ? `${activeBucket.name}/${
                getFolderRelativePath(bucketFolders, previewFile.folderId)
                  ? `${getFolderRelativePath(bucketFolders, previewFile.folderId)}/`
                  : ''
              }${previewFile.name}`
            : ''
        }
        onClose={() => setPreviewFile(null)}
      />
    </div>
  );
}
