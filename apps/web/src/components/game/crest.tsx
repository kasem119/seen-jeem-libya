export function Crest() {
  return (
    <svg className="crest" viewBox="0 0 320 112" aria-hidden>
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#ffe4a0" />
          <stop offset="1" stopColor="#d99028" />
        </linearGradient>
      </defs>
      <circle cx="160" cy="65" r="55" fill="url(#sun)" />
      <path
        fill="#123357"
        d="M20 98H56V77H83V62H95V35L100 24 105 35V72H114V60Q129 35 144 60V74H156V48H164V28L167 20 170 28V48H178V68H185V49H190V42H196V49H203V42H209V49H213V70H240V83H265V98Z"
      />
      <path
        fill="#0a1628"
        d="M36 98V89H74V76H90V89H107V70H120V81H142V67Q157 42 172 67V85H183V78H209V87H248V98Z"
      />
      <path
        stroke="#f2d28b"
        strokeWidth="3"
        strokeDasharray="3 7"
        d="M80 84H103M115 77H122M145 74H170M188 58H209M188 63H209"
      />
      <path
        stroke="#2ec4b6"
        strokeWidth="3"
        strokeLinecap="round"
        d="M29 98H291M77 104H240M133 110H186"
      />
      <path
        fill="#f2d28b"
        d="m62 31 3 9 9 3-9 3-3 9-3-9-9-3 9-3ZM244 12l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z"
      />
    </svg>
  );
}
