import React from "react";

// Letras dibujadas como trazos para no depender de una fuente serif del equipo.
const WORDMARK = [
  // [x, trazo] de cada letra: I N S O M N I A
  [54, "M0 0h11v1.5H8v35h3V38H0v-1.5h3v-35H0z"],
  [
    72,
    "M0 0h9l18 28V1.5h-3.5V0h10v1.5H30V38h-1.5L5 3.5v33h3.5V38h-9v-1.5H3v-35H0z",
  ],
  [
    113,
    "M19.5 1l.8 10H19c-1-5.5-4-9-9-9-4 0-6.8 2.4-6.8 6 0 9.5 19 9 19 20.5 0 6-4.8 10-11.5 10C6.700 38.5 4.2 36.700 2.5 36.700c-.9 0-1.4.5-1.700 1.3H-.5l-.8-11H0c1.5 6.5 5.5 9.8 10.5 9.8 4.5 0 7.5-2.5 7.5-6.5C18 19.200-.5 19.700-.5 8.5-.5 3 3.800-1.300 10.300-1.300c3.5 0 5.5 1.5 7.200 1.5.8 0 1.200-.5 1.5-1z",
  ],
  [
    139,
    "M20-.8c11.5 0 20 8.3 20 19.8S31.5 38.8 20 38.8 0 30.5 0 19 8.5-.8 20-.8zM20 1C11.8 1 6 8.2 6 19s5.8 18 14 18 14-7.2 14-18S28.2 1 20 1z",
  ],
  [
    183,
    "M3.5 0H11l12.5 29L36 0h7v1.5h-3v35h3.5V38h-13v-1.5H34V4L21.5 33.5h-1L8 4v32.5h3.5V38h-9v-1.5H6l.5-35H2V0z",
  ],
  [
    233,
    "M0 0h9l18 28V1.5h-3.5V0h10v1.5H30V38h-1.5L5 3.5v33h3.5V38h-9v-1.5H3v-35H0z",
  ],
  [272, "M0 0h11v1.5H8v35h3V38H0v-1.5h3v-35H0z"],
  [
    289,
    "M15.5-1H17l15 37.5h2.5V38h-12v-1.5H26L21.5 25h-12l-4 11.5h3V38H0v-1.5h2.5zm-5 24.5H21L15.7 9.5z",
  ],
];

/** Logo decorativo del costado izquierdo (no forma parte del fondo). */
export function InsomniaLogo() {
  return (
    <div className="insomnia-logo" aria-hidden="true">
      <svg viewBox="30 232 300 216" focusable="false">
        <defs>
          <linearGradient
            id="insomnia-gold"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="0"
            y2="40"
          >
            <stop offset="0" stopColor="#ffe3ae" />
            <stop offset="0.55" stopColor="#e9a85a" />
            <stop offset="1" stopColor="#c9813a" />
          </linearGradient>
          <linearGradient
            id="insomnia-ring"
            gradientUnits="userSpaceOnUse"
            x1="120"
            y1="245"
            x2="250"
            y2="440"
          >
            <stop offset="0" stopColor="#ffd9a0" />
            <stop offset="0.5" stopColor="#e8903f" />
            <stop offset="1" stopColor="#ffb866" />
          </linearGradient>
          <radialGradient id="insomnia-flare">
            <stop offset="0" stopColor="#fff6e0" />
            <stop offset="0.25" stopColor="#ffb04a" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ff7a1a" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Creciente: dos arcos que dejan libre el nombre. */}
        <g fill="url(#insomnia-ring)">
          <path d="M234 248C189 232 145 250 126 285C148 258 186 239 234 248Z" />
          <path d="M130 381C142 421 175 444 207 440C228 438 245 432 258 423C240 430.5 226 434.5 207 436C176 438 148 417 130 381Z" />
        </g>
        <ellipse cx="205" cy="437" rx="22" ry="9" fill="url(#insomnia-flare)" />

        <g transform="rotate(5.5 180 335)">
          <g
            fill="url(#insomnia-gold)"
            transform="translate(52 296) scale(0.95 1) translate(-54 -296)"
          >
            {WORDMARK.map(([x, d]) => (
              <path key={x} d={d} transform={`translate(${x} 296)`} />
            ))}
          </g>
          <text
            x="109"
            y="358"
            textLength="146"
            lengthAdjust="spacing"
            fill="#e0a766"
            fontSize="12"
            fontWeight="500"
            letterSpacing="4"
          >
            POS · CALIMA
          </text>
        </g>
      </svg>
    </div>
  );
}
