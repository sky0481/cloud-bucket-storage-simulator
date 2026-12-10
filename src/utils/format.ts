import type {FileObject, FolderItem} from '../types/storage';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb.toFixed(2)} MB`;
  }
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getFileTypeLabel(extension: string): string {
  switch (extension.toLowerCase()) {
    case '.pdf':
      return 'Dokumen PDF';
    case '.doc':
    case '.docx':
      return 'Dokumen Word';
    case '.xls':
    case '.xlsx':
      return 'Spreadsheet Excel';
    case '.ppt':
    case '.pptx':
      return 'Presentasi PowerPoint';
    case '.csv':
      return 'Data CSV';
    case '.txt':
      return 'Teks Biasa';
    case '.jpg':
    case '.jpeg':
      return 'Gambar JPG';
    case '.png':
      return 'Gambar PNG';
    case '.webp':
      return 'Gambar WebP';
    default:
      return extension ? `File ${extension.toUpperCase()}` : 'Berkas';
  }
}

export function buildFolderBreadcrumb(
  folders: FolderItem[],
  activeFolderId: string | null,
): FolderItem[] {
  if (!activeFolderId) return [];
  const folderMap = new Map(folders.map((f) => [f.id, f]));
  const chain: FolderItem[] = [];
  let current: FolderItem | undefined = folderMap.get(activeFolderId);
  const visited = new Set<string>();

  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    chain.unshift(current);
    current = current.parentId ? folderMap.get(current.parentId) : undefined;
  }
  return chain;
}

export function getFolderRelativePath(
  folders: FolderItem[],
  folderId: string | null,
): string {
  if (!folderId) return '';
  const chain = buildFolderBreadcrumb(folders, folderId);
  return chain.map((f) => f.name).join(' / ');
}

export function computeFolderStats(
  folderId: string,
  folders: FolderItem[],
  files: FileObject[],
): {itemCount: number; totalSize: number} {
  const folderIds = new Set<string>([folderId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const f of folders) {
      if (f.parentId && folderIds.has(f.parentId) && !folderIds.has(f.id)) {
        folderIds.add(f.id);
        expanded = true;
      }
    }
  }

  let directOrNestedFiles = 0;
  let totalSize = 0;
  for (const file of files) {
    if (file.folderId && folderIds.has(file.folderId)) {
      directOrNestedFiles += 1;
      totalSize += file.size;
    }
  }
  const nestedFolders = folderIds.size - 1;
  return {
    itemCount: directOrNestedFiles + nestedFolders,
    totalSize,
  };
}
