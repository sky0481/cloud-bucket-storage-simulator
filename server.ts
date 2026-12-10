import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import multer from 'multer';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  STANDARD_BUCKET_PRESETS,
} from './src/types/storage.ts';
import type {
  Bucket,
  FileObject,
  FolderItem,
  StorageSnapshot,
} from './src/types/storage.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const IS_VERCEL = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);

// Vercel's deployment directory is read-only; use /tmp when running serverless.
const STORAGE_ROOT = IS_VERCEL
  ? path.resolve(os.tmpdir(), 'cloud-bucket-storage-data')
  : path.resolve(process.cwd(), 'storage-data');
const OBJECTS_DIR = path.resolve(STORAGE_ROOT, 'objects');
const METADATA_FILE = path.resolve(STORAGE_ROOT, 'metadata.json');

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_UPLOAD_FILES = 20;

const ALLOWED_EXTENSION_SET = new Set<string>(ALLOWED_UPLOAD_EXTENSIONS);

const EXTENSION_MIME_FALLBACK: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx':
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx':
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

let store: StorageSnapshot = {
  buckets: [],
  folders: [],
  files: [],
};

let writeQueue: Promise<void> = Promise.resolve();

function createId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

function resolveSafeObjectPath(diskKey: string): string {
  if (!/^[a-zA-Z0-9_-]+(\.[a-zA-Z0-9]+)?$/.test(diskKey)) {
    throw new Error('Kunci objek tidak valid.');
  }
  const resolved = path.resolve(OBJECTS_DIR, diskKey);
  if (!resolved.startsWith(OBJECTS_DIR + path.sep)) {
    throw new Error('Akses file di luar direktori penyimpanan ditolak.');
  }
  return resolved;
}

async function safeUnlinkObject(diskKey: string): Promise<void> {
  try {
    const filePath = resolveSafeObjectPath(diskKey);
    await fsp.unlink(filePath);
  } catch (err) {
    const nodeErr = err as NodeJS.ErrnoException;
    if (nodeErr.code !== 'ENOENT') {
      console.error('Gagal menghapus objek dari disk:', nodeErr.message);
    }
  }
}

function buildInitialPresetData(): StorageSnapshot {
  const now = new Date().toISOString();
  const buckets: Bucket[] = [];
  const folders: FolderItem[] = [];

  for (const preset of STANDARD_BUCKET_PRESETS) {
    const bucketId = createId('bkt');
    buckets.push({
      id: bucketId,
      name: preset.name,
      description: preset.description,
      createdAt: now,
    });

    for (const folderName of preset.defaultFolders) {
      folders.push({
        id: createId('fld'),
        bucketId,
        parentId: null,
        name: folderName,
        createdAt: now,
      });
    }
  }

  return {buckets, folders, files: []};
}

async function persistMetadata(): Promise<void> {
  const snapshotCopy: StorageSnapshot = {
    buckets: [...store.buckets],
    folders: [...store.folders],
    files: [...store.files],
  };

  writeQueue = writeQueue.then(async () => {
    await fsp.mkdir(STORAGE_ROOT, {recursive: true});
    const tmpPath = `${METADATA_FILE}.tmp`;
    await fsp.writeFile(
      tmpPath,
      JSON.stringify(snapshotCopy, null, 2),
      'utf-8',
    );
    await fsp.rename(tmpPath, METADATA_FILE);
  });

  return writeQueue;
}

