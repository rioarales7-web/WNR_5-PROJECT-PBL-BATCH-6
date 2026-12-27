import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { panggilApi } from '../api/klienApi.js';
import { formatRupiah } from '../utils/format.js';

export default function PesananMasuk() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('Semua');
  const [galat, setGalat] = useState('');

  useEffect(() => {
    panggilApi('/order')
      .then((r) => setOrders(r.orders || []))
      .catch((e) => setGalat(e.message));
  }, []);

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
          </li>
        ))}
      </ul>
      <Link to="/pesanan" className="text-sm font-semibold underline">Lihat rincian pesanan</Link>
    </section>
  );
}
