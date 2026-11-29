# EigenTSAR — Pengenalan Wajah dengan Eigenfaces

EigenTSAR adalah aplikasi web untuk menampilkan dataset wajah dan mengenali citra wajah menggunakan **Principal Component Analysis (PCA)** dengan representasi **eigenfaces**. Aplikasi menyediakan halaman daftar subjek, pengenalan wajah, penambahan citra ke dataset, serta pengaturan jumlah komponen PCA (`k`).

## Fitur

- Menampilkan subjek dan citra yang tersedia pada dataset training.
- Mengenali satu citra kueri dan menampilkan citra training terdekat beserta subjek hasil prediksi.
- Menambahkan citra ke subjek yang sudah ada atau membuat subjek baru.
- Membangun ulang model setelah dataset bertambah.
- Mengubah nilai `k` untuk membangun ulang model dengan jumlah komponen utama yang berbeda.
- Menyediakan API untuk status aplikasi, status model, daftar subjek, pengenalan, penambahan citra, dan pengambilan citra.

## Alur Program

```mermaid
flowchart TD
    A[Server Next.js mulai] --> B[Instrumentation memuat dataset training]
    B --> C[Manifest menunjuk citra dan label subjek]
    C --> D[Preprocessing: orientasi, resize 64x80, grayscale]
    D --> E[Pemusatan data dan PCA melalui SVD]
    E --> F[Model eigenfaces siap]
    G[Pengguna mengunggah citra kueri] --> H[Validasi dan preprocessing yang sama]
    H --> I[Proyeksi ke ruang eigenfaces]
    I --> J[Hitung jarak Euclidean ke citra training]
    J --> K[Pilih citra terdekat dan tampilkan subjek]
    L[Pengguna menambahkan citra dataset] --> M[Validasi citra dan subjek]
    M --> N[Simpan citra dan manifest tambahan]
    N --> O[Bangun ulang model]
    O --> F
```

1. Saat server berjalan, `src/instrumentation.ts` memanggil proses pemuatan model.
2. Dataset training dibaca berdasarkan entri di `data/manifest.json`. Setiap citra diputar sesuai orientasi metadata, diratakan dengan latar putih, diubah ukurannya menjadi 64 × 80 piksel, lalu dikonversi ke grayscale.
3. Data training dipusatkan terhadap mean face. Komponen PCA dihitung menggunakan implementasi SVD dan Jacobi yang ada di `src/lib/math/`.
4. Saat pengguna mengunggah citra kueri, citra melalui preprocessing yang sama. Vektornya diproyeksikan ke basis eigenfaces, lalu dibandingkan dengan representasi citra training menggunakan jarak Euclidean.
5. Aplikasi menampilkan subjek dari citra training terdekat. Jika ada jarak seri, citra training dengan indeks terkecil dipilih.
6. Ketika citra baru ditambahkan, aplikasi menyimpan citra dan entri manifest tambahan, lalu membangun ulang model.

## Struktur Repositori

```text
kel52/
├── data/
│   ├── manifest.json          # Daftar citra dan label train/validation
│   ├── train/                 # Dataset training (disiapkan lokal)
│   ├── validation/            # Dataset validasi (disiapkan lokal)
│   └── uploads/               # Citra yang ditambahkan lewat aplikasi
├── docs/                      # Laporan dan hasil eksperimen
├── public/                    # Aset statis Next.js
├── src/
│   ├── app/                   # Halaman web dan API routes
│   ├── components/            # Komponen antarmuka yang digunakan ulang
│   ├── lib/image/             # Preprocessing dan pembuatan citra
│   ├── lib/math/              # Matriks, Jacobi, SVD, dan PCA
│   ├── lib/model/             # Dataset, penyimpanan model, upload, pengenalan
│   ├── scripts/               # Utilitas manifest, eksperimen, dan visualisasi
│   └── instrumentation.ts     # Memuat model ketika server dimulai
├── package.json
└── README.md
```

## Persyaratan

- Node.js **20.9.0 atau lebih baru**.
- npm.
- Dataset training dan validation yang sesuai dengan `data/manifest.json`.

## Menyiapkan Dataset

Model membutuhkan gambar lokal pada struktur berikut:

```text
data/
├── manifest.json
├── train/
│   ├── s01/
│   │   ├── s01_01.jpg
│   │   └── ...
│   └── ...
└── validation/
    ├── s01/
    │   ├── s01_12.jpg
    │   └── ...
    └── ...
```

