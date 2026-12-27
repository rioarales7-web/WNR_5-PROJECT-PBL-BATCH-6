import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { panggilApi } from '../api/klienApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatRupiah } from '../utils/format.js';

export default function PesananMasuk({ onBerubah }) {
  const { pengguna } = useAuth();
  const { toastSukses, toastGalat } = useToast();
  const [memproses, setMemproses] = useState(null);
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('Semua');
  const [galat, setGalat] = useState('');

  const muat = useCallback(
    () =>
      panggilApi('/order')
        .then((r) => setOrders(r.orders || []))
        .catch((e) => setGalat(e.message)),
    []
  );

  useEffect(() => {
    muat();
  }, [muat]);

  const tanggapi = async (order, aksi) => {
    if (aksi === 'tolak' && !window.confirm(`Tolak pesanan ${order.nomor_invoice}?`)) return;
    setMemproses(order.order_id);
    try {
      const res = await panggilApi(`/order/${order.order_id}/tanggapan`, {
        method: 'PATCH',
        body: { aksi },
      });
      toastSukses(res.pesan);
      onBerubah?.();
    } catch (e) {
      toastGalat(e.message);
    } finally {
      await muat();
      setMemproses(null);
    }
  };

  const tampil = orders.filter(
    (o) => filter === 'Semua' || (o.tipe_pasar === 'Ekspor') === (filter === 'Internasional')
  );

  return (
    <section className="rounded-2xl border border-stone-200 dark:border-emerald-900/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Pesanan Masuk ({tampil.length})</h2>
        <div className="flex gap-2">
          {['Semua', 'Lokal', 'Internasional'].map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${filter === f ? 'bg-[#ea580c] text-white border-transparent' : 'border-stone-300 dark:border-emerald-800'}`}>
              {f}
            </button>
          ))}
        </div>
      </div>
      {galat && <p className="text-sm text-red-600">{galat}</p>}
      {!galat && tampil.length === 0 && <p className="text-sm">Belum ada pesanan.</p>}
      <ul className="divide-y divide-stone-200 dark:divide-emerald-900/60 max-h-72 overflow-y-auto">
        {tampil.map((o) => (
          <li key={o.order_id} className="py-2 flex flex-wrap justify-between gap-2 text-sm">
            <span>
              <b>{o.nomor_invoice}</b> · {o.perusahaan_buyer || o.nama_buyer} ·{' '}
              {o.tipe_pasar === 'Ekspor' ? 'Internasional' : 'Lokal'}
            </span>
            <span>{formatRupiah(o.total_tagihan_idr)} · {String(o.status_order).replaceAll('_', ' ')}</span>
            {o.status_order === 'Menunggu_DP' && pengguna?.role_user !== 'Admin' && (
              <span className="flex gap-2 w-full justify-end">
                <button type="button" disabled={memproses !== null} onClick={() => tanggapi(o, 'terima')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#14452F] disabled:opacity-60 cursor-pointer">
                  Terima
                </button>
                <button type="button" disabled={memproses !== null} onClick={() => tanggapi(o, 'tolak')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-300 text-red-600 disabled:opacity-60 cursor-pointer">
                  Tolak
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <Link to="/pesanan" className="text-sm font-semibold underline">Lihat rincian pesanan</Link>
    </section>
  );
}
