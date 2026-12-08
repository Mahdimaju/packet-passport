# Packet Passport — Biro Wisata Kabel Bawah Laut

## Asumsi Dasar
Dokumen ini disusun sebagai standar pengembangan MVP dengan asumsi berikut:
* **Skala Proyek:** Proyek solo/tim kecil yang mengutamakan biaya operasional minimal (mendekati gratis pada tahap awal) namun tetap menjalankan perjalanan paket data fisik asli lintas benua.
* **Tech Stack:** **Next.js (TypeScript)** sebagai *Frontend + Orchestrator Hub* monolitik, **PostgreSQL (Supabase)** sebagai database & autentikasi opsional, serta satu *binary* ringan **Go (Golang)** yang di-*deploy* ke 6 region global sebagai *Relay Nodes*.
* **Privasi & Keamanan Pesan:** Pesan pengguna bersifat opsional untuk ditampilkan publik; panjang pesan dibatasi maksimal **280 karakter** dan disanitasi sebelum disimpan atau dicetak ke gambar paspor.
* **Suhu & Energi Lokasi:** Menggunakan data cuaca aktual kota *data center* (via Open-Meteo API tanpa API key) yang di-*cache* 15 menit di tiap *relay node*, serta estimasi persentase energi terbarukan statis/berkala per region.

---

## 1. Ringkasan Proyek & PRD (Product Requirements Document)

### 1.1 Identitas & Target Pengguna
* **Nama Proyek:** Packet Passport (*Biro Wisata Kabel Bawah Laut*)
* **Deskripsi Singkat:** Aplikasi web eksperimental yang merayakan fisik jaringan internet. Pengguna mengirim pesan singkat untuk dipantulkan secara nyata melalui beberapa *relay server* lintas benua sebelum kembali ke layar, lengkap dengan visualisasi peta kabel bawah laut *real-time* dan penerbitan "Paspor Digital" berisi stempel lokasi terverifikasi kriptografi.
* **Target Pengguna:**
  1. *Creative tech enthusiasts* & developer yang tertarik pada infrastruktur internet.
  2. Pengguna umum yang ingin mengirim pesan/ucapan unik dengan cerita perjalanan geografis.
  3. Pelajar atau pengajar jaringan komputer yang ingin melihat demonstrasi nyata *latency* dan kecepatan cahaya di serat optik.

### 1.2 User Roles & Hak Akses

| Role | Akses Utama | Batasan |
| :--- | :--- | :--- |
| **Guest (Anonim)** | Memilih rute preset/custom, mengirim paket (rate-limit 5 paket/jam per IP), menonton peta *real-time*, mengunduh PNG paspor, dan membagikan link paspor publik. | Tidak dapat melihat riwayat paspor lintas perangkat atau menghapus paspor setelah dibuat. |
| **Registered User** | Semua akses Guest + menyimpan buku koleksi paspor pribadi (`/collection`), mengatur privasi paspor (Publik / *Unlisted*), dan menghapus paspor miliknya. | Rate-limit 20 paket/jam. |
| **Admin** | Mengelola daftar *relay node* (aktif/nonaktif), mengelola preset paket wisata, dan memantau *heartbeat* server lintas region. | Akses khusus via flag `role = 'admin'` pada tabel `profiles`. |

### 1.3 Daftar Fitur

#### Prioritas P0 (Wajib untuk MVP)
1. **Pemesanan Tiket & Pemilihan Rute Wisata:** Pengguna mengetik pesan (maksimal 280 karakter), memilih rute preset (misal: *Ring of Fire*, *Arctic Geothermal*, *Trans-Atlantic Express*) atau merangkai rute custom (2 hingga 6 titik singgah).
2. **Estafet Paket Fisik & Stempel Kriptografi (HMAC):** Paket benar-benar dikirim berantai antar-server Go di berbagai benua. Setiap node mencatat `arrived_at`, `hop_latency_ms`, cuaca lokal, lalu menandatangani stempel dengan `HMAC-SHA256` agar keaslian persinggahan dapat diverifikasi.
3. **Visualisasi Peta Kabel Bawah Laut *Real-Time*:** Peta interaktif berbasis WebGL (MapLibre GL / Globe.gl) dengan layer kabel bawah laut dunia (*TeleGeography GeoJSON*). Garis rute dan titik simpul menyala secara *live* lewat *Server-Sent Events (SSE)* saat setiap node melapor balik.
4. **Penerbitan & Ekspor Paspor Digital:** Setelah paket kembali, halaman paspor menampilkan stempel tiap kota, total jarak tempuh (km), total waktu tempuh (ms), rasio kecepatan terhadap kecepatan cahaya di serat optik (~200.000 km/detik), daftar kabel laut utama yang dilintasi, serta tombol **Unduh PNG** dan **Salin Tautan**.