Setiap entri manifest memiliki `subjectId` dan nama berkas relatif terhadap folder split-nya. Dataset yang dipakai skrip pembentuk manifest saat ini diharapkan berisi **50 subjek training, 550 citra training, dan 100 citra validation**. Format citra yang diterima aplikasi adalah JPEG dan PNG.

Folder `data/train`, `data/validation`, dan `data/uploads` diabaikan oleh Git. Karena itu, gambar dataset tidak otomatis ikut saat repositori dikloning. Siapkan atau salin dataset ke folder tersebut sebelum menjalankan aplikasi. Jika manifest perlu dibuat ulang setelah menata folder dataset, jalankan perintah ini dari root repositori:

```bash
npx tsx src/scripts/build-manifest.ts
```

Skrip tersebut memeriksa jumlah data sebelum menulis ulang `data/manifest.json`.

## Instalasi dan Menjalankan Aplikasi

Jalankan perintah dari **root repositori** (folder yang berisi `package.json`):

```bash
npm ci
npm run dev
```

Setelah server siap, buka [http://localhost:3000](http://localhost:3000). Pada terminal, tunggu pesan bahwa model siap, misalnya `[eigentsar] model ... siap`. Pembangunan model pertama kali dapat membutuhkan waktu. Jika dataset atau manifest tidak dapat dibaca, aplikasi mencatat penyebabnya di terminal dan endpoint model akan melaporkan bahwa model belum siap.

Untuk menjalankan mode produksi secara lokal:

```bash
npm run build
npm run start
```

## Cara Menggunakan

1. **Daftar Subjek (`/`)** — lihat subjek dan citra yang terdaftar di dataset training.
2. **Kenali Wajah (`/recognize`)** — unggah satu citra JPEG/PNG sebagai kueri. Aplikasi menampilkan subjek dan citra training yang paling dekat.
3. **Tambah Citra (`/dataset`)** — pilih subjek yang sudah ada atau masukkan nama subjek baru, lalu unggah satu citra. Nama subjek baru hanya boleh berisi huruf, angka, `_`, atau `-`, sepanjang 1–32 karakter.
4. **Pengaturan model** — ubah `k` untuk membangun ulang model dengan jumlah eigenfaces yang dipilih. Nilai awalnya 40; nilai yang dapat dipakai dibatasi berdasarkan ukuran data.

Upload menerima satu gambar JPEG atau PNG dengan ukuran maksimum **10 MB**. Citra tambahan tersimpan di `data/uploads/`; manifest tambahannya ada di `data/uploads/extra-manifest.json`. Citra kueri juga disimpan pada `data/uploads/query/`.

## API

| Metode | Endpoint | Kegunaan |
|---|---|---|
| `GET` | `/api/health` | Memeriksa bahwa server API merespons. |
| `GET` | `/api/model` | Melihat status dan ringkasan model yang aktif. |
| `POST` | `/api/model` | Membangun ulang model dengan body JSON, misalnya `{"k":39}`. |
| `GET` | `/api/subjects` | Mendapatkan daftar subjek dan URL citra training. |
| `POST` | `/api/recognize` | Mengenali citra dari form-data dengan field `file`. |
| `POST` | `/api/dataset` | Menambahkan citra dengan field `file` dan tepat satu dari `subjectId` atau `newSubjectName`. |
| `GET` | `/api/image/{path}` | Mengambil citra dari folder `data/` melalui rute gambar. |

Endpoint yang memerlukan model dapat mengembalikan status `503` jika model belum siap atau sedang dibangun. Endpoint upload/pengenalan memberi respons JSON berisi kode dan pesan kesalahan jika masukan tidak valid.

## Skrip Pengembangan

Semua skrip dijalankan dari root repositori dan membutuhkan dataset yang siap.

| Perintah | Kegunaan | Hasil |
|---|---|---|
| `npx tsx src/scripts/build-manifest.ts` | Membaca folder train/validation dan memeriksa jumlah data. | Memperbarui `data/manifest.json` jika jumlah sesuai. |
| `npx tsx src/scripts/build-model.ts` | Membentuk model PCA dan menyimpan visualisasi mean face serta hingga 10 eigenfaces. | `docs/mean-face.png` dan `docs/eigenface-*.png`. |
| `npx tsx src/scripts/eval-k.ts` | Membandingkan akurasi dan waktu untuk beberapa nilai `k`. | `docs/experiments.csv` dan ringkasan pada terminal. |
| `npm run lint` | Menjalankan ESLint. | Laporan lint pada terminal. |

## Video Demonstrasi

**Tautan YouTube:** -

## Fitur Bonus

Latex yang disimpan pada folder docs dan penggunaan beautiful UI/UX
