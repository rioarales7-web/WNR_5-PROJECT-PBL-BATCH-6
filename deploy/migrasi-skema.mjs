// Menyamakan struktur database lama dengan yang dipakai kode aplikasi.
// Aman untuk TiDB dan MySQL: kolom ENUM hanya DITAMBAH nilainya (tidak diubah tipe),
// lalu data lama dipetakan ke nilai baru. Aman dijalankan berulang.
//
//   node deploy/migrasi-skema.mjs             -> hanya menampilkan rencana (tidak mengubah apa pun)
//   node deploy/migrasi-skema.mjs --terapkan  -> menjalankan perubahan
//
// Membaca koneksi dari .env di folder root proyek. BUAT CADANGAN sebelum memakai --terapkan.
import { pathToFileURL } from 'node:url';

export async function migrasi(q, terapkan, log = console.log) {
  let jumlah = 0;

  const kolom = async (tabel, nama) => {
    const rows = await q(
      `SELECT column_type AS tipe, data_type AS dasar, character_maximum_length AS panjang,
              is_nullable AS bolehnull
       FROM information_schema.columns
       WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?`,
      [tabel, nama]
    );
    return rows[0] || null;
  };

  const hitung = async (sql) => Number((await q(sql))[0]?.n || 0);

  const jalan = async (judul, sql, boleh = false) => {
    jumlah += 1;
    log(`${terapkan ? 'JALAN  ' : 'RENCANA'}: ${judul}`);
    if (!terapkan) return;
    try {
      await q(sql);
    } catch (err) {
      if (!boleh) throw err;
      log(`  DILEWATI (database menolak: ${err.sqlMessage || err.message})`);
    }
  };

  // Tambah nilai ENUM baru di belakang, lalu petakan data lama. Nilai lama tetap ada di ENUM.
  async function tambahEnum(tabel, nama, nilaiBaru, bawaan, pemetaan) {
    const k = await kolom(tabel, nama);
    if (!k) return;
    const ada = [...k.tipe.matchAll(/'((?:[^']|'')*)'/g)].map((m) => m[1].replace(/''/g, "'"));
    const kurang = nilaiBaru.filter((n) => !ada.includes(n));
    if (kurang.length > 0) {
      const daftar = [...ada, ...kurang].map((n) => `'${n.replace(/'/g, "''")}'`).join(',');
      const nul = k.bolehnull === 'NO' ? 'NOT NULL' : 'NULL';
      const def = bawaan ? ` DEFAULT '${bawaan}'` : '';
      await jalan(
        `${tabel}.${nama}: tambah nilai ${kurang.join(', ')}`,
        `ALTER TABLE ${tabel} MODIFY ${nama} ENUM(${daftar}) ${nul}${def}`
      );
    }
    if (pemetaan.perlu && (await hitung(pemetaan.perlu)) > 0) {
      for (const [judul, sql] of pemetaan.langkah) await jalan(`${tabel}.${nama}: ${judul}`, sql);
    }
  }

  async function lebarkan(tabel, nama, minimal, ddl) {
    const k = await kolom(tabel, nama);
    if (k && k.dasar === 'varchar' && Number(k.panjang) < minimal) {
      await jalan(`${tabel}.${nama}: perlebar ke ${minimal}`, `ALTER TABLE ${tabel} MODIFY ${nama} ${ddl}`);
    }
  }

  // 1. detail_order: kolom yang diminta kode
  if (!(await kolom('detail_order', 'nama_komoditas_snapshot'))) {
    await jalan('detail_order: tambah nama_komoditas_snapshot', "ALTER TABLE detail_order ADD COLUMN nama_komoditas_snapshot VARCHAR(160) NOT NULL DEFAULT ''");
    await jalan('detail_order: isi nama_komoditas_snapshot dari produk', 'UPDATE detail_order d JOIN produk_komoditas p ON p.produk_id = d.produk_id SET d.nama_komoditas_snapshot = p.nama_komoditas');
  }
  if (!(await kolom('detail_order', 'satuan'))) {
    await jalan('detail_order: tambah satuan', "ALTER TABLE detail_order ADD COLUMN satuan VARCHAR(30) NOT NULL DEFAULT 'kg'");
    await jalan('detail_order: isi satuan dari produk', 'UPDATE detail_order d JOIN produk_komoditas p ON p.produk_id = d.produk_id SET d.satuan = p.satuan');
  }

  // 2. pembayaran: kolom baru
  if (!(await kolom('pembayaran', 'bukti_transfer'))) {
    await jalan('pembayaran: tambah bukti_transfer', 'ALTER TABLE pembayaran ADD COLUMN bukti_transfer VARCHAR(255) NULL');
  }
  if (!(await kolom('pembayaran', 'batas_waktu_bayar'))) {
    await jalan('pembayaran: tambah batas_waktu_bayar', 'ALTER TABLE pembayaran ADD COLUMN batas_waktu_bayar DATETIME NULL');
  }

  // 3. Kolom ENUM: kode memakai nilai baru
  await tambahEnum('order_transaksi', 'tipe_pasar', ['Lokal', 'Ekspor'], null, {
    perlu: "SELECT COUNT(*) AS n FROM order_transaksi WHERE tipe_pasar IN ('Lokal_PT','Ekspor_Internasional')",
    langkah: [['petakan Lokal_PT/Ekspor_Internasional', "UPDATE order_transaksi SET tipe_pasar = CASE tipe_pasar WHEN 'Lokal_PT' THEN 'Lokal' WHEN 'Ekspor_Internasional' THEN 'Ekspor' ELSE tipe_pasar END WHERE tipe_pasar IN ('Lokal_PT','Ekspor_Internasional')"]],
  });

  await tambahEnum('pembayaran', 'status_pembayaran', ['Menunggu'], 'Menunggu', {
    perlu: "SELECT COUNT(*) AS n FROM pembayaran WHERE status_pembayaran IN ('Menunggu_Pembayaran','Menunggu_Dokumen_BL') OR status_pembayaran IS NULL",
    langkah: [['petakan status lama ke Menunggu', "UPDATE pembayaran SET status_pembayaran = 'Menunggu' WHERE status_pembayaran IN ('Menunggu_Pembayaran','Menunggu_Dokumen_BL') OR status_pembayaran IS NULL"]],
  });

  await tambahEnum('profil_perusahaan', 'tipe_entitas', ['PT_Lokal', 'Importir_Internasional', 'Kelompok_Produsen', 'Perorangan'], null, {
    perlu: "SELECT COUNT(*) AS n FROM profil_perusahaan WHERE tipe_entitas IN ('PT Lokal (B2B)','Importir Internasional') OR tipe_entitas IS NULL",
    langkah: [
      ['petakan berdasarkan peran pengguna', "UPDATE profil_perusahaan p JOIN users u ON u.user_id = p.user_id SET p.tipe_entitas = CASE u.role_user WHEN 'Buyer_PT_Lokal' THEN 'PT_Lokal' WHEN 'Buyer_Internasional' THEN 'Importir_Internasional' WHEN 'Admin' THEN 'Perorangan' ELSE 'Kelompok_Produsen' END WHERE p.tipe_entitas IN ('PT Lokal (B2B)','Importir Internasional') OR p.tipe_entitas IS NULL"],
      ['petakan sisa tanpa pengguna', "UPDATE profil_perusahaan SET tipe_entitas = CASE tipe_entitas WHEN 'PT Lokal (B2B)' THEN 'PT_Lokal' WHEN 'Importir Internasional' THEN 'Importir_Internasional' ELSE 'Perorangan' END WHERE tipe_entitas IN ('PT Lokal (B2B)','Importir Internasional') OR tipe_entitas IS NULL"],
    ],
  });

  await tambahEnum('profil_perusahaan', 'status_verifikasi_legal', ['Menunggu'], 'Menunggu', {
    perlu: "SELECT COUNT(*) AS n FROM profil_perusahaan WHERE status_verifikasi_legal = 'Dalam Review' OR status_verifikasi_legal IS NULL",
    langkah: [['petakan Dalam Review -> Menunggu', "UPDATE profil_perusahaan SET status_verifikasi_legal = 'Menunggu' WHERE status_verifikasi_legal = 'Dalam Review' OR status_verifikasi_legal IS NULL"]],
  });

  // 4. Perlebar kolom teks yang bisa diisi panjang oleh pengguna
  await lebarkan('pembayaran', 'bank_pengirim_tujuan', 140, 'VARCHAR(140) NOT NULL');
  await lebarkan('pengiriman_ekspor', 'pelabuhan_asal', 140, 'VARCHAR(140) NOT NULL');
  await lebarkan('pengiriman_ekspor', 'pelabuhan_tujuan', 200, 'VARCHAR(200) NOT NULL');

  // 5. Kuantitas/stok desimal. Boleh dilewati jika database menolak; aplikasi tetap jalan (dibulatkan).
  const kuantitas = await kolom('detail_order', 'kuantitas');
  if (kuantitas && kuantitas.dasar !== 'decimal') {
    await jalan('detail_order.kuantitas: INT -> DECIMAL(12,2)', 'ALTER TABLE detail_order MODIFY kuantitas DECIMAL(12,2) NOT NULL', true);
  }
  const stok = await kolom('produk_komoditas', 'stok_tersedia');
  if (stok && stok.dasar !== 'decimal') {
    await jalan('produk_komoditas.stok_tersedia: INT -> DECIMAL(12,2)', 'ALTER TABLE produk_komoditas MODIFY stok_tersedia DECIMAL(12,2) NOT NULL DEFAULT 0', true);
  }

  log(
    jumlah === 0
      ? 'Struktur database sudah sesuai. Tidak ada yang perlu diubah.'
      : terapkan
        ? `Selesai: ${jumlah} langkah dijalankan.`
        : `${jumlah} langkah direncanakan. Belum ada yang diubah; jalankan lagi dengan --terapkan.`
  );
  return jumlah;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { pool } = await import('../server/src/config/database.js');
  const { env } = await import('../server/src/config/env.js');
  const terapkan = process.argv.includes('--terapkan');
  console.log(`Database: ${env.db.database} di ${env.db.host}${terapkan ? '' : '  (mode rencana)'}`);
  try {
    await migrasi(async (sql, params = []) => (await pool.query(sql, params))[0], terapkan);
  } catch (err) {
    console.error('GAGAL:', err.code || '', err.sqlMessage || err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