#### Prioritas P1 (Lanjutan / *Nice-to-Have*)
1. **Mode "Oleh-Oleh Budaya":** Setiap persinggahan menambahkan catatan atmosfer singkat otomatis (misal: *"Melewati tengah malam hujan 9°C di Frankfurt"*).
2. **Buku Koleksi Paspor (Auth):** Halaman profil bagi pengguna terdaftar untuk mengoleksi cap negara/region yang sudah pernah disinggahi pesan mereka.
3. **Monitor Status Node Global:** Indikator *online/offline* dan rata-rata latensi terkini dari 6 region *relay*.

### 1.4 User Flow Utama
1. Pengguna membuka `/` dan melihat peta kabel bawah laut gelap yang interaktif beserta form "Loket Keberangkatan".
2. Pengguna menulis pesan, memilih paket wisata (misal: `SIN → FRA → GRU → NRT → SYD`), lalu menekan **Berangkatkan Paket**.
3. Frontend memanggil `POST /api/trips`, menerima `publicId`, lalu langsung membuka koneksi SSE ke `GET /api/trips/[publicId]/stream`.
4. Orchestrator mengirim payload JSON bertanda tangan ke *Relay Node* pertama. Node pertama mencap data, melapor ke Orchestrator via webhook internal, dan melempar paket ke node kedua—berulang hingga node terakhir melapor selesai.
5. Di layar pengguna, setiap laporan node langsung memicu animasi lintasan cahaya pada peta dan memunculkan kartu stempel satu per satu.
6. Saat status perjalanan menjadi `completed`, antarmuka menampilkan **Paspor Digital** utuh dengan opsi **Unduh Gambar (PNG)** atau buka tautan permanen `/passport/[publicId]`.

---

## 2. Arsitektur Sistem & Tech Stack

### 2.1 Pilihan Tech Stack

| Layer | Teknologi | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Frontend & Hub API** | **Next.js 15 (App Router, TypeScript)** | Satu repositori untuk UI, API Orchestrator, SSE streaming, dan SSR halaman paspor (bagus untuk *OpenGraph preview* saat link dibagikan). |
| **Visualisasi Peta** | **MapLibre GL JS** + **TeleGeography GeoJSON** | Open-source, gratis tanpa API key berbayar, performa tinggi merender ribuan garis kabel bawah laut. |
| **Styling & UI** | **Tailwind CSS + shadcn/ui** | Cepat membangun tema *dark maritime / passport stamp* yang presisi dan responsif. |
| **Ekspor PNG Paspor** | **html-to-image** (client) / **@vercel/og** (OG Card) | Render kartu paspor langsung ke PNG tajam dan menghasilkan pratinjau otomatis saat dibagikan ke WhatsApp/X. |
| **Relay Nodes (Multi-Region)** | **Go 1.23 (Standard Library `net/http`)** | Binary tunggal ~12 MB, konsumsi RAM di bawah 25 MB, tanpa *overhead* runtime berat sehingga pengukuran milidetik akurat dan murah di-*deploy* di 6 region. |
| **Database & Auth** | **PostgreSQL (Supabase) + Drizzle ORM** | Relasional kuat, *type-safe* penuh dengan TypeScript, mendukung RLS bawaan, dan gratis untuk skala MVP. |
| **Deployment** | **Vercel** (Next.js) + **Fly.io** (6 Region Go Nodes) | Fly.io memungkinkan deploy 1 Docker image ke banyak region (`sin`, `fra`, `gru`, `nrt`, `iad`, `syd`) dengan satu perintah dan skema *auto-stop/scale-to-zero* atau micro-VM hemat biaya. |

### 2.2 Diagram Alur Arsitektur

