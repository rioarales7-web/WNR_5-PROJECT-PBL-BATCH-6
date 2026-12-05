import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

export default function TombolNavigasi() {
  const navigasi = useNavigate();
  useLocation(); // supaya status tombol diperbarui setiap pindah halaman

  const bisaMundur = (window.history.state?.idx ?? 1) > 0;
  const bisaMaju = window.navigation ? window.navigation.canGoForward : true;

  const kelas =
    'h-9 px-3 rounded-xl border border-[var(--warna-garis)] bg-[var(--warna-permukaan)] text-xs font-semibold text-[var(--warna-teks)] inline-flex items-center gap-1.5 hover:bg-[var(--warna-permukaan-sekunder)] disabled:opacity-40 disabled:cursor-not-allowed tombol-halus cursor-pointer';

  return (
    <div className="mb-5 flex items-center gap-2">
      <button
        type="button"
        onClick={() => navigasi(-1)}
        disabled={!bisaMundur}
        aria-label="Kembali ke halaman sebelumnya"
        className={kelas}
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali</span>
      </button>
      <button
        type="button"
        onClick={() => navigasi(1)}
        disabled={!bisaMaju}
        aria-label="Lanjut ke halaman berikutnya"
        className={kelas}
      >
        <span>Lanjut</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}
