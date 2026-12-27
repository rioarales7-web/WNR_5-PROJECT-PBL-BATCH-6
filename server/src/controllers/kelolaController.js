import { query } from '../config/database.js';
import { AppError } from '../utils/kesalahan.js';

export async function daftarPengguna(_req, res, next) {
  try {
    const data = await query(
      'SELECT user_id, nama_lengkap, email, role_user, status_akun FROM users ORDER BY user_id'
    );
    res.json({ sukses: true, data });
  } catch (err) {
    next(err);
  }
}

export async function ubahStatusPengguna(req, res, next) {
  try {
    const id = Number(req.params.userId);
    const { status_akun: status } = req.body;
    if (!['Aktif', 'Nonaktif'].includes(status)) throw new AppError('Status tidak valid.', 400);
    if (id === req.pengguna.user_id) throw new AppError('Tidak bisa mengubah akun sendiri.', 400);
    await query('UPDATE users SET status_akun = ? WHERE user_id = ?', [status, id]);
    res.json({ sukses: true });
  } catch (err) {
    next(err);
  }
}

export async function daftarSemuaProduk(_req, res, next) {
  try {
    const data = await query(
      `SELECT p.produk_id, p.nama_komoditas, p.harga_idr, p.harga_usd, p.stok_tersedia,
              p.status_produk, u.nama_lengkap AS produsen
       FROM produk_komoditas p INNER JOIN users u ON u.user_id = p.produsen_id
       ORDER BY p.produk_id DESC`
    );
    res.json({ sukses: true, data });
  } catch (err) {
    next(err);
  }
}
