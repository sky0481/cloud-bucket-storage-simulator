export interface Bucket {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface FolderItem {
  id: string;
  bucketId: string;
  parentId: string | null;
  name: string;
  createdAt: string;
}

export interface FileObject {
  id: string;
  bucketId: string;
  folderId: string | null;
  name: string;
  extension: string;
  mimeType: string;
  size: number;
  diskKey: string;
  createdAt: string;
}

export interface StorageSnapshot {
  buckets: Bucket[];
  folders: FolderItem[];
  files: FileObject[];
}

export interface BucketPreset {
  name: string;
  description: string;
  defaultFolders: string[];
}

export const STANDARD_BUCKET_PRESETS: BucketPreset[] = [
  {
    name: 'bucket-akademik',
    description: 'Penyimpanan data mahasiswa',
    defaultFolders: [
      'Data_Mahasiswa',
      'Data_Nilai',
      'Kartu_Rencana_Studi',
      'Transkrip_Nilai',
    ],
  },
  {
    name: 'bucket-dosen',
    description: 'Penyimpanan data dosen',
    defaultFolders: ['Data_Dosen', 'RPS', 'Materi_Pengajaran'],
  },
  {
    name: 'bucket-materi',
    description: 'Penyimpanan materi perkuliahan',
    defaultFolders: [
      'Cloud_Computing',
      'Basis_Data',
      'Rekayasa_Perangkat_Lunak',
    ],
  },
  {
    name: 'bucket-administrasi',
    description: 'Penyimpanan dokumen administrasi',
    defaultFolders: [
      'Surat_Keputusan',
      'Kalender_Akademik',
      'Formulir_Layanan',
    ],
  },
  {
    name: 'bucket-arsip',
    description: 'Penyimpanan arsip akademik',
    defaultFolders: ['Arsip_Wisuda', 'Arsip_Akreditasi', 'Laporan_Praktikum'],
  },
];

export const ALLOWED_UPLOAD_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.txt',
  '.csv',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
] as const;

export const PREVIEWABLE_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
export const PREVIEWABLE_TEXT_EXTENSIONS = ['.txt', '.csv'];
export const PREVIEWABLE_PDF_EXTENSIONS = ['.pdf'];