```text
+-------------------+       1. POST /api/trips        +---------------------------+
|                   | ------------------------------> |  Next.js Hub (Vercel)     |
|  Browser Client   | <============================== |  - API Orchestrator       |
|  (MapLibre + SSE) |   2. SSE Live Hop Events        |  - SSE Broadcaster        |
+-------------------+                                 |  - HMAC Verifier          |
                                                      +-------------+-------------+
                                                                    |
                                         +--------------------------+--------------------------+
                                         | 3. Save Trip/Stamps                                 | 4. Dispatch Hop 1
                                         v                                                     v
                               +-------------------+                          +-------------------------------+
                               | PostgreSQL        |                          | Go Relay Node #1 (e.g. SIN)   |
                               | (Supabase)        |                          | - Measure latency & weather   |
                               +-------------------+                          | - Sign HMAC-SHA256 stamp      |
                                         ^                                    +-------+---------------+-------+
                                         |                                            |               |
                                         |  5. POST /api/internal/stamps (async)      |               | 6. Forward Hop 2
                                         +--------------------------------------------+               v
                                                                                      +-------------------------------+
                                                                                      | Go Relay Node #2..N (FRA->NRT)|
                                                                                      | - Repeat until final hop      |
                                                                                      +-------------------------------+
```

### 2.3 Struktur Folder Proyek (Monorepo Ringan)

```text
packet-passport/
├── apps/
│   ├── web/                          # Next.js App Router (Frontend + Hub API)
│   │   ├── public/
│   │   │   └── data/
│   │   │       └── submarine-cables.geojson   # Subset kabel laut utama
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── page.tsx                   # Beranda + Peta & Loket Keberangkatan
│   │   │   │   ├── passport/[publicId]/
│   │   │   │   │   ├── page.tsx               # Halaman Paspor Publik
│   │   │   │   │   └── opengraph-image.tsx    # Dynamic OG Image Paspor
│   │   │   │   ├── collection/page.tsx        # Koleksi Paspor (Auth)
│   │   │   │   ├── nodes/page.tsx             # Monitor Kesehatan Node
│   │   │   │   └── api/
│   │   │   │       ├── routes/route.ts
│   │   │   │       ├── nodes/route.ts
│   │   │   │       ├── trips/
│   │   │   │       │   ├── route.ts           # POST buat trip
│   │   │   │       │   └── [publicId]/
│   │   │   │       │       ├── route.ts       # GET/PATCH/DELETE detail trip
│   │   │   │       │       └── stream/route.ts # GET SSE live tracking
│   │   │   │       ├── me/trips/route.ts      # GET koleksi user
│   │   │   │       └── internal/
│   │   │   │           └── stamps/route.ts    # POST webhook dari Go Relay
│   │   │   ├── components/
│   │   │   │   ├── map/CableMap.tsx
│   │   │   │   ├── trip/TicketForm.tsx
│   │   │   │   └── passport/PassportBooklet.tsx
│   │   │   ├── db/
│   │   │   │   ├── index.ts                   # Koneksi Drizzle + Supabase
│   │   │   │   ├── schema.ts                  # Definisi tabel SQL
│   │   │   │   └── seed.ts                    # Seed 6 relay nodes & preset rute
│   │   │   └── lib/
│   │   │       ├── hmac.ts                    # Sign & verify stempel node
│   │   │       ├── geo.ts                     # Haversine & mapping kabel laut
│   │   │       └── rate-limit.ts              # Rate limiting per IP/user
│   │   └── package.json
│   └── relay-node/                   # Layanan Go ringan (1 image untuk semua region)
│       ├── main.go                   # HTTP server, /hop, /health, HMAC & cuaca
│       ├── weather.go                # Fetch + cache Open-Meteo 15 menit
│       ├── Dockerfile                # Multi-stage scratch/alpine (<15 MB)
│       ├── fly.toml                  # Konfigurasi multi-region Fly.io
│       └── go.mod
├── .env.example
└── packet-passport-plan.md
```

---

## 3. Skema Database (PostgreSQL)

Konvensi penamaan: seluruh nama tabel dan kolom menggunakan `snake_case`.

### 3.1 Tabel `profiles`
Menyimpan metadata tambahan pengguna terdaftar yang terhubung ke `auth.users` Supabase.

