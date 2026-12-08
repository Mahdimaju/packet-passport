# Packet Passport — Design System & UI/UX Specification (`design.md`)

## 1. Filosofi & Arah Visual

**Konsep Utama:** *Abyssal Telemetry meets Tactile Maritime Passport*

Packet Passport memadukan dua dunia visual yang kontras namun saling melengkapi:
1. **Dunia Bawah Laut & Telemetri (Layar Peta & Keberangkatan):** Gelap, tenang, dan presisi seperti ruang kendali kapal selam atau radar kabel serat optik di dasar samudra. Cahaya hanya muncul dari jalur kabel, titik kota, dan denyut paket data yang sedang melesat.
2. **Dunia Dokumen Fisik (Halaman Paspor Digital):** Hangat, bertekstur, dan penuh karakter seperti buku paspor imigrasi asli—lengkap dengan kertas berpola halus (*guilloché*), tinta stempel yang sedikit miring secara organik, dan nomor seri terverifikasi.

### Prinsip Desain
* **Rayakan Fisikalitas:** Jangan menyembunyikan jarak atau jeda waktu. Tampilkan angka milidetik (`ms`), kilometer (`km`), koordinat geografis, dan suhu cuaca sebagai elemen estetika utama.
* **Kepuasan Taktil:** Setiap kali *relay node* melapor balik via SSE, pengguna harus merasakan momen "cap stempel" yang nyata melalui animasi singkat dan perubahan warna di peta.
* **Fokus Tanpa Gangguan:** Peta kabel bawah laut selalu menjadi panggung utama (*full-bleed canvas*), sedangkan formulir dan panel kontrol melayang rapi (*floating glass panels*) agar tidak menutupi perjalanan cahaya.

---

## 2. Sistem Warna (Color Palette & Tokens)

Desain menggunakan dua mode warna yang berdampingan: **Abyssal Dark** untuk peta/antarmuka utama, dan **Passport Paper** khusus untuk objek buku paspor digital.

### 2.1 Abyssal Dark (UI Utama & Peta)

| Token | Hex | Kegunaan |
| :--- | :--- | :--- |
| `--bg-abyss` | `#050914` | Latar belakang utama & warna lautan dasar peta |
| `--bg-trench` | `#0B1221` | Permukaan panel melayang (*floating cards*) & daratan peta |
| `--bg-glass` | `rgba(11, 18, 33, 0.78)` | Panel transparan dengan `backdrop-filter: blur(16px)` |
| `--border-subtle` | `rgba(148, 163, 184, 0.16)` | Garis tepi panel, pemisah tipis, dan grid koordinat |
| `--text-primary` | `#F8FAFC` | Teks utama dan judul |
| `--text-secondary` | `#94A3B8` | Label, deskripsi, dan metadata pendukung |
| `--signal-cyan` | `#22D3EE` | Garis kabel laut aktif, denyut paket melesat, tombol utama |
| `--signal-amber` | `#F59E0B` | Status *in-transit*, indikator hop yang sedang dituju |
| `--signal-emerald` | `#10B981` | Status *online* node, indikator energi hijau, verifikasi HMAC valid |
| `--signal-coral` | `#F43F5E` | Error jaringan, node *offline*, atau *partial timeout* |

### 2.2 Passport Paper (Komponen Buku Paspor)

| Token | Hex | Kegunaan |
| :--- | :--- | :--- |
| `--paper-cream` | `#F6F1E7` | Warna dasar halaman dalam paspor (hangat, tidak silau) |
| `--paper-cover` | `#0F2942` | Sampul luar paspor (*Deep Maritime Navy*) |
| `--paper-gold` | `#D4AF37` | Aksen emboss emas pada sampul paspor & lambang kabel |
| `--ink-navy` | `#1E293B` | Teks utama di atas kertas paspor |
| `--stamp-crimson` | `#B91C1C` | Tinta stempel untuk region Asia-Pasifik (`SIN`, `NRT`, `SYD`) |
| `--stamp-indigo` | `#3730A3` | Tinta stempel untuk region Eropa (`FRA`) |
| `--stamp-teal` | `#0F766E` | Tinta stempel untuk region Amerika (`IAD`, `GRU`) |

---

## 3. Tipografi (Typography System)

Menggunakan tiga keluarga huruf dari Google Fonts yang memiliki peran tegas:

| Peran | Font Family | Weight | Kegunaan |
| :--- | :--- | :--- | :--- |
| **Display & Editorial** | **Space Grotesk** | `500`, `700` | Judul utama, nama paket wisata, nama kota besar, sampul paspor |
| **UI & Body** | **Inter** | `400`, `500`, `600` | Formulir input, deskripsi rute, tombol navigasi, pesan pengguna |
| **Telemetry & Stamps** | **JetBrains Mono** | `400`, `500`, `700` | Kode IATA (`SIN → FRA`), latensi (`142 ms`), jarak (`38.420 km`), koordinat, jam lokal, hash HMAC |

