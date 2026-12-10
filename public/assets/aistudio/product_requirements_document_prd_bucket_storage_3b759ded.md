# Product Requirements Document (PRD): Sistem Simulasi Bucket Storage Institusi Pendidikan

## 1. Informasi Dokumen
* **Nama Produk:** Cloud Bucket Storage Simulator (Academic Edition)
* **Versi Dokumen:** 1.0
* **Mata Kuliah / Proyek:** UAS Cloud Computing — Program Studi Sistem Informasi S-1 (Universitas Pamulang)
* **Target Deployment:** Web-based Public Cloud Application (Vercel / Cloudflare / Sumopod / AWS S3 / GCP / Azure / Alibaba ECS)

---

## 2. Latar Belakang & Tujuan Produk
### 2.1 Latar Belakang Masalah
Institusi pendidikan mengelola beragam dokumen krusial seperti data mahasiswa, berkas dosen, materi perkuliahan, dan arsip administrasi. Penyimpanan konvensional yang masih tersebar secara lokal di komputer masing-masing unit kerja menyebabkan data terfragmentasi, menyulitkan pencarian terpusat, menghambat pengorganisasian hierarki dokumen, serta meningkatkan risiko kehilangan data.

### 2.2 Tujuan Produk
Membangun aplikasi simulasi **Bucket Storage berbasis web** dengan akses publik untuk memusatkan manajemen penyimpanan dokumen akademik secara virtual, terstruktur, cepat dicari, dan mudah dikelola oleh administrator.

---

## 3. Target Pengguna (User Persona)
* **Administrator Akademik & Staf Unit:** Bertanggung jawab membuat ruang penyimpanan (*bucket*), menyusun hierarki folder, mengunggah dokumen akademik, mencari arsip berdasarkan kata kunci, serta menghapus *bucket* yang sudah tidak digunakan.

---

## 4. Lingkup Fitur & Kebutuhan Fungsional (Functional Requirements)

### FR-01: Manajemen Bucket Storage (Bobot Evaluasi: 15%)
Sistem harus memungkinkan pengguna membuat, melihat daftar, memantau jumlah objek/ukuran penyimpanan, dan menghapus *bucket*.
* **Buat Bucket:** Tombol aksi utama (`Buat bucket`) untuk menambahkan wadah penyimpanan baru.
* **Daftar & Navigasi Bucket (Sidebar):** Menampilkan daftar *bucket* yang tersedia beserta penghitung jumlah file/item di dalamnya dan indikator total kapasitas terpakai di bagian bawah (*footer* sidebar).
* **Hapus Bucket:** Tombol `Hapus bucket` di area header konten untuk menghapus *bucket* yang sedang aktif beserta isinya (dengan dialog konfirmasi).
* **Inisialisasi Data / Preset Bucket Wajib:** Sistem mendukung pembuatan minimal 5 *bucket* standar institusi:

| No. | Nama Bucket | Fungsi Utama |
| :--- | :--- | :--- |
| 1 | `bucket-akademik` | Penyimpanan data mahasiswa |
| 2 | `bucket-dosen` | Penyimpanan data dosen |
| 3 | `bucket-materi` | Penyimpanan materi perkuliahan |
| 4 | `bucket-administrasi` | Penyimpanan dokumen administrasi |
| 5 | `bucket-arsip` | Penyimpanan arsip akademik |

### FR-02: Manajemen Struktur Folder Hierarkis (Bobot Evaluasi: 20%)
Setiap *bucket* harus mampu menampung direktori/folder untuk mengelompokkan dokumen sesuai kategori akademik.
* **Pembuatan Folder:** Tombol `Folder baru` pada toolbar atas untuk membuat folder di dalam *bucket* aktif maupun di dalam sub-folder (*nested folder*).
* **Navigasi Breadcrumb / Path:** Menampilkan lokasi direktori aktif (contoh: `bucket-akademik / Data_Mahasiswa /`) sehingga pengguna dapat berpindah antar-level folder dengan mudah.
* **Struktur Folder Default/Acuan:**
  * Pada `bucket-akademik`: `Data_Mahasiswa`, `Data_Nilai`, `Kartu_Rencana_Studi`, `Transkrip_Nilai`.
  * Pada `bucket-dosen`: `Data_Dosen`, `RPS`, `Materi_Pengajaran`.
  * Struktur yang relevan pada `bucket-materi`, `bucket-administrasi`, dan `bucket-arsip`.

### FR-03: Unggah File (Upload) & Manajemen Objek (Bobot Evaluasi: 15%)
Sistem harus menyediakan mekanisme unggah dokumen yang intuitif ke dalam *bucket* atau folder spesifik.
* **Metode Unggah Ganda:**
  1. **Drag-and-Drop Zone:** Area putus-putus interaktif (*"Seret file ke sini untuk mengunggah ke [nama-bucket/folder]/"*).
  2. **File Picker Button:** Tombol `Unggah file` pada toolbar utama.
* **Format File yang Didukung:** Mendukung unggahan dokumen akademik dalam format `.pdf`, `.docx`, `.xlsx`, dan `.jpg` (serta format gambar/dokumen standar lainnya).
* **Kapasitas Uji & Metadata:** Setiap *bucket* dapat menampung minimal 3 file uji sesuai folder masing-masing, dengan menampilkan metadata nama file, tipe/ikon file, ukuran file (B/KB/MB), dan tanggal unggah.
* **Aksi File:** Pengguna dapat melihat pratinjau/mengunduh file atau menghapus file individual.