| Kolom | Tipe Data | Constraint | Default | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK`, `FK → auth.users(id)` | — | Sinkron dengan Supabase Auth |
| `display_name` | `varchar(60)` | `NOT NULL` | `'Traveler'` | Nama tercetak di sampul paspor |
| `role` | `varchar(16)` | `NOT NULL` | `'user'` | `'user'` atau `'admin'` |
| `created_at` | `timestamptz` | `NOT NULL` | `now()` | Waktu pendaftaran |

### 3.2 Tabel `relay_nodes`
Daftar simpul server fisik di berbagai benua.

| Kolom | Tipe Data | Constraint | Default | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `code` | `varchar(8)` | `PK` | — | Kode IATA/region (misal: `'SIN'`, `'FRA'`, `'GRU'`, `'NRT'`, `'IAD'`, `'SYD'`) |
| `city` | `varchar(64)` | `NOT NULL` | — | Nama kota (misal: `'Singapore'`, `'Frankfurt'`) |
| `country_code` | `char(2)` | `NOT NULL` | — | Kode ISO-2 (misal: `'SG'`, `'DE'`) |
| `continent` | `varchar(32)` | `NOT NULL` | — | Nama benua |
| `latitude` | `double precision` | `NOT NULL` | — | Koordinat lintang untuk peta & jarak |
| `longitude` | `double precision` | `NOT NULL` | — | Koordinat bujur untuk peta & jarak |
| `endpoint_url` | `text` | `NOT NULL` | — | URL internal endpoint `/hop` milik node |
| `renewable_energy_pct` | `smallint` | `NOT NULL` | `0` | Estimasi % energi hijau grid lokal (0–100) |
| `is_active` | `boolean` | `NOT NULL` | `true` | Status ketersediaan node |
| `last_heartbeat_at` | `timestamptz` | `NULL` | `NULL` | Waktu cek kesehatan terakhir |

### 3.3 Tabel `route_presets`
Paket wisata kabel bawah laut siap pilih di halaman utama.

| Kolom | Tipe Data | Constraint | Default | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `serial` | `PK` | auto | ID preset |
| `slug` | `varchar(64)` | `UNIQUE`, `NOT NULL` | — | Misal: `'ring-of-fire'` |
| `title` | `varchar(100)` | `NOT NULL` | — | Misal: `'Tur Lingkar Api Pasifik'` |
| `description` | `text` | `NOT NULL` | — | Deskripsi singkat tema perjalanan |
| `node_codes` | `varchar(8)[]` | `NOT NULL` | — | Urutan kode node (misal: `['SIN','NRT','IAD','GRU','SYD']`) |
| `estimated_km` | `integer` | `NOT NULL` | `0` | Estimasi jarak total |
| `is_featured` | `boolean` | `NOT NULL` | `true` | Tampil di beranda |

### 3.4 Tabel `trips`
Catatan utama satu perjalanan paket wisata (1 perjalanan = 1 paspor digital).

| Kolom | Tipe Data | Constraint | Default | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PK` | `gen_random_uuid()` | ID internal |
| `public_id` | `varchar(16)` | `UNIQUE`, `NOT NULL` | — | ID pendek ramah URL (NanoID, misal: `'pp_8xK2mN9q'`) |
| `user_id` | `uuid` | `FK → profiles(id)`, `NULL` | `NULL` | `NULL` jika dikirim oleh Guest |
| `preset_id` | `integer` | `FK → route_presets(id)`, `NULL` | `NULL` | `NULL` jika rute custom |
| `sender_label` | `varchar(40)` | `NOT NULL` | `'Anonymous'` | Nama pengirim di paspor |
| `message_text` | `varchar(280)` | `NOT NULL` | — | Kalimat yang diberangkatkan |
| `cultural_souvenir` | `boolean` | `NOT NULL` | `true` | Aktifkan catatan puitis cuaca/waktu lokal |
| `planned_route` | `varchar(8)[]` | `NOT NULL` | — | Daftar kode node sesuai urutan |
| `status` | `varchar(16)` | `NOT NULL` | `'in_transit'` | `'in_transit'`, `'completed'`, `'partial_failed'` |
| `visibility` | `varchar(16)` | `NOT NULL` | `'unlisted'` | `'public'` atau `'unlisted'` |
| `total_distance_km` | `integer` | `NOT NULL` | `0` | Akumulasi jarak tempuh antar-hop |
| `total_latency_ms` | `integer` | `NOT NULL` | `0` | Total waktu tempuh seluruh estafet |
| `dispatched_at` | `timestamptz` | `NOT NULL` | `now()` | Waktu keberangkatan |
| `completed_at` | `timestamptz` | `NULL` | `NULL` | Waktu kembali ke Hub |

### 3.5 Tabel `trip_stamps`
Stempel resmi yang dibubuhkan oleh setiap *relay node* saat paket singgah.