### Skala Tipografi
* **Hero / Cover Title:** `2rem` – `2.5rem` (`32px–40px`), *tracking* `-0.02em`.
* **Section Heading:** `1.25rem` (`20px`), `Space Grotesk Bold`.
* **Body Text:** `0.9375rem` (`15px`), `line-height: 1.6`.
* **Telemetry Micro-Label:** `0.75rem` (`12px`), `JetBrains Mono`, `uppercase`, *tracking* `+0.08em`.

---

## 4. Tata Letak & Wireframe Halaman Utama

### 4.1 Beranda & Loket Keberangkatan (`/`)
Layar penuh (`100dvh`) dengan peta kabel bawah laut sebagai latar belakang interaktif.

```text
+-------------------------------------------------------------------------+
| [Logo: PACKET PASSPORT]        [Nodes: 6/6 Online]   [Koleksi] [Masuk]  |
+-------------------------------------------------------------------------+
|                                                                         |
|  +-----------------------------+                                        |
|  | LOKET KEBERANGKATAN         |         * (FRA)                        |
|  |                             |        /       \                       |
|  | [ Pesanmu (max 280 char)  ] |   * (IAD)       \   * (NRT)            |
|  | [                         ] |      \           \ /                   |
|  |                             |       \           * (SIN)              |
|  | Paket Wisata:               |        \         /                     |
|  | (•) Lingkar Api Pasifik     |         * (GRU) * (SYD)                |
|  | ( ) Ekspedisi Trans-Atlantik|                                        |
|  | ( ) Rute Custom (Klik Peta) |     [Peta Kabel Bawah Laut WebGL]      |
|  |                             |                                        |
|  | Rute: SIN -> FRA -> GRU     |                                        |
|  | [x] Oleh-oleh budaya        |                                        |
|  |                             |                                        |
|  | [   BERANGKATKAN PAKET   ]  |  +----------------------------------+  |
|  +-----------------------------+  | LIVE TELEMETRY (Saat Berangkat)  |  |
|                                   | Hop 1: SIN (24ms) • 29°C Berawan |  |
|                                   | Hop 2: FRA (186ms) • 9°C Hujan   |  |
|                                   +----------------------------------+  |
+-------------------------------------------------------------------------+
```

* **Perilaku Mobile (`< 768px`):** Peta memenuhi 55% bagian atas layar, sedangkan *Loket Keberangkatan* berubah menjadi *bottom sheet* yang bisa ditarik naik/turun. Saat paket diberangkatkan, *bottom sheet* otomatis menciut agar pengguna bisa fokus menonton animasi cahaya di peta.

### 4.2 Halaman Paspor Digital (`/passport/[publicId]`)
Menampilkan buklet paspor terbuka (*open spread*) di tengah layar berlatar gelap, lengkap dengan bilah aksi di bagian atas/bawah.

```text
+-------------------------------------------------------------------------+
| <- Kirim Paket Baru       [ Verifikasi HMAC: VALID ]  [Unduh PNG] [Bagikan]
+-------------------------------------------------------------------------+
|                                                                         |
|   +-------------------------------+-------------------------------+     |
|   |  HALAMAN KIRI: DATA VOYAGE    |  HALAMAN KANAN: CAP IMIGRASI  |     |
|   |                               |                               |     |
|   |  PASPOR PAKET #PP-8XK2MN9Q    |   +---------+   +---------+   |     |
|   |  Pengirim: Budi               |   |  (SIN)  |   |  [FRA]  |   |     |
|   |  "Semoga hari ini tenang."    |   | 29°C SG |   |  9°C DE |   |     |
|   |                               |   |  24 ms  |   | 186 ms  |   |     |
|   |  [ Mini Peta Rute Beku ]      |   +---------+   +---------+   |     |
|   |                               |                               |     |
|   |  ODOMETER CAHAYA              |        +-----------+          |     |
|   |  Jarak   : 38.420 km          |        |  < GRU >  |          |     |
|   |  Waktu   : 612 ms             |        |  22°C BR  |          |     |
|   |  Cahaya  : 31.4% batas serat  |        |  210 ms   |          |     |
|   |  Kabel   : SEA-ME-WE 6, MAREA |        +-----------+          |     |
|   +-------------------------------+-------------------------------+     |
|                                                                         |
+-------------------------------------------------------------------------+
```

* **Perilaku Mobile:** Halaman kiri dan halaman kanan ditumpuk secara vertikal (*stacked*) dengan lipatan garis putus-putus horizontal di antara keduanya.

---

## 5. Spesifikasi Komponen Kunci

