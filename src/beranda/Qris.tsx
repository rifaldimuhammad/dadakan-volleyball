import { useRef } from 'react'
import { usePaymentInfo } from '../lib/payment'

/** Kertas QRIS: bisa diperbesar dan disimpan. */
export default function Qris() {
  const pay = usePaymentInfo()
  const kotak = useRef<HTMLDialogElement>(null)
  const buka = () => kotak.current?.showModal()
  return (
    <div className="qris-bungkus">
      <button onClick={buka} aria-label="Perbesar QRIS" className="qris">
        <img src={pay.qrisImage} alt={`QRIS ${pay.qrisName}`} loading="lazy" />
        <span>{pay.qrisName}</span>
      </button>
      <div className="qris-aksi">
        <button onClick={buka} className="tautan">Perbesar QRIS</button>
        <a href={pay.qrisImage} download target="_blank" rel="noreferrer" className="tautan">Simpan gambar</a>
      </div>
      <dialog ref={kotak} aria-label="QRIS" className="qris-besar" onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        <div>
          <p><b>QRIS</b> a/n {pay.qrisName}</p>
          <img src={pay.qrisImage} alt={`QRIS ${pay.qrisName}`} loading="lazy" />
          <button autoFocus className="a-tombol" onClick={() => kotak.current?.close()}>Tutup</button>
        </div>
      </dialog>
    </div>
  )
}
