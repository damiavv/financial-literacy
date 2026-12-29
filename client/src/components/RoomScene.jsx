import { useId } from 'react';
import './room.css';

/* The tiger's cosy room: original artwork in the same hand-inked style as the tiger.
   Decorative only. Put the tiger on the armchair with the `seat` position below. */

const INK = '#2b2118';
const BOOKS = ['#d9644a', '#3f7f86', '#f2c14e', '#6b8f4e', '#7b5aa6', '#e9e1cf', '#c44f63', '#4a6fa5'];

/** Where the tiger sits, as a share of the scene, so it lines up on every screen size. */
export const SEAT = { left: '26%', top: '25.5%', width: '48%' };

// Points along the string of lights: a quadratic curve from (0,44) via (300,118) to (600,40).
const BULBS = Array.from({ length: 11 }, (_, i) => {
  const t = 0.06 + i * 0.088;
  const x = (1 - t) ** 2 * 0 + 2 * (1 - t) * t * 300 + t ** 2 * 600;
  const y = (1 - t) ** 2 * 44 + 2 * (1 - t) * t * 118 + t ** 2 * 40;
  return [Math.round(x), Math.round(y)];
});

function Shelf({ y }) {
  let x = 416;
  const books = [];
  for (let i = 0; x < 548; i++) {
    const w = 11 + ((i * 7 + y) % 9);
    const h = 40 + ((i * 13 + y) % 16);
    if (x + w > 554) break;
    books.push(<rect key={x} x={x} y={y - h} width={w} height={h} rx="2" fill={BOOKS[(i + y) % BOOKS.length]} />);
    x += w + 1;
  }
  return <g stroke={INK} strokeWidth="2.5">{books}</g>;
}