| Kolom | Tipe Data | Constraint | Default | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `bigserial` | `PK` | auto | ID stempel |
| `trip_id` | `uuid` | `FK → trips(id) ON DELETE CASCADE`, `NOT NULL` | — | Referensi ke perjalanan |
| `hop_index` | `smallint` | `NOT NULL` | — | Urutan persinggahan (dimulai dari `1`) |
| `node_code` | `varchar(8)` | `FK → relay_nodes(code)`, `NOT NULL` | — | Node yang memberi cap |
| `arrived_at` | `timestamptz` | `NOT NULL` | — | Timestamp kedatangan di node |
| `hop_latency_ms` | `integer` | `NOT NULL` | `0` | Waktu tempuh dari node sebelumnya |
| `segment_distance_km` | `integer` | `NOT NULL` | `0` | Jarak kabel estimasi dari titik sebelumnya |
| `cable_name` | `varchar(100)` | `NULL` | `NULL` | Nama kabel laut utama segmen tersebut (misal: `'SEA-ME-WE 6'`) |
| `local_temp_c` | `real` | `NULL` | `NULL` | Suhu udara kota data center (°C) |
| `weather_condition` | `varchar(48)` | `NULL` | `NULL` | Kondisi cuaca singkat (misal: `'Light Rain'`) |
| `local_time_iso` | `varchar(40)` | `NOT NULL` | — | Jam lokal di zona waktu node |
| `souvenir_note` | `varchar(160)` | `NULL` | `NULL` | Kalimat oleh-oleh budaya (jika diaktifkan) |
| `hmac_signature` | `varchar(64)` | `NOT NULL` | — | Bukti kriptografi `HMAC-SHA256` stempel asli |

### 3.6 Relasi Antar Tabel
* `profiles` **1-to-N** `trips` (satu pengguna dapat memiliki banyak paspor; guest memiliki `user_id = NULL`).
* `route_presets` **1-to-N** `trips` (satu preset dapat dipakai banyak perjalanan).
* `trips` **1-to-N** `trip_stamps` (satu perjalanan memiliki 2 hingga 6 stempel berurutan; penghapusan trip otomatis menghapus seluruh stempel via `ON DELETE CASCADE`).
* `relay_nodes` **1-to-N** `trip_stamps` (satu simpul negara membubuhkan banyak stempel untuk berbagai perjalanan).

### 3.7 Indexing & Row Level Security (RLS)
* **Unique Composite Index:** `UNIQUE (trip_id, hop_index)` pada `trip_stamps` untuk mencegah duplikasi cap jika terjadi *retry* jaringan.
* **Index Pencarian Cepat:**
  * `idx_trips_public_id` pada `trips(public_id)` untuk akses halaman paspor instan.
  * `idx_trips_user_created` pada `trips(user_id, dispatched_at DESC)` untuk halaman koleksi.
* **Aturan RLS (Supabase):**
  * `relay_nodes` & `route_presets`: `SELECT` publik; `INSERT/UPDATE/DELETE` khusus `role = 'admin'`.
  * `trips` & `trip_stamps`: `SELECT` diizinkan bagi siapa saja yang mengetahui `public_id` (atau pemiliknya); `UPDATE/DELETE` pada `trips` hanya diizinkan jika `auth.uid() = user_id`.
  * Penulisan stempel ke `trip_stamps` dilakukan sepenuhnya oleh Hub Next.js menggunakan *service role key* setelah memverifikasi header `X-Relay-Signature`.

---

## 4. Desain API / Endpoint & Halaman

Konvensi penamaan: seluruh payload JSON request/response menggunakan `camelCase`.

### 4.1 Daftar Halaman Utama

| Route Path | Akses | Fungsi Halaman |
| :--- | :--- | :--- |
| `/` | Publik | Halaman utama: peta kabel bawah laut interaktif, pilihan paket wisata atau rute custom, loket kirim pesan, dan live tracking estafet. |
| `/passport/[publicId]` | Publik | Halaman permanen Paspor Digital berisi seluruh stempel, odometer cahaya, jalur peta beku, verifikasi HMAC, dan tombol unduh PNG. |
| `/nodes` | Publik | Papan status jaringan global: menampilkan daftar 6 region, lokasi geografis, % energi terbarukan, dan status *online/offline*. |
| `/collection` | Auth | Buku koleksi paspor milik pengguna yang login, ringkasan total kilometer lintas benua, pengaturan privasi, dan hapus paspor. |
| `/login` | Publik | Halaman masuk opsional (Magic Link / OAuth GitHub & Google via Supabase Auth). |

