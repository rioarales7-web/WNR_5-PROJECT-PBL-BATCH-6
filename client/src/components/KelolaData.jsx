import { useCallback, useEffect, useState } from 'react';
import { panggilApi } from '../api/klienApi.js';

export default function KelolaData({ jenis }) {
  const [data, setData] = useState([]);
  const [galat, setGalat] = useState('');

  const muat = useCallback(
    () => panggilApi(`/admin/${jenis}`).then((r) => setData(r.data || [])).catch((e) => setGalat(e.message)),
    [jenis]
  );
  useEffect(() => { muat(); }, [muat]);

  const kirim = async (jalur, method, body) => {
    setGalat('');
    try {
      await panggilApi(jalur, { method, body });
      await muat();
    } catch (e) {
      setGalat(e.message);
    }
  };

  const simpanProduk = (e, p) => {
    e.preventDefault();
    const isi = Object.fromEntries(new FormData(e.target));
    kirim(`/produk/${p.produk_id}`, 'PUT', isi);
  };

  const tombol = 'px-3 py-1.5 rounded-lg border border-stone-300 dark:border-emerald-800 text-xs font-semibold cursor-pointer';
  const kotak = 'w-28 px-2 py-1 rounded-lg border border-stone-300 dark:border-emerald-800 bg-transparent';

  return (
    <div className="space-y-2 text-sm">
      {galat && <p className="text-red-600">{galat}</p>}
      {data.map((d) =>
        jenis === 'pengguna' ? (
          <div key={d.user_id} className="flex flex-wrap justify-between gap-2 rounded-xl border border-stone-200 dark:border-emerald-900/60 p-3">
            <span><b>{d.nama_lengkap}</b> · {d.email} · {d.role_user} · {d.status_akun}</span>
            <button type="button" className={tombol}
              onClick={() => kirim(`/admin/pengguna/${d.user_id}`, 'PATCH', { status_akun: d.status_akun === 'Aktif' ? 'Nonaktif' : 'Aktif' })}>
              {d.status_akun === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
          </div>
        ) : (
          <form key={`${d.produk_id}-${d.harga_idr}-${d.stok_tersedia}-${d.status_produk}`}
            onSubmit={(e) => simpanProduk(e, d)}
            className="flex flex-wrap items-end gap-2 rounded-xl border border-stone-200 dark:border-emerald-900/60 p-3">
            <span className="flex-1 min-w-40"><b>{d.nama_komoditas}</b><br />{d.produsen} · {d.status_produk}</span>
            <label>Harga IDR<br /><input name="harga_idr" type="number" min="1" required defaultValue={d.harga_idr} className={kotak} /></label>
            <label>Harga USD<br /><input name="harga_usd" type="number" min="0.01" step="0.01" required defaultValue={d.harga_usd} className={kotak} /></label>
            <label>Stok<br /><input name="stok_tersedia" type="number" min="0" required defaultValue={d.stok_tersedia} className={kotak} /></label>
            <button type="submit" className={tombol}>Simpan</button>
            <button type="button" className={tombol}
              onClick={() => kirim(`/produk/${d.produk_id}`, 'PUT', { status_produk: d.status_produk === 'Aktif' ? 'Nonaktif' : 'Aktif' })}>
              {d.status_produk === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
          </form>
        )
      )}
    </div>
  );
}