export default function RoomScene({ className = '' }) {
  const id = useId();
  return (
    <svg viewBox="0 0 600 520" className={`room ${className}`} aria-hidden="true">
      <defs>
        <filter id={`${id}r`} x="-2%" y="-2%" width="104%" height="104%">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="3" />
        </filter>
        <radialGradient id={`${id}g`}>
          <stop offset="0" stopColor="#fff2b0" stopOpacity=".9" />
          <stop offset="1" stopColor="#fff2b0" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g filter={`url(#${id}r)`} stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        {/* Wall, skirting and wooden floor */}
        <rect x="-10" y="-10" width="620" height="345" fill="#e9b48a" stroke="none" />
        <g stroke="#dda077" strokeWidth="2.5">
          {Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${20 + i * 40} 0v322`} />)}
        </g>
        <rect x="-10" y="322" width="620" height="16" fill="#a8683f" />
        <rect x="-10" y="338" width="620" height="192" fill="#c98a55" />
        <g stroke="#a46a3c" strokeWidth="3">
          <path d="M0 376h600M0 418h600M0 464h600M0 508h600" />
          <path d="M96 338v38M330 338v38M520 338v38M40 376v42M240 376v42M450 376v42M150 418v46M380 418v46M560 418v46M70 464v44M290 464v44M490 464v44" />
        </g>

        {/* Window with an evening sky */}
        <rect x="40" y="70" width="150" height="160" rx="6" fill="#fff3e0" />
        <rect x="52" y="82" width="126" height="136" fill="#2f4470" />
        <g fill="#ffe9a8" stroke="none">
          {[[70, 100, 2.5], [120, 96, 2], [160, 120, 2.5], [86, 150, 2], [140, 170, 2.5], [70, 196, 2], [166, 200, 2]].map(([x, y, r], i) => (
            <circle key={x + y} cx={x} cy={y} r={r} className="room-star" style={{ animationDelay: `${i * 0.5}s` }} />
          ))}
        </g>
        <path d="M150 112a18 18 0 1 0 14 30a14 14 0 1 1 -14 -30z" fill="#fff3c4" strokeWidth="3" />
        <path d="M115 82v136M52 150h126" strokeWidth="5" stroke="#fff3e0" />
        <path d="M115 82v136M52 150h126" strokeWidth="1.5" />
        <path d="M30 60h170" strokeWidth="6" />
        <path d="M34 62q-6 90 4 178q20 -10 22 -40q-10 -60 -6 -138z" fill="#3f7f86" />
        <path d="M196 62q6 90 -4 178q-20 -10 -22 -40q10 -60 6 -138z" fill="#3f7f86" />
        <rect x="30" y="228" width="170" height="13" rx="3" fill="#f6e3c6" />
        {/* Plants on the sill */}
        <path d="M68 228l-4 -22h28l-4 22z" fill="#c8693f" />
        <g fill="#6b8f4e"><path d="M78 206q-14 -22 -4 -30q8 12 4 30z" /><path d="M78 206q4 -26 16 -28q2 16 -16 28z" /><path d="M78 206q-18 -8 -22 -20q16 0 22 20z" /></g>
        <path d="M146 228l-4 -18h24l-4 18z" fill="#e0b46e" />
        <g fill="#8fb26b"><circle cx="146" cy="200" r="8" /><circle cx="160" cy="198" r="9" /><circle cx="153" cy="188" r="8" /></g>

        {/* Bookshelf, with a savings jar on top */}
        <rect x="404" y="118" width="162" height="214" rx="4" fill="#9a5f36" />
        <rect x="414" y="128" width="142" height="194" fill="#6f4126" />
        <Shelf y={186} /><Shelf y={250} /><Shelf y={314} />
        <path d="M414 186h142M414 250h142" strokeWidth="6" stroke="#9a5f36" />
        <path d="M414 186h142M414 250h142" strokeWidth="1.5" />
        <path d="M512 118v-34q0 -6 6 -6h32q6 0 6 6v34z" fill="#d8eef0" fillOpacity=".75" />
        <rect x="508" y="70" width="52" height="10" rx="3" fill="#c8693f" />
        <g fill="#f7c948" strokeWidth="2.5"><ellipse cx="524" cy="112" rx="9" ry="4" /><ellipse cx="542" cy="110" rx="9" ry="4" /><ellipse cx="533" cy="104" rx="9" ry="4" /><ellipse cx="545" cy="99" rx="8" ry="3.5" /></g>
        <path d="M436 118l6 -24h22l6 24z" fill="#f2c14e" />
        <path d="M453 94v-10" strokeWidth="3" />

        {/* Framed picture of a paw */}
        <rect x="248" y="120" width="104" height="80" rx="4" fill="#f6e3c6" />
        <rect x="258" y="130" width="84" height="60" fill="#cfe6e4" />
        <g fill="#2f7352" stroke="none" transform="translate(300 162) scale(1.4)">
          <ellipse cx="0" cy="4" rx="7" ry="5.6" /><circle cx="-8.4" cy="-3" r="3" /><circle cx="-3" cy="-7.6" r="3.1" /><circle cx="3" cy="-7.6" r="3.1" /><circle cx="8.4" cy="-3" r="3" />
        </g>

        {/* Rug */}
        <ellipse cx="300" cy="468" rx="236" ry="40" fill="#2f6b4f" />
        <ellipse cx="300" cy="468" rx="200" ry="29" fill="none" stroke="#f2c14e" strokeWidth="5" />
        <ellipse cx="300" cy="468" rx="236" ry="40" fill="none" />

        {/* Armchair */}
        <path d="M184 396v-120q0 -44 44 -44h144q44 0 44 44v120z" fill="#3d8a6b" />
        <path d="M232 262q68 -14 136 0" fill="none" stroke="#2f6b4f" strokeWidth="4" />
        <rect x="196" y="392" width="208" height="50" rx="20" fill="#4a9a79" />
        <rect x="146" y="330" width="66" height="116" rx="30" fill="#3d8a6b" />
        <rect x="388" y="330" width="66" height="116" rx="30" fill="#3d8a6b" />
        <path d="M170 446v20h18v-20M412 446v20h18v-20" fill="#8a5a33" />

        {/* Candle on the left, books and a mug on the right */}
        <ellipse cx="92" cy="458" rx="34" ry="9" fill="#f2c14e" />
        <rect x="76" y="404" width="32" height="54" rx="4" fill="#fff6dc" />
        <circle cx="92" cy="380" r="34" fill={`url(#${id}g)`} stroke="none" className="room-glow" />
        <path className="room-flame" d="M92 382q10 12 0 20q-10 -8 0 -20z" fill="#f7a234" strokeWidth="2.5" />
        <path d="M92 402v4" strokeWidth="2.5" />
        <rect x="470" y="440" width="78" height="16" rx="3" fill="#d9644a" />
        <rect x="476" y="424" width="68" height="16" rx="3" fill="#4a6fa5" />
        <rect x="472" y="408" width="72" height="16" rx="3" fill="#f2c14e" />
        <path d="M490 408v-28h30v28z" fill="#fff6dc" />
        <path d="M520 386q14 0 12 10t-12 8" fill="none" strokeWidth="4" />
        <g fill="none" stroke="#fff6dc" strokeWidth="3" className="room-steam">
          <path d="M498 372q-6 -8 0 -16t0 -16" /><path d="M512 372q-6 -8 0 -16t0 -16" />
        </g>

        {/* String of lights */}
        <path d="M-10 46Q300 118 610 38" fill="none" strokeWidth="2.5" />
      </g>
      <g>
        {BULBS.map(([x, y], i) => (
          <g key={x}>
            <circle cx={x} cy={y + 12} r="20" fill={`url(#${id}g)`} className="room-bulb" style={{ animationDelay: `${(i % 4) * 0.7}s` }} />
            <rect x={x - 3} y={y} width="6" height="5" rx="1" fill={INK} />
            <circle cx={x} cy={y + 11} r="6.5" fill="#fff1b8" stroke={INK} strokeWidth="2" />
          </g>
        ))}
      </g>
    </svg>
  );
}