### 4.2 Endpoint Hub API (Next.js)

| Method | Path | Akses | Payload Request Utama | Response Utama (`200`/`201`) |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/routes` | Publik | — | `{ presets: [{ id, slug, title, description, nodeCodes, estimatedKm }] }` |
| `GET` | `/api/nodes` | Publik | — | `{ nodes: [{ code, city, countryCode, latitude, longitude, renewableEnergyPct, isActive, lastHeartbeatAt }] }` |
| `POST` | `/api/trips` | Publik / Auth | `{ messageText, senderLabel, nodeCodes, presetId?, culturalSouvenir }` | `{ tripId, publicId, status: "in_transit", streamUrl }` |
| `GET` | `/api/trips/[publicId]` | Publik | — | `{ trip: { publicId, senderLabel, messageText, status, totalDistanceKm, totalLatencyMs, ... }, stamps: [...] }` |
| `GET` | `/api/trips/[publicId]/stream` | Publik | — | `text/event-stream` memancarkan event `stamp_received`, `trip_completed`, atau `trip_timeout`. |
| `PATCH` | `/api/trips/[publicId]` | Auth (Owner) | `{ visibility: "public" \| "unlisted" }` | `{ publicId, visibility }` |
| `DELETE` | `/api/trips/[publicId]` | Auth (Owner) | — | `{ deleted: true, publicId }` |
| `GET` | `/api/me/trips` | Auth | Query: `?limit=20&offset=0` | `{ trips: [...], stats: { totalKm, countriesVisited, totalTrips } }` |
| `POST` | `/api/internal/stamps` | Internal (HMAC) | `{ tripId, hopIndex, nodeCode, arrivedAt, hopLatencyMs, localTempC, weatherCondition, localTimeIso, hmacSignature }` | `{ recorded: true, isFinalHop: boolean }` |

### 4.3 Endpoint Layanan Relay Node (Go)

| Method | Path | Akses | Payload Request Utama | Response Utama |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/hop` | Internal (HMAC) | `{ tripId, callbackUrl, remainingNodes: ["FRA","GRU"], hopIndex: 1, prevSentAtUnixMs, hmacToken }` | `202 Accepted` `{ accepted: true, nodeCode: "SIN" }` (langsung memproses stempel, kirim callback async, dan teruskan ke node berikutnya) |
| `GET` | `/health` | Publik | — | `200 OK` `{ nodeCode, status: "ok", uptimeSec, cachedTempC }` |

---

## 5. Roadmap Fase Pengerjaan (Siap Coding)

### Fase 1: Setup & Fondasi
- [ ] Inisialisasi monorepo dengan folder `apps/web` (Next.js 15 TypeScript + Tailwind CSS + shadcn/ui) dan `apps/relay-node` (Go 1.23 module).
- [ ] Siapkan proyek Supabase, buat file `.env.local` dan `.env.example` (`DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RELAY_SHARED_SECRET`).
- [ ] Pasang Drizzle ORM di `apps/web`, hubungkan ke PostgreSQL Supabase, dan verifikasi koneksi.
- [ ] Siapkan autentikasi dasar Supabase (Login Magic Link / OAuth + middleware sesi opsional untuk `/collection`).
- [ ] Unduh dan bersihkan dataset publik GeoJSON kabel bawah laut (TeleGeography) lalu simpan ke `apps/web/public/data/submarine-cables.geojson` (optimasi ukuran di bawah 1,5 MB).

### Fase 2: Core Backend, Relay Nodes & Database
- [ ] Implementasikan seluruh tabel (`profiles`, `relay_nodes`, `route_presets`, `trips`, `trip_stamps`), index, dan kebijakan RLS di `src/db/schema.ts`, lalu jalankan migrasi.
- [ ] Buat skrip `src/db/seed.ts` untuk mengisi 6 node awal (`SIN`, `FRA`, `GRU`, `NRT`, `IAD`, `SYD`) beserta koordinat, % energi terbarukan, dan 3 preset rute wisata.
- [ ] Bangun layanan Go di `apps/relay-node`:
  - [ ] Endpoint `GET /health` dan `POST /hop` dengan validasi `RELAY_SHARED_SECRET`.
  - [ ] Modul `weather.go` untuk mengambil suhu & kondisi cuaca dari Open-Meteo dengan *in-memory cache* 15 menit.
  - [ ] Pembuatan tanda tangan `HMAC-SHA256` per stempel, pengiriman *callback* ke `/api/internal/stamps`, dan penerusan HTTP ke node berikutnya di `remainingNodes`.
