// Layered waterfront silhouette inside a pointed arch.
export function LaunchArt() {
  return (
    <svg className="launch-art" viewBox="0 0 600 505" aria-hidden="true">
      <defs>
        <linearGradient id="dusk" x2="0" y2="1">
          <stop stopColor="#0d234a" />
          <stop offset=".44" stopColor="#147489" />
          <stop offset=".7" stopColor="#ffac55" />
          <stop offset="1" stopColor="#dc6744" />
        </linearGradient>
        <linearGradient id="brass" x2=".25" y2="1">
          <stop stopColor="#ffeab3" />
          <stop offset=".45" stopColor="#e6a43c" />
          <stop offset=".72" stopColor="#fff2b4" />
          <stop offset="1" stopColor="#aa5a1b" />
        </linearGradient>
        <path
          id="gate"
          d="M86 436V235Q86 119 231 59Q277 40 300 16Q323 40 369 59Q514 119 514 235V436Z"
        />
        <clipPath id="vista">
          <use href="#gate" />
        </clipPath>
        <path
          id="star"
          d="M0 -13Q2 -2 10 0Q2 2 0 13Q-2 2 -10 0Q-2 -2 0 -13"
          fill="#ffdb8a"
        />
        <g id="palm" fill="#05182a">
          <path d="M0 0Q28 -87 7 -157Q36 -97 15 0" />
          {[0, 55, 113, 181, 234, 294].map((a) => (
            <path
              key={a}
              transform={`translate(9 -149) rotate(${a})`}
              d="M0 0Q24 -49 72 -20L53 -21L58 -16L42 -19L46 -14L32 -16L36 -10L23 -12L27 -7Z"
            />
          ))}
        </g>
        <g id="tower">
          <path d="M0 0V-85H-5V-93H1V-134H-3V-140H4V-155L10 -180L16 -155V-140H23V-134H19V-93H25V-85H20V0Z" />
          <path
            stroke="#ffc361"
            strokeWidth="3"
            d="M6 -124v12m8 -12v12M1 -89h18M5 -75v16"
          />
        </g>
      </defs>
      <circle
        cx="300"
        cy="267"
        r="236"
        stroke="#319091"
        fill="none"
        strokeDasharray="2 10"
        strokeWidth="3"
      />
      <use href="#gate" stroke="url(#brass)" strokeWidth="20" />
      <use href="#gate" stroke="#132942" strokeWidth="14" />
      <use
        href="#gate"
        stroke="url(#brass)"
        strokeWidth="8"
        strokeDasharray="2 7"
      />
      <g clipPath="url(#vista)">
        <rect width="600" height="440" fill="url(#dusk)" />
        {Array.from({ length: 42 }, (_, i) => (
          <circle
            key={i}
            cx={110 + ((i * 131) % 380)}
            cy={55 + ((i * 97) % 166)}
            r={i % 3 === 0 ? 1.8 : 1}
            fill="#ffebbd"
          />
        ))}
        <circle cx="300" cy="305" r="107" fill="#ffbf58" opacity=".28" />
        <circle cx="300" cy="305" r="97" fill="#ffda7e" />
        <path
          fill="#ffefac"
          d="M95 248H224L153 253H95M510 231H341L460 236H510M158 274H317L250 278H146"
        />
        <g fill="#175065">
          <path d="M60 377V295H147V251H183V287H222V308H291V274H316V310H358V251H390V282H450V304H556V384Z" />
          <use href="#tower" transform="translate(365 312) scale(.75)" />
        </g>
        <g fill="#0c3149">
          <use href="#tower" transform="translate(205 334)" />
          <path d="M70 375V310H155V333H232V317H241Q245 278 283 273L288 255L293 273Q330 278 335 317H345V331H390V310H446V279H501V370Z" />
          <path d="M252 321H324M207 299H221" stroke="#ffb349" strokeWidth="3" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path
              key={i}
              fill="#ffca66"
              d={`M${248 + i * 14} 346v-9a4 4 0 0 1 8 0v9Z`}
            />
          ))}
        </g>
        <path
          fill="#092036"
          d="M50 385V347H128V327H186V357H344V332H399V259H404L416 242L428 259H435V336H471V302H544V390Z"
        />
        <circle cx="417" cy="275" r="10" fill="#ffe496" />
        <path d="M417 268v7l5 3" fill="none" stroke="#102340" strokeWidth="2" />
        <path
          stroke="#ffc262"
          strokeWidth="5"
          strokeDasharray="4 9"
          d="M115 342H176M351 345H394M412 302H427M183 364H451"
        />
        <path d="M82 371H520V443H82" fill="#107485" />
        {Array.from({ length: 28 }, (_, i) => (
          <path
            key={i}
            stroke={i % 3 ? "#42beb4" : "#ffd06a"}
            strokeWidth="3"
            strokeLinecap="round"
            d={`M${117 + ((i * 71) % 315)} ${375 + ((i * 17) % 60)}h${10 + ((i * 53) % 60)}`}
          />
        ))}
        <use href="#palm" transform="translate(113 396) rotate(8) scale(.91)" />
        <use
          href="#palm"
          transform="translate(513 410) scale(-1.18 1.18) rotate(12)"
        />
        <path
          d="M80 436V380Q173 393 209 440H390Q432 399 528 392V440"
          fill="#05182a"
        />
        <path d="M268 406h89l-15 11h-62Z" fill="#05182a" />
        <path d="M315 402v-62l-38 62ZM321 402v-46l24 46Z" fill="#fff1bb" />
        <path
          d="M300 209C300 179 247 170 247 126C247 64 353 64 353 129"
          stroke="#102442"
          strokeWidth="38"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M300 204C300 174 247 165 247 121C247 59 353 59 353 124"
          stroke="url(#brass)"
          strokeWidth="30"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="300" cy="242" r="17" fill="#102442" />
        <circle cx="300" cy="238" r="15" fill="#ffdc84" />
      </g>
      <use href="#gate" stroke="#ffdb90" fill="none" strokeWidth="2" />
      {[
        [44, 271],
        [557, 174],
        [188, 117],
        [400, 153],
        [141, 48],
        [474, 64],
        [551, 346],
        [57, 143],
      ].map(([x, y], i) => (
        <use
          key={i}
          href="#star"
          transform={`translate(${x} ${y}) scale(${1 + (i % 3) * 0.45})`}
        />
      ))}
      <path
        d="M48 438H552M103 450H497"
        stroke="url(#brass)"
        strokeLinecap="round"
        strokeWidth="5"
      />
      {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x="-6"
          y="-6"
          width="12"
          height="12"
          transform={`translate(${300 + i * 27} 470) rotate(45)`}
          fill={i % 2 ? "#e8b450" : "#34cab7"}
        />
      ))}
    </svg>
  );
}
