# Penjaga Perlintasan Kereta

Game simulator 3D petugas penjaga perlintasan sebidang (PJL) Indonesia.
Kamu bertugas di JPL 147 pada dinas pagi: 3 kereta — angkat telepon PPKA →
sirene → tutup palang → keluar awasi + semboyan → buka palang → catat buku
dinas. Kereta pertama dipandu petunjuk langkah (tutorial); setelah itu
petunjuk hilang dan dinas bebas, tombol ? menampilkannya lagi sesaat.
Main landscape (layar samping).

Main: https://penjaga-perlintasan-kereta.pages.dev/

## Menjalankan

```bash
npm install
npm run dev     # pengembangan
npm run build   # hasil di dist/
```

## Struktur

- `src/main.js` — titik masuk, event, loop
- `src/game/` — state, kereta & alur tugas, kendaraan, aksi, update
- `src/world/` — adegan 3D Three.js dan renderer
- `src/controls/` — gerak pemain first-person + joystick
- `src/audio/` — suara sintesis (genta, suling S.35, peluit, sirene)
- `src/ui/` — HUD, jadwal, hasil, util DOM
- `public/_headers` — header Cloudflare Pages

Deploy: isi `dist/` ke Cloudflare Pages.