### 5.1 `CableMap.tsx` (Peta Kabel Bawah Laut)
* **Base Map:** Gaya peta vektor gelap minimalis tanpa label jalan/kota yang ramai. Hanya batas pantai samar (`#1E293B`) dan garis lintang/bujur halus (`opacity: 0.08`).
* **Layer Kabel Laut Statis:** Seluruh garis kabel dari `submarine-cables.geojson` dirender tipis (`1px`, warna `#38BDF8`, `opacity: 0.14`) agar menciptakan tekstur urat nadi dunia tanpa mengganggu mata.
* **Layer Rute Aktif:** Garis tebal (`2.5px`) berwarna `--signal-cyan` dengan efek *glow* lembut. Saat paket berpindah dari Node A ke Node B, sebuah titik cahaya (*pulse head*) bergerak sepanjang kurva *great-circle*.
* **Node Markers:** Lingkaran kecil (`10px`) dengan cincin luar berdenyut pelan saat aktif. Saat diklik pada mode *Custom Route*, node menyala terang dan menampilkan nomor urut (`1`, `2`, `3`...).

### 5.2 `PassportStamp.tsx` (Stempel Imigrasi SVG)
Agar terasa autentik dan layak dikoleksi, setiap region memiliki siluet bingkai stempel SVG yang berbeda:
* **Singapura (`SIN`) & Tokyo (`NRT`):** Lingkaran ganda bergerigi (*seal stamp*).
* **Frankfurt (`FRA`):** Persegi panjang sudut membulat (*Schengen border style*).
* **São Paulo (`GRU`) & Virginia (`IAD`):** Oktagon atau heksagon memanjang.
* **Sydney (`SYD`):** Oval maritim dengan ikon gelombang kecil.

**Detail Visual Stempel:**
* Diberi rotasi acak deterministik berdasarkan `publicId` (antara `-6deg` hingga `+6deg`) agar terlihat seperti dicap tangan manusia.
* Menggunakan *opacity* `0.88` dan `mix-blend-mode: multiply` di atas warna kertas `--paper-cream` sehingga tekstur kertas tetap tembus di balik tinta.
* Isi stempel: Kode IATA besar, tanggal & jam lokal, suhu cuaca (`29°C`), `hop_latency_ms`, dan 8 karakter awal *signature* HMAC.

### 5.3 `LightOdometer.tsx` (Komparasi Fisika Cahaya)
Menampilkan bar visual horizontal sederhana yang membandingkan kecepatan efektif perjalanan paket pengguna terhadap batas fisik kecepatan cahaya di dalam serat optik ($c_{\text{fiber}} \approx 200.000\text{ km/detik}$). Memberikan konteks edukatif singkat: *"Pesanmu menempuh 38.420 km dalam 0,61 detik—setara 0,95x keliling Khatulistiwa Bumi."*

---

## 6. Motion & Micro-Interactions

Semua animasi dirancang singkat, tajam, dan tidak memperlambat informasi:
1. **Dispatch Pulse:** Saat tombol **Berangkatkan Paket** ditekan, kartu form mengecil ke pinggir dalam `300ms` (`cubic-bezier(0.22, 1, 0.36, 1)`) dan kamera peta otomatis melakukan *zoom-to-bounds* mencakup seluruh rute yang dipilih.
2. **Stamp Impact:** Ketika event SSE `stamp_received` tiba, kartu stempel muncul dari skala `1.35` ke `1.0` dalam `180ms` dengan *spring easing*, seolah-olah stempel baru saja ditekan ke kertas.
3. **Passport Flip / Reveal:** Setelah hop terakhir selesai (`trip_completed`), muncul tombol menonjol **"Buka Paspor Digital"** yang mengarah ke `/passport/[publicId]` dengan transisi *fade-up* halus.

---

## 7. Aksesibilitas & Performa

* **Kontras Teks:** Seluruh kombinasi teks utama (`--text-primary` di atas `--bg-trench`, serta `--ink-navy` di atas `--paper-cream`) memenuhi standar kontras minimal **WCAG AA (≥ 4.5:1)**.
* **Reduced Motion:** Mematuhi media query `@media (prefers-reduced-motion: reduce)`—menonaktifkan animasi *pulse* peta dan *zoom* otomatis, langsung menampilkan garis rute dan stempel secara statis.
* **Kinerja Peta & Ekspor PNG:**
  * Dataset GeoJSON kabel laut disederhanakan (*topology simplification*) agar tetap lancar di GPU perangkat seluler.
  * Elemen yang akan diekspor via `html-to-image` dibungkus dalam container dengan lebar tetap saat proses *capture* agar hasil unduhan PNG selalu tajam (`pixelRatio: 2`) dan proporsional baik diunduh dari HP maupun desktop.