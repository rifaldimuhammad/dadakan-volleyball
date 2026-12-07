import { type Player, type Schedule, type Team } from '../lib/types'
import { DP_STATUS } from '../lib/types'
import { dpEnabled, effectiveDpStatus } from '../lib/utils'
import { TEAM_THEME } from './theme'
import { JERSEY } from './jersey'
import JerseyIcon from './JerseyIcon'

interface Props {
  team: Team
  players: Player[]            // hanya core + reserve tim ini (bukan waiting)
  core: number                // jumlah slot inti (dari jadwal)
  maxTeam: number             // kapasitas total tim (dari jadwal)
  schedule?: Schedule | null  // untuk status DP (nominal + deadline)
  waitingFull?: boolean       // true jika waiting list tim ini juga penuh
  admin?: boolean
  onJoin: (t: Team) => void
  onEdit?: (p: Player) => void
}

export default function TeamCardV2({ team, players, core: coreSize, maxTeam, schedule, waitingFull, admin, onJoin, onEdit, people = {} }: Props & { people?: Record<string, { name: string }> }) {
  const t = TEAM_THEME[team]
  const j = JERSEY[team]
  // Urutkan: core dulu, lalu reserve, masing-masing by created_at.
  const core = players.filter(p => p.roster === 'core')
  const reserve = players.filter(p => p.roster === 'reserve')
  const count = players.length                 // total aktif tim (core + reserve)
  const full = count >= maxTeam
  const pct = Math.round((count / maxTeam) * 100)
  const newbieCount = players.filter(p => p.is_newbie).length
  const noSetter = core.filter(p => p.position === 'setter').length === 0 && core.length > 0
  const reserveSlots = Math.max(0, maxTeam - coreSize)
  const showDp = dpEnabled(schedule)
  const paidCount = showDp ? players.filter(p => { const e = effectiveDpStatus(p, schedule); return e === 'paid' || e === 'paid_full' }).length : 0

  const slot = (p: Player | undefined, index: number, kind: 'core' | 'reserve') => {
    const eff = p && showDp ? effectiveDpStatus(p, schedule) : null
    const meta = eff ? DP_STATUS[eff] : null
    return (
    <li
      key={`${kind}-${index}`}
      className={`flex min-h-[3rem] items-center gap-3 rounded-2xl px-3 py-2 transition
        ${p ? 'bg-canvas' : 'border border-dashed border-black/15'}`}
    >
      <span style={p ? { background: j.hex, color: j.on } : undefined} className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[12px] font-extrabold tabular-nums
        ${p ? '' : 'bg-black/[.06] text-ink-muted'}`}>
        {kind === 'core' ? index + 1 : index + 1 + coreSize}
      </span>
      <span className={`flex-1 truncate text-[14px] ${p ? 'font-bold text-ink' : 'text-ink-muted'}`}>
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {p ? p.name : 'Slot kosong'}
          {admin && p?.profile_id && <span title="Daftar pakai akun" className="inline-flex shrink-0 items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-500/20">Akun</span>}
          {admin && p?.added_by && p.added_by !== p.profile_id && <span title="Didaftarkan oleh akun lain" className="inline-flex shrink-0 items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-500/20">dibawa {people[p.added_by]?.name ?? 'teman'}</span>}
          {p && p.position === 'setter' && (
            <span title="Toser / Setter" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-forest px-2 py-0.5 text-[11px] font-bold text-white">Toser</span>
          )}
          {p && p.is_newbie && (
            <span title="Pemain pemula" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-forest ring-1 ring-black/15">Newbie</span>
          )}
          {admin && p?.payment_method && (
            <span className="inline-flex shrink-0 items-center rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-forest ring-1 ring-black/15">{p.payment_method === 'cash' ? 'Cash' : 'QRIS'}</span>
          )}
          {meta && (
            <span title={`Status DP: ${meta.label}`} className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${meta.chip}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />{meta.short}
            </span>
          )}
        </span>
      </span>
      {admin && p && (
        <button onClick={() => onEdit?.(p)} className="shrink-0 rounded-full bg-white px-4 py-2 text-[13px] font-bold text-forest ring-1 ring-black/15 transition hover:bg-forest hover:text-white active:scale-95">Edit</button>
      )}
    </li>
    )
  }

  // Cadangan: tampilkan slot HANYA jika inti sudah penuh atau sudah ada cadangan.
  const showReserve = core.length >= coreSize || reserve.length > 0

  return (
    <section className="v2-card overflow-hidden">
      {/* header */}
      <div style={{ background: j.hex, color: j.on }} className="px-4 pb-4 pt-4">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white"><JerseyIcon team={team} className="h-8 w-auto" /></span>
          <div className="flex-1 min-w-0">
            <h2 className="text-[20px] font-extrabold leading-tight tracking-[-0.03em]">{t.label}</h2>
            <p className="text-[13px] font-semibold opacity-90 tabular-nums">{count} dari {maxTeam} pemain{reserve.length > 0 ? ` · ${reserve.length} cadangan` : ''}</p>
          </div>
        </div>
        {(noSetter || newbieCount > 0 || full || showDp) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {noSetter && <span className="v2-chip bg-white text-red-700" title="Tim ini belum punya toser/setter">Butuh toser</span>}
            {newbieCount > 0 && <span className="v2-chip bg-white text-forest" title="Jumlah pemain pemula di tim ini">{newbieCount} newbie</span>}
            {showDp && <span className="v2-chip bg-white text-forest" title="Jumlah pemain yang sudah konfirmasi DP">{paidCount}/{count} DP</span>}
            {full && <span className="v2-chip bg-white text-forest">Penuh</span>}
          </div>
        )}
      </div>

      {/* progress */}
      <div className="px-4 pt-4">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/10">
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: j.hex }} />
        </div>
      </div>

      {/* inti */}
      <div className="px-4 pt-4">
        <p className="mb-1.5 text-[13px] font-bold text-ink-soft">Pemain inti</p>
        <ol className="grid grid-cols-1 gap-1.5">
          {Array.from({ length: coreSize }, (_, i) => slot(core[i], i, 'core'))}
        </ol>
      </div>

      {/* cadangan */}
      {showReserve && reserveSlots > 0 && (
        <div className="px-4 pt-4">
          <p className="mb-2 flex items-center gap-1.5 text-[13px] font-bold text-ink-soft">
            Cadangan <span className="font-medium text-ink-muted">(main set 2 / sesuai kondisi)</span>
          </p>
          <ol className="grid grid-cols-1 gap-1.5">
            {Array.from({ length: reserveSlots }, (_, i) => slot(reserve[i], i, 'reserve'))}
          </ol>
        </div>
      )}

      {/* action */}
      <div className="px-4 pb-4 pt-4">
        {(() => {
          // Admin tidak bisa menambah ke tim penuh (pakai waiting/assign).
          // Publik: tim penuh -> arahkan ke waiting list, kecuali waiting juga penuh.
          const blocked = full && (admin || !!waitingFull)
          const label = full
            ? admin
              ? 'Tim penuh'
              : waitingFull
                ? 'Tim & waiting penuh'
                : 'Tim penuh — gabung waiting list'
            : admin
              ? '+ Tambah pemain'
              : `Gabung ${t.short}`
          return (
            <button
              disabled={blocked}
              onClick={() => onJoin(team)}
              className="v2-btn disabled:!bg-black/10 disabled:!text-ink-muted"
            >
              {label}
            </button>
          )
        })()}
      </div>
    </section>
  )
}