- [ ] Bangun endpoint Hub di `apps/web`: `GET /api/routes`, `GET /api/nodes`, `POST /api/trips`, `POST /api/internal/stamps`, `GET /api/trips/[publicId]`, dan `GET /api/trips/[publicId]/stream` (SSE).
- [ ] Implementasikan utilitas `src/lib/geo.ts` (kalkulasi jarak Haversine + faktor koreksi kabel laut 1.25x, pemetaan nama kabel laut utama antar-pasangan region, dan generator catatan oleh-oleh budaya).
- [ ] Uji alur estafet lokal dengan menjalankan 3 instance Go Relay di port berbeda (`:8081`, `:8082`, `:8083`) dan memastikan stempel tersimpan berurutan di database.

### Fase 3: Core Frontend & Integrasi
- [ ] Bangun komponen `CableMap.tsx` menggunakan MapLibre GL JS dengan tema gelap, layer garis kabel bawah laut, penanda 6 simpul kota, dan animasi garis cahaya progresif saat hop tiba.
- [ ] Bangun komponen `TicketForm.tsx` untuk memilih rute preset atau klik-peta rute custom (2–6 simpul), input pesan (maksimal 280 karakter dengan penghitung sisa karakter), toggle oleh-oleh budaya, dan validasi Zod.
- [ ] Hubungkan tombol **Berangkatkan Paket** ke `POST /api/trips` lalu berlangganan SSE (`/api/trips/[publicId]/stream`) agar peta dan panel log perjalanan menyala *real-time*.
- [ ] Bangun komponen `PassportBooklet.tsx` pada halaman `/passport/[publicId]` berisi sampul paspor, stempel grafis SVG unik per kota, odometer jarak vs kecepatan cahaya, ringkasan cuaca & energi hijau, serta badge **"Stempel Terverifikasi HMAC"**.
- [ ] Tambahkan fitur ekspor gambar paspor PNG (`html-to-image`), tombol salin tautan, dan dynamic OpenGraph image (`opengraph-image.tsx`).
- [ ] Bangun halaman `/nodes` (status live 6 region) dan `/collection` (riwayat paspor & pengaturan privasi untuk pengguna login).

### Fase 4: Polish, Keamanan & Testing
- [ ] Tambahkan *rate limiting* di `POST /api/trips` (5 paket/jam untuk Guest, 20 paket/jam untuk User) serta sanitasi XSS/profanity ringan pada `messageText` dan `senderLabel`.
- [ ] Tangani skenario kegagalan jaringan secara anggun: jika satu *relay node* tidak merespons dalam 4 detik, lewati node tersebut atau tandai perjalanan sebagai `partial_failed` agar pengguna tetap mendapatkan paspor parsial tanpa layar macet.
- [ ] Tambahkan *loading states*, animasi transisi sampul paspor, dan pastikan tampilan peta + loket nyaman dipakai di layar mobile maupun desktop.
- [ ] Jalankan pengujian end-to-end (Playwright/Vitest) untuk: validasi HMAC gagal ditolak (`401`), estafet 4 hop lengkap hingga status `completed`, serta akses privasi `DELETE /api/trips/[publicId]`.

### Fase 5: Deployment & Handover
- [ ] Buat `Dockerfile` multi-stage untuk `apps/relay-node` (target ukuran image kurang dari 15 MB) dan *deploy* ke 6 region Fly.io (`sin`, `fra`, `gru`, `nrt`, `iad`, `syd`) dengan URL khusus per region.
- [ ] Perbarui kolom `endpoint_url` di tabel `relay_nodes` produksi dengan URL aktual masing-masing mesin Fly.io.
- [ ] Deploy `apps/web` ke Vercel, konfigurasi seluruh environment variable produksi, dan verifikasi koneksi SSE tidak terpotong batas *timeout* serverless.
- [ ] Aktifkan cron ping ringan tiap 10 menit ke `/health` masing-masing node untuk memperbarui `last_heartbeat_at` dan `is_active` secara otomatis.
- [ ] Lakukan uji coba pengiriman pesan lintas benua sungguhan dari Indonesia, cek hasil stempel PNG dan pratinjau link di media sosial.