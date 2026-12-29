export default function Art() {
  return (
    <svg viewBox="0 0 330 230" aria-hidden="true" className="art">
      <defs>
        <linearGradient id="wall" x2="0" y2="1">
          <stop stopColor="#fff0c6" />
          <stop offset="1" stopColor="#ffc688" />
        </linearGradient>
        <linearGradient id="sky" x2=".2" y2="1">
          <stop stopColor="#fcd88e" />
          <stop offset="1" stopColor="#ee8060" />
        </linearGradient>
        <g id="tree">
          <path d="M-21 0Q-20-58 0-67Q23-50 21 0Z" fill="#398573" />
          <path d="M0 5v-52M0-14l12-18M0-22l-9-11" fill="none" stroke="#154940" strokeWidth="3" />
        </g>
        <g id="win">
          <path d="M0 0v-19a8 8 0 0 1 16 0V0Z" fill="#205653" />
          <path d="M8 0v-27M0-17h16" stroke="#ffcf8f" strokeWidth="2" />
        </g>
      </defs>
      <circle cx="120" cy="120" r="94" fill="url(#sky)" />
      <path
        d="M48 64h73q-4-10-20-8c-6-21-38-17-38 1q-10-2-15 7M191 92h64q-4-8-14-7c-4-15-28-18-35 0q-11-1-15 7"
        fill="#fff4d6"
        opacity=".93"
      />
      <g stroke="#ffdf9f" strokeWidth="2" fill="none">
        <path d="M148 43q7-1 10 5q4-8 12-7m5-15q6 0 8 4q3-6 9-5M28 90q7 0 10 6q4-8 11-7" />
      </g>
      <path d="M0 174Q50 117 116 158T260 145Q323 144 330 207V230H0Z" fill="#5ca48a" />
      <use href="#tree" transform="translate(54 191) scale(1.6)" />
      <use href="#tree" transform="translate(212 182) scale(1.18)" />
      <path fill="#c56749" d="M109 111V74h14v37z" />
      <path fill="#efa468" d="M73 115h99v74H73z" />
      <path d="M60 118l42-44h65l34 44Z" fill="#b34f38" />
      <path d="M69 112l36-38h62l30 38" fill="#ef7950" />
      <path d="M123 189v-79l37-36 37 36v79Z" fill="url(#wall)" />
      <path d="M115 116l45-45 44 45" stroke="#863f35" fill="none" strokeWidth="7" strokeLinejoin="round" />
      <circle cx="160" cy="112" r="9" fill="#22645b" stroke="#fff4d6" strokeWidth="4" />
      <use href="#win" x="84" y="156" />
      <use href="#win" x="106" y="156" />
      <path d="M145 190v-38a15 15 0 0 1 30 0v38" fill="#13524f" />
      <circle cx="168" cy="170" r="2" fill="#fbd59e" />
      <path d="M0 197q34-33 102-17t128-3q56-7 100 30v23H0Z" fill="#22695a" />
      <path
        d="M0 188q29-67 57-21q29-15 41 16q45-7 48 47H0ZM185 230q3-58 51-44q42-63 94 28v16Z"
        fill="#104b44"
      />
      <path d="M145 189q-15 9 2 18t-28 23h79q19-15-13-25t-10-16Z" fill="#f9b87e" />
      <g fill="#fab07a">
        {[23, 41, 64, 81, 99, 212, 234, 256].map((x, i) => (
          <circle key={x} cx={x} cy={186 + ((i * 7) % 23)} r="3" />
        ))}
      </g>
    </svg>
  )
}
