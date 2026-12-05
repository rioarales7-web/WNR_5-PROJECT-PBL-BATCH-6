import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { query } from '../config/database.js';
import { AppError } from '../utils/kesalahan.js';

const AWALAN_UNGGAHAN = '/uploads/produk/';

function validasiId(nilai) {
  const id = Number(nilai);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('ID produk tidak valid.', 400);
  }
  return id;
}

async function ambilProdukBerizin(produkId, pengguna) {
  const rows = await query('SELECT * FROM produk_komoditas WHERE produk_id = ? LIMIT 1', [
    produkId,
  ]);
  if (rows.length === 0) {
    throw new AppError('Produk tidak ditemukan.', 404);
  }
  const produk = rows[0];
  if (pengguna.role_user !== 'Admin' && produk.produsen_id !== pengguna.user_id) {
    throw new AppError('Anda tidak berhak menghapus produk milik produsen lain.', 403);
  }
  return produk;
}

async function hapusBerkasUnggahan(gambar, produkId) {
  if (!gambar || !gambar.startsWith(AWALAN_UNGGAHAN)) return false;

  const dipakaiLain = await query(
    'SELECT COUNT(*) AS jumlah FROM produk_komoditas WHERE gambar = ? AND produk_id <> ?',
    [gambar, produkId]
  );
  if (Number(dipakaiLain[0]?.jumlah || 0) > 0) return false;

  const berkas = path.join(env.rootDir, 'uploads', 'produk', path.basename(gambar));
  try {
    await fs.promises.unlink(berkas);
    return true;
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error('Gagal menghapus berkas foto:', err.message);
    }
    return false;
  }
}

export async function hapusFotoProduk(req, res, next) {
  try {
    const produkId = validasiId(req.params.id);
    const produk = await ambilProdukBerizin(produkId, req.pengguna);

    if (!produk.gambar || !produk.gambar.startsWith(AWALAN_UNGGAHAN)) {
      throw new AppError('Produk ini tidak memiliki foto unggahan yang bisa dihapus.', 400);
    }

    await query("UPDATE produk_komoditas SET gambar = '' WHERE produk_id = ?", [produkId]);
    await hapusBerkasUnggahan(produk.gambar, produkId);

    await query('INSERT INTO log_aktivitas (user_id, aksi) VALUES (?, ?)', [
      req.pengguna.user_id,
      `Menghapus foto produk #${produkId}`,
    ]);

    return res.json({ sukses: true, pesan: 'Foto produk berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
}

export async function hapusProduk(req, res, next) {
  try {
    const produkId = validasiId(req.params.id);
    const produk = await ambilProdukBerizin(produkId, req.pengguna);

    const dipesan = await query(
      'SELECT COUNT(*) AS jumlah FROM detail_order WHERE produk_id = ?',
      [produkId]
    );
    let permanen = Number(dipesan[0]?.jumlah || 0) === 0;

    if (permanen) {
      try {
        await query('DELETE FROM produk_komoditas WHERE produk_id = ?', [produkId]);
      } catch (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451) {
          permanen = false;
        } else {
          throw err;
        }
      }
    }

    if (permanen) {
      await hapusBerkasUnggahan(produk.gambar, produkId);
    } else {
      await query("UPDATE produk_komoditas SET status_produk = 'Nonaktif' WHERE produk_id = ?", [
        produkId,
      ]);
    }

    await query('INSERT INTO log_aktivitas (user_id, aksi) VALUES (?, ?)', [
      req.pengguna.user_id,
      permanen
        ? `Menghapus permanen produk #${produkId}`
        : `Menonaktifkan produk #${produkId}`,
    ]);

    return res.json({
      sukses: true,
      permanen,
      pesan: permanen
        ? 'Produk berhasil dihapus.'
        : 'Produk sudah pernah dipesan, jadi dinonaktifkan dan tidak tampil lagi di katalog.',
    });
  } catch (err) {
    return next(err);
  }
}
