export default function Mountain() {
  return (
    <svg viewBox="0 0 360 245" className="scene" aria-hidden="true">
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#ffe9a0" />
          <stop offset="1" stopColor="#ff9c72" />
        </linearGradient>
        <linearGradient id="incline" x1="0" x2="1" y2="1">
          <stop stopColor="#aaa7ff" />
          <stop offset="1" stopColor="#6064cc" />
        </linearGradient>
        <g id="fir">
          <path fill="#202359" d="M-3 0h6v-9h11L7-22h5l-7-14h4L0-57l-9 21h4l-7 14h5l-7 13h11Z" />
        </g>
      </defs>
      <circle cx="114" cy="121" r="106" fill="#a39cfb" opacity=".13" />
      <circle cx="114" cy="121" r="87" fill="#b7afff" opacity=".18" />
      <circle cx="114" cy="121" r="72" fill="url(#sun)" />
      <path
        d="M9 107h104c-6-9-16-10-25-9-4-20-35-21-41 0-21-7-33-1-38 9ZM195 123h77q-7-9-21-8c-11-16-28-13-33 1-9-3-18 0-23 7Z"
        fill="#fff4de"
        opacity=".91"
      />
      <g fill="#ffdf9e">
        {[
          [35, 40],
          [90, 14],
          [211, 57],
          [253, 95],
          [25, 133],
          [163, 19],
          [289, 140],
        ].map(([x, y]) => (
          <path key={x} transform={'translate(' + x + ' ' + y + ')'} d="M0-5 1-1 5 0 1 1 0 5-1 1-5 0-1-1Z" />
        ))}
      </g>
      <path fill="#6b6bd0" d="M0 176 63 122 111 165 206 107 252 147 276 139 360 223V245H0Z" />
      <path d="M0 214 80 152 147 68 278 229 321 245H0Z" fill="url(#incline)" />
      <path fill="#40449f" d="M147 68 140 112 166 148 146 175 209 224 276 225Z" />
      <path fill="#ffefdc" d="M147 68 98 130 126 115 135 122 146 110 162 125 164 114 190 121Z" />
      <path d="M147 68 146 110 162 125 164 114 190 121Z" fill="#cbd7ff" />
      <path stroke="#fbf6ed" strokeWidth="3" d="M147 69V27" />
      <path d="M146 27c18 6 30-9 49-2l-6 10 6 9c-23-6-26 7-49 1Z" fill="#ff9b70" />
      <path d="M0 150 67 171 132 195 232 165 302 209 360 226V245H0Z" fill="#343987" />
      <path d="M0 190Q62 160 124 209T231 220Q299 188 360 235V245H0Z" fill="#22265d" />
      <path
        d="M152 241Q81 213 147 192T151 144"
        fill="none"
        stroke="#ffd599"
        strokeWidth="3"
        strokeDasharray="3 7"
        strokeLinecap="round"
      />
      {[
        [15, 227, 1.2],
        [39, 228, 0.84],
        [64, 213, 0.61],
        [238, 229, 0.95],
        [258, 223, 0.69],
        [276, 232, 1.25],
        [294, 231, 0.55],
      ].map(([x, y, s]) => (
        <use href="#fir" key={x} transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'} />
      ))}
    </svg>
  )
}