async function initStorage(): Promise<void> {
  await fsp.mkdir(OBJECTS_DIR, {recursive: true});

  try {
    const raw = await fsp.readFile(METADATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StorageSnapshot>;
    store = {
      buckets: Array.isArray(parsed.buckets) ? parsed.buckets : [],
      folders: Array.isArray(parsed.folders) ? parsed.folders : [],
      files: Array.isArray(parsed.files) ? parsed.files : [],
    };
  } catch (err) {
    const nodeErr = err as NodeJS.ErrnoException;
    if (nodeErr.code === 'ENOENT') {
      store = buildInitialPresetData();
      await persistMetadata();
    } else {
      throw err;
    }
  }
}

function isValidBucketName(name: string): boolean {
  return /^[a-z0-9][a-z0-9-_]{1,61}[a-z0-9]$/.test(name);
}

function sanitizeDisplayName(rawName: string): string {
  const base = path.basename(rawName);
  const cleaned = base
    .replace(/[\u0000-\u001F\u007F/\\:*?"<>|]/g, '')
    .trim();
  return cleaned;
}

function isValidFolderName(name: string): boolean {
  if (!name || name.length > 100) return false;
  if (name === '.' || name === '..') return false;
  if (/[/\\<>:"|?*\u0000-\u001F]/.test(name)) return false;
  return true;
}

function getUniqueFileName(
  desiredName: string,
  bucketId: string,
  folderId: string | null,
): string {
  const existingNames = new Set(
    store.files
      .filter((f) => f.bucketId === bucketId && f.folderId === folderId)
      .map((f) => f.name.toLowerCase()),
  );

  if (!existingNames.has(desiredName.toLowerCase())) {
    return desiredName;
  }

  const ext = path.extname(desiredName);
  const stem = ext ? desiredName.slice(0, -ext.length) : desiredName;
  let counter = 1;
  while (existingNames.has(`${stem} (${counter})${ext}`.toLowerCase())) {
    counter += 1;
  }
  return `${stem} (${counter})${ext}`;
}

const multerStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(OBJECTS_DIR, {recursive: true});
    cb(null, OBJECTS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSION_SET.has(ext) ? ext : '';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage: multerStorage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_UPLOAD_FILES,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSION_SET.has(ext)) {
      cb(
        new Error(
          `Format file "${ext || 'tidak dikenal'}" tidak diizinkan. Gunakan .pdf, .docx, .xlsx, .jpg, .png, .pptx, .txt, atau .csv.`,
        ),
      );
      return;
    }
    cb(null, true);
  },
});

let initPromise: Promise<void> | null = null;

function ensureStorageInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = initStorage().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export function createApp() {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  app.use('/api', async (_req, _res, next) => {
    try {
      await ensureStorageInitialized();
      next();
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({status: 'ok'});
  });

  app.get('/api/storage', (_req, res) => {
    res.json(store);
  });

  app.post('/api/buckets', async (req, res) => {
    const rawName =
      typeof req.body?.name === 'string' ? req.body.name.trim().toLowerCase() : '';
    const rawDescription =
      typeof req.body?.description === 'string'
        ? req.body.description.trim().slice(0, 180)
        : '';
    const useDefaultFolders = Boolean(req.body?.useDefaultFolders);

    if (!isValidBucketName(rawName)) {
      res.status(400).json({
        error:
          'Nama bucket harus 3-63 karakter, huruf kecil, angka, tanda hubung (-), atau garis bawah (_), serta diawali dan diakhiri huruf/angka.',
      });
      return;
    }

    const exists = store.buckets.some(
      (b) => b.name.toLowerCase() === rawName.toLowerCase(),
    );
    if (exists) {
      res.status(409).json({
        error: `Bucket "${rawName}" sudah tersedia.`,
      });
      return;
    }

    const now = new Date().toISOString();
    const preset = STANDARD_BUCKET_PRESETS.find((p) => p.name === rawName);
    const bucket: Bucket = {
      id: createId('bkt'),
      name: rawName,
      description:
        rawDescription ||
        preset?.description ||
        'Penyimpanan dokumen akademik institusi',
      createdAt: now,
    };

    store.buckets.push(bucket);

    const createdFolders: FolderItem[] = [];
    if (useDefaultFolders && preset) {
      for (const folderName of preset.defaultFolders) {
        const folder: FolderItem = {
          id: createId('fld'),
          bucketId: bucket.id,
          parentId: null,
          name: folderName,
          createdAt: now,
        };
        store.folders.push(folder);
        createdFolders.push(folder);
      }
    }

    await persistMetadata();
    res.status(201).json({bucket, createdFolders});
  });

  app.post('/api/buckets/restore-presets', async (_req, res) => {
    const now = new Date().toISOString();
    let addedCount = 0;

    for (const preset of STANDARD_BUCKET_PRESETS) {
      const existing = store.buckets.find(
        (b) => b.name.toLowerCase() === preset.name.toLowerCase(),
      );
      if (!existing) {
        const bucketId = createId('bkt');
        store.buckets.push({
          id: bucketId,
          name: preset.name,
          description: preset.description,
          createdAt: now,
        });
        for (const folderName of preset.defaultFolders) {
          store.folders.push({
            id: createId('fld'),
            bucketId,
            parentId: null,
            name: folderName,
            createdAt: now,
          });
        }
        addedCount += 1;
      }
    }

    if (addedCount > 0) {
      await persistMetadata();
    }

    res.json({addedCount, snapshot: store});
  });

  app.delete('/api/buckets/:bucketId', async (req, res) => {
    const {bucketId} = req.params;
    const bucketIndex = store.buckets.findIndex((b) => b.id === bucketId);
    if (bucketIndex === -1) {
      res.status(404).json({error: 'Bucket tidak ditemukan.'});
      return;
    }

    const filesToDelete = store.files.filter((f) => f.bucketId === bucketId);
    store.buckets.splice(bucketIndex, 1);
    store.folders = store.folders.filter((f) => f.bucketId !== bucketId);
    store.files = store.files.filter((f) => f.bucketId !== bucketId);

    await Promise.all(filesToDelete.map((f) => safeUnlinkObject(f.diskKey)));
    await persistMetadata();

    res.json({deletedBucketId: bucketId});
  });

  app.post('/api/folders', async (req, res) => {
    const bucketId =
      typeof req.body?.bucketId === 'string' ? req.body.bucketId : '';
    const parentId =
      typeof req.body?.parentId === 'string' && req.body.parentId.length > 0
        ? req.body.parentId
        : null;
    const rawName =
      typeof req.body?.name === 'string' ? req.body.name.trim() : '';

    const bucket = store.buckets.find((b) => b.id === bucketId);
    if (!bucket) {
      res.status(404).json({error: 'Bucket tidak ditemukan.'});
      return;
    }

    if (parentId) {
      const parentFolder = store.folders.find(
        (f) => f.id === parentId && f.bucketId === bucketId,
      );
      if (!parentFolder) {
        res.status(404).json({error: 'Folder induk tidak ditemukan.'});
        return;
      }
    }

    if (!isValidFolderName(rawName)) {
      res.status(400).json({
        error:
          'Nama folder tidak valid. Hindari karakter / \\ : * ? " < > | dan maksimal 100 karakter.',
      });
      return;
    }

    const duplicate = store.folders.some(
      (f) =>
        f.bucketId === bucketId &&
        f.parentId === parentId &&
        f.name.toLowerCase() === rawName.toLowerCase(),
    );

    if (duplicate) {
      res.status(409).json({
        error: `Folder "${rawName}" sudah ada di direktori ini.`,
      });
      return;
    }

    const folder: FolderItem = {
      id: createId('fld'),
      bucketId,
      parentId,
      name: rawName,
      createdAt: new Date().toISOString(),
    };

    store.folders.push(folder);
    await persistMetadata();
    res.status(201).json({folder});
  });

  app.delete('/api/folders/:folderId', async (req, res) => {
    const {folderId} = req.params;
    const target = store.folders.find((f) => f.id === folderId);
    if (!target) {
      res.status(404).json({error: 'Folder tidak ditemukan.'});
      return;
    }

    const folderIdsToRemove = new Set<string>([folderId]);
    let added = true;
    while (added) {
      added = false;
      for (const f of store.folders) {
        if (
          f.parentId &&
          folderIdsToRemove.has(f.parentId) &&
          !folderIdsToRemove.has(f.id)
        ) {
          folderIdsToRemove.add(f.id);
          added = true;
        }
      }
    }

    const filesToDelete = store.files.filter(
      (f) => f.folderId && folderIdsToRemove.has(f.folderId),
    );

    store.folders = store.folders.filter((f) => !folderIdsToRemove.has(f.id));
    store.files = store.files.filter(
      (f) => !f.folderId || !folderIdsToRemove.has(f.folderId),
    );

    await Promise.all(filesToDelete.map((f) => safeUnlinkObject(f.diskKey)));
    await persistMetadata();

    res.json({
      deletedFolderIds: Array.from(folderIdsToRemove),
      deletedFilesCount: filesToDelete.length,
    });
  });

  app.post('/api/upload', upload.array('files', MAX_UPLOAD_FILES), async (req, res) => {
    const uploadedFiles = (req.files as Express.Multer.File[]) || [];
    const bucketId =
      typeof req.body?.bucketId === 'string' ? req.body.bucketId : '';
    const folderId =
      typeof req.body?.folderId === 'string' && req.body.folderId.length > 0
        ? req.body.folderId
        : null;

    const cleanupTempFiles = async () => {
      await Promise.all(
        uploadedFiles.map((f) => safeUnlinkObject(f.filename)),
      );
    };

    const bucket = store.buckets.find((b) => b.id === bucketId);
    if (!bucket) {
      await cleanupTempFiles();
      res.status(404).json({error: 'Bucket tujuan tidak ditemukan.'});
      return;
    }

    if (folderId) {
      const folder = store.folders.find(
        (f) => f.id === folderId && f.bucketId === bucketId,
      );
      if (!folder) {
        await cleanupTempFiles();
        res.status(404).json({error: 'Folder tujuan tidak ditemukan.'});
        return;
      }
    }

    if (uploadedFiles.length === 0) {
      res.status(400).json({error: 'Tidak ada file yang dipilih untuk diunggah.'});
      return;
    }

    const now = new Date().toISOString();
    const createdFiles: FileObject[] = [];

    for (const file of uploadedFiles) {
      const sanitizedOriginal =
        sanitizeDisplayName(file.originalname) || `dokumen${path.extname(file.filename)}`;
      const ext = path.extname(sanitizedOriginal).toLowerCase();
      const finalName = getUniqueFileName(sanitizedOriginal, bucketId, folderId);

      const fileRecord: FileObject = {
        id: createId('fil'),
        bucketId,
        folderId,
        name: finalName,
        extension: ext,
        mimeType:
          file.mimetype ||
          EXTENSION_MIME_FALLBACK[ext] ||
          'application/octet-stream',
        size: file.size,
        diskKey: file.filename,
        createdAt: now,
      };

      store.files.push(fileRecord);
      createdFiles.push(fileRecord);
    }

    await persistMetadata();
    res.status(201).json({files: createdFiles});
  });

  app.get('/api/files/:fileId/download', (req, res) => {
    const file = store.files.find((f) => f.id === req.params.fileId);
    if (!file) {
      res.status(404).json({error: 'File tidak ditemukan.'});
      return;
    }

    let safePath: string;
    try {
      safePath = resolveSafeObjectPath(file.diskKey);
    } catch {
      res.status(400).json({error: 'Path file tidak valid.'});
      return;
    }

    if (!fs.existsSync(safePath)) {
      res.status(404).json({error: 'Berkas fisik tidak ditemukan di penyimpanan.'});
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.download(safePath, file.name);
  });

  app.get('/api/files/:fileId/preview', (req, res) => {
    const file = store.files.find((f) => f.id === req.params.fileId);
    if (!file) {
      res.status(404).json({error: 'File tidak ditemukan.'});
      return;
    }

    let safePath: string;
    try {
      safePath = resolveSafeObjectPath(file.diskKey);
    } catch {
      res.status(400).json({error: 'Path file tidak valid.'});
      return;
    }

    if (!fs.existsSync(safePath)) {
      res.status(404).json({error: 'Berkas fisik tidak ditemukan di penyimpanan.'});
      return;
    }

    const previewMime =
      EXTENSION_MIME_FALLBACK[file.extension] || 'application/octet-stream';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', previewMime);
    res.setHeader('Content-Disposition', 'inline');
    res.sendFile(safePath);
  });

  app.delete('/api/files/:fileId', async (req, res) => {
    const {fileId} = req.params;
    const index = store.files.findIndex((f) => f.id === fileId);
    if (index === -1) {
      res.status(404).json({error: 'File tidak ditemukan.'});
      return;
    }

    const [removed] = store.files.splice(index, 1);
    await safeUnlinkObject(removed.diskKey);
    await persistMetadata();

    res.json({deletedFileId: fileId});
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({error: 'Endpoint API tidak ditemukan.'});
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({
          error: 'Ukuran file melebihi batas maksimum 25 MB per file.',
        });
        return;
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        res.status(400).json({
          error: `Maksimal ${MAX_UPLOAD_FILES} file dapat diunggah sekaligus.`,
        });
        return;
      }
    }
    res.status(400).json({
      error: err.message || 'Terjadi kesalahan pada server penyimpanan.',
    });
  });

  return app;
}

async function startLocalServer() {
  await ensureStorageInitialized();
  const app = createApp();

  if (!IS_PRODUCTION) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cloud Bucket Storage server listening on http://0.0.0.0:${PORT}`);
  });
}

const isMainModule =
  !IS_VERCEL &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  startLocalServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
