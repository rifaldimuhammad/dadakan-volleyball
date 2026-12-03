/** Ilustrasi buatan sendiri, bentuk tebal dan sederhana. */
const line = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

function MiniBall({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 10})`}>
      <circle r="10" fill="#fff" stroke="rgb(var(--forest))" strokeWidth="1.6" />
      <path d="M0 0c-1-4 .2-7.300 2.500-9.700M0 0c3.900-1.100 7.200-.2 9.600 2.200M0 0c-2.900 2.900-6.200 3.800-9.500 2.900" {...line} stroke="rgb(var(--forest))" strokeWidth="1.6" />
    </g>
  )
}

/** Pemain melompat melakukan smash di atas net. */
export function SpikeArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 300" className={className} aria-hidden="true">
      <circle cx="196" cy="140" r="122" fill="#f2b632" />
      <path d="M20 284h320" {...line} stroke="#fff" strokeWidth="8" />
      <path d="M250 110v172M250 118h96M250 146h96M250 174h96M282 112v68M314 112v68" {...line} stroke="#fff" strokeWidth="5" />
      <g className="art-jump">
        <path d="M150 196l-34 36-40 4" {...line} stroke="#8c5a3c" strokeWidth="22" />
        <path d="M168 198l10 40-30 30" {...line} stroke="#8c5a3c" strokeWidth="22" />
        <path d="M76 236l-16-8M148 268l16 8" {...line} stroke="#fff" strokeWidth="20" />
        <path d="M144 176l34 4-4 34-44-10z" fill="rgb(var(--forest))" />
        <path d="M150 106l44 14-10 66-48-8z" fill="#cc3f2e" stroke="#cc3f2e" strokeWidth="14" strokeLinejoin="round" />
        <path d="M150 112l-34 28-28-14" {...line} stroke="#8c5a3c" strokeWidth="19" />
        <path d="M188 116l26-38 4-34" {...line} stroke="#8c5a3c" strokeWidth="19" />
        <circle cx="180" cy="76" r="25" fill="#8c5a3c" />
        <path d="M156 74c-4-34 40-42 50-14-14-6-30-2-34 6-6 0-10 4-16 8z" fill="rgb(var(--forest))" />
        <text x="166" y="162" fontSize="38" fontWeight="800" fill="#fff" textAnchor="middle" transform="rotate(10 166 162)">7</text>
      </g>
      <g className="art-ball"><MiniBall x={246} y={34} r={23} /></g>
      <path d="M276 22l20-10M282 40h24M274 58l18 12" {...line} stroke="rgb(var(--forest))" strokeWidth="5" />
    </svg>
  )
}

/** Dua pemain tos, untuk bagian kontak. */
export function HighFiveArt({ className = '' }: { className?: string }) {
  const person = (shirt: string, skin: string) => (
    <>
      <path d="M70 214l-8 66M96 214l10 66" {...line} stroke={skin} strokeWidth="21" />
      <path d="M62 282h-16M106 282h16" {...line} stroke="#fff" strokeWidth="18" />
      <path d="M58 188h50v34H58z" fill="rgb(var(--forest))" stroke="rgb(var(--forest))" strokeWidth="10" strokeLinejoin="round" />
      <path d="M60 128h46v66H60z" fill={shirt} stroke={shirt} strokeWidth="18" strokeLinejoin="round" />
      <path d="M58 132l-24 34 14 30" {...line} stroke={skin} strokeWidth="18" />
      <path d="M108 132l32-28 18-36" {...line} stroke={skin} strokeWidth="18" />
      <circle cx="84" cy="90" r="25" fill={skin} />
      <path d="M58 88c-2-40 54-40 52-4-14-2-20-10-26-12-8 8-16 10-26 16z" fill="rgb(var(--forest))" />
    </>
  )
  return (
    <svg viewBox="0 0 360 300" className={className} aria-hidden="true">
      <circle cx="180" cy="150" r="126" fill="rgb(var(--leaf))" />
      <path d="M20 292h320" {...line} stroke="rgb(var(--forest))" strokeWidth="8" />
      <g className="art-lean">{person('#235fa8', '#8c5a3c')}</g>
      <g transform="translate(360 0) scale(-1 1)"><g className="art-lean">{person('#cc3f2e', '#b97d55')}</g></g>
      <path d="M180 40V18M202 48l14-16M158 48l-14-16" {...line} stroke="rgb(var(--forest))" strokeWidth="6" />
      <g className="art-ball"><MiniBall x={180} y={262} r={24} /></g>
    </svg>
  )
}