### FR-04: Pencarian File & Folder (Bobot Evaluasi: 20%)
Sistem harus dilengkapi fitur pencarian real-time untuk mempercepat penemuan dokumen.
* **Input Pencarian:** Kolom input (`Cari nama...`) di bagian atas area kerja.
* **Mekanisme Pencarian:** Melakukan penyaringan (*filtering*) nama file maupun folder berdasarkan kata kunci yang diketikkan pengguna secara akurat dan responsif.
* **Empty State:** Menampilkan pesan informatif apabila folder kosong (*"Folder ini kosong. Unggah file atau buat folder baru."*) atau jika kata kunci pencarian tidak ditemukan.

### FR-05: Cloud Deployment & Akses Publik (Bobot Evaluasi: 30%)
Aplikasi harus di-deploy ke infrastruktur cloud sehingga dapat diakses secara publik melalui internet.
* **Arsitektur Web Server:** Seluruh aset frontend, backend/API (jika menggunakan penyimpanan persisten), dan konfigurasi server terunggah utuh ke layanan cloud (seperti Vercel, Cloudflare Pages/Workers, Sumopod, AWS S3, Google Compute Engine, Azure Web Apps, atau Alibaba ECS).
* **Aksesibilitas Publik:** Aplikasi dapat dibuka melalui URL publik tanpa error konfigurasi routing maupun izin akses.

---

## 5. Spesifikasi Antarmuka Pengguna (UI/UX Requirements)
Mengacu pada referensi desain antarmuka pada soal:
* **Layout Split-Pane (2 Kolom):**
  * **Panel Kiri (Sidebar - lebar ~240px):** Judul aplikasi **"Bucket Storage"**, tombol utama hijau solid **"Buat bucket"**, daftar item *bucket* dengan status aktif (*highlighted*) dan badge jumlah item di sebelah kanan, serta informasi **"Total terpakai: [X] B/KB/MB di [N] bucket"** di bagian paling bawah.
  * **Panel Kanan (Main Workspace):**
    * **Header Toolbar:** Nama *bucket*/*path* aktif di sisi kiri; kolom pencarian `"Cari nama..."`, tombol sekunder `"Folder baru"`, tombol hijau `"Unggah file"`, dan tombol merah outline `"Hapus bucket"` di sisi kanan.
    * **Dropzone Banner:** Kotak memanjang dengan garis tepi putus-putus untuk area *drag-and-drop*.
    * **Content Area:** Daftar/tabel file dan folder, atau kotak pesan *empty state* jika belum ada konten.
* **Palet Warna:** Dominan putih bersih (`#FFFFFF`) dan abu-abu lembut (`#F8FAFC`) untuk area kerja, dipadukan dengan aksen hijau zamrud/teal (`#0F766E` / `#117A65`) untuk tombol aksi utama, serta merah (`#DC2626`) untuk aksi destruktif (`Hapus bucket`).

---

## 6. Kebutuhan Non-Fungsional (Non-Functional Requirements)
* **Persistensi Data:** Data struktur *bucket*, folder, dan file yang diunggah tetap tersimpan saat halaman dimuat ulang (menggunakan penyimpanan cloud storage/database backend atau `localStorage`/`IndexedDB` untuk simulasi sisi klien yang tangguh).
* **Performa & Responsivitas:** Antarmuka responsif di layar desktop maupun tablet, dengan waktu pencarian instan (< 100 ms).
* **Keamanan Dasar:** Validasi ekstensi file saat unggah untuk mencegah unggahan skrip berbahaya, serta konfirmasi sebelum penghapusan *bucket*.

---

## 7. Kriteria Penerimaan & Ketentuan Pengumpulan
1. Pengguna dapat membuat 5 *bucket* wajib (`bucket-akademik`, `bucket-dosen`, `bucket-materi`, `bucket-administrasi`, `bucket-arsip`) dan menghapus *bucket* yang tidak diperlukan.
2. Pengguna dapat membuat folder di dalam masing-masing *bucket* sesuai struktur hierarki yang ditentukan.
3. Pengguna dapat mengunggah minimal 3 file (`.pdf`, `.docx`, `.xlsx`, atau `.jpg`) per *bucket* menggunakan tombol `Unggah file` maupun *drag-and-drop*, dan total ukuran terpakai terakumulasi secara otomatis.
4. Fitur pencarian `Cari nama...` menampilkan file/folder yang sesuai dengan kata kunci yang diinputkan.
5. Aplikasi berjalan normal pada URL server cloud publik.
6. **Deliverables (Pengumpulan Mentari):**
   * Arsip kode sumber lengkap proyek dalam format `.zip` (mencakup kode frontend, kode backend/penyimpanan, dan berkas konfigurasi).
   * Laporan dokumentasi hasil praktikum dalam format `.pdf` yang memuat diagram alur arsitektur sistem, penjelasan singkat implementasi setiap komponen, serta tangkapan layar (*screenshot*) bukti keberhasilan pengujian pada setiap tahapan.