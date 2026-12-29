import { useId } from 'react';
import { PET_STATES } from '../../lib/petStates.js';
import './tiger.css';

/* Pawket's tiger: original artwork drawn as SVG, in a chunky, hand-drawn style
   (wobbly ink outline, flat colours). Its own features are the leaf-shaped stripes,
   the curled tail and the green pocket pouch with a paw clasp (paw + pocket). */

const INK = '#2b2118';
const FUR = '#f5a524';
const CREAM = '#fff7ea';

const HEAD = 'M160 44C226 44 262 82 262 128C262 146 268 153 274 159L258 163C262 170 261 177 255 183C235 201 200 208 160 208S85 201 65 183C59 177 58 170 62 163L46 159C52 153 58 146 58 128C58 82 94 44 160 44z';
const BODY = 'M160 166C232 166 262 222 258 270C254 312 220 326 160 326S66 312 62 270C58 222 88 166 160 166z';
const TAIL = 'M236 302C294 310 312 262 290 236C274 216 252 232 264 248';

function Eyes({ state }) {
  if (state === 'happy') {
    return (
      <g className="t-line" strokeWidth="6">
        <path d="M106 130q12 -15 24 0" />
        <path d="M190 130q12 -15 24 0" />
      </g>
    );
  }
  const half = state === 'sick';
  return (
    <g className="t-blink">
      {[118, 202].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="128" rx="11" ry="13" className="t-ink" />
          <circle cx={x + 3.5} cy="123" r="4" fill="#fff" />
          {half && <path d={`M${x - 15} 110h30v18q-15 5 -30 0z`} className="t-fur" />}
          {half && <path d={`M${x - 13} 128q13 5 26 0`} className="t-line" strokeWidth="4" />}
        </g>
      ))}
    </g>
  );
}

function Brows({ state }) {
  if (state === 'healthy' || state === 'happy') return null;
  return (
    <g className="t-line" strokeWidth="5">
      <path d="M102 108q9 -8 20 -9" />
      <path d="M218 108q-9 -8 -20 -9" />
    </g>
  );
}

function Mouth({ state }) {
  if (state === 'happy') {
    return (
      <g>
        <path d="M140 158q20 6 40 0q-2 24 -20 24t-20 -24z" className="t-ink" />
        <path d="M148 174q12 -9 24 0q-5 7 -12 7t-12 -7z" fill="#f08a80" />
      </g>
    );
  }
  if (state === 'healthy') return <path d="M160 152v6q-8 10 -18 3M160 158q8 10 18 3" className="t-line" strokeWidth="4.5" />;
  if (state === 'hungry') return <ellipse cx="160" cy="167" rx="7.5" ry="8.5" className="t-ink" />;
  if (state === 'dirty') return <path d="M142 166q6 -7 12 0t12 0t12 0" className="t-line" strokeWidth="4.5" />;
  return <path d="M147 170q13 -10 26 0" className="t-line" strokeWidth="4.5" />;
}

function Arms({ state }) {
  const paths = {
    happy: ['M100 222Q70 206 64 174', 'M220 222Q250 206 256 174'],
    hungry: ['M98 222Q92 262 132 262', 'M222 222Q228 262 188 262'],
  };
  const [left, right] = paths[state] ?? ['M98 220Q86 250 106 270', 'M222 220Q234 250 214 270'];
  return (
    <g fill="none" strokeLinecap="round">
      {[left, right].map((d, i) => (
        <g key={d} className={i ? 't-arm t-arm-right' : 't-arm t-arm-left'}>
          <path d={d} stroke={INK} strokeWidth="42" />
          <path d={d} stroke={FUR} strokeWidth="31" />
        </g>
      ))}
    </g>
  );
}

const Paw = ({ x, y, s = 1, fill }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill}>
    <ellipse cx="0" cy="4" rx="7" ry="5.6" />
    <circle cx="-8.4" cy="-3" r="3" /><circle cx="-3" cy="-7.6" r="3.1" />
    <circle cx="3" cy="-7.6" r="3.1" /><circle cx="8.4" cy="-3" r="3" />
  </g>
);

function BehindExtras({ state }) {
  if (state !== 'happy') return null;
  return (
    <g fill="#f7c948" stroke={INK} strokeWidth="3" strokeLinejoin="round">
      {[[26, 96, 1], [296, 80, 1.2], [290, 170, 0.75]].map(([x, y, s], i) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <path className="t-spark" style={{ animationDelay: `${i * 0.35}s` }} d="M0 -15Q2 -2 14 0Q2 2 0 15Q-2 2 -14 0Q-2 -2 0 -15z" />
        </g>
      ))}
    </g>
  );
}

function FrontExtras({ state }) {
  if (state === 'hungry') {
    return (
      <g>
        <g className="t-thought" stroke={INK} strokeWidth="4">
          <circle cx="270" cy="84" r="5" fill={CREAM} />
          <circle cx="282" cy="68" r="7" fill={CREAM} />
          <ellipse cx="300" cy="36" rx="34" ry="27" fill={CREAM} />
          <path d="M281 37q14 -15 29 0l10 -8v17l-10 -8q-15 14 -29 -1z" fill="#8fc1d4" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="290" cy="35" r="1.6" fill={INK} stroke="none" />
        </g>
        <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
          <path d="M-8 300h60l-9 25h-42z" fill="#24573f" />
          <ellipse cx="22" cy="300" rx="30" ry="7" fill="#183d2c" />
        </g>
      </g>
    );
  }
  if (state === 'dirty') {
    return (
      <g>
        <g fill="#7a5232">
          <path d="M80 150q10 -11 21 -3t15 13t-14 13t-22 -3t0 -20z" />
          <path d="M196 72q8 -9 17 -2t9 13t-15 6t-11 -17z" />
          <path d="M116 280q12 -10 23 -1t6 18t-23 4t-6 -21z" />
          <path d="M196 298q9 -8 18 0t2 15t-20 1t0 -16z" />
          <circle cx="72" cy="178" r="4" /><circle cx="232" cy="96" r="4" /><circle cx="160" cy="300" r="3.5" />
        </g>
        <g className="t-line" strokeWidth="5" style={{ stroke: '#8a6a45' }}>
          <path className="t-whiff" d="M28 118q-10 -12 0 -24t0 -24" />
          <path className="t-whiff" style={{ animationDelay: '.6s' }} d="M294 128q10 -12 0 -24t0 -24" />
        </g>
      </g>
    );
  }
  if (state === 'sick') {
    return (
      <g>
        <g transform="rotate(24 176 170)" stroke={INK} strokeWidth="4">
          <rect x="172" y="164" width="56" height="12" rx="6" fill={CREAM} />
          <path d="M178 170h30" stroke="#d1483a" strokeWidth="5" strokeLinecap="round" />
        </g>
        <g className="t-icepack" stroke={INK} strokeWidth="5" strokeLinejoin="round">
          <path d="M112 60q48 -32 96 0q8 20 -10 22q-38 -12 -76 0q-18 -2 -10 -22z" fill="#a9d5e3" />
          <path d="M148 46q-4 -18 12 -18t12 18z" fill="#d1483a" />
        </g>
        <path className="t-sweat" d="M262 104q11 16 0 21q-11 -5 0 -21z" fill="#a9d5e3" stroke={INK} strokeWidth="3.5" />
      </g>
    );
  }
  return null;
}

/* One-off reactions. Change `reactionKey` to replay the same one. */
function Reaction({ type }) {
  if (type === 'eat') {
    return (
      <g className="t-treat" stroke={INK} strokeWidth="4" strokeLinejoin="round">
        <path d="M136 170q24 -26 48 0l16 -13v28l-16 -13q-24 24 -48 -2z" fill="#8fc1d4" />
        <circle cx="150" cy="168" r="2.4" fill={INK} stroke="none" />
      </g>
    );
  }
  if (type === 'wash') {
    return (
      <g fill="#dff1f6" fillOpacity=".85" stroke="#5a9db5" strokeWidth="3">
        {[[62, 250, 17], [112, 292, 12], [166, 262, 20], [214, 294, 13], [258, 244, 16], [92, 206, 11], [230, 204, 12]].map(([x, y, r], i) => (
          <circle key={x} cx={x} cy={y} r={r} className="t-bubble" style={{ animationDelay: `${i * 0.09}s` }} />
        ))}
      </g>
    );
  }
  if (type === 'cheer') {
    return (
      <g fill="#e0584c" stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
        {[[54, 74, 1], [266, 66, 1.15], [160, 22, 0.9]].map(([x, y, s], i) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
            <path className="t-heart" style={{ animationDelay: `${i * 0.12}s` }} d="M0 12Q-17 0 -12 -9Q-5 -16 0 -6Q5 -16 12 -9Q17 0 0 12z" />
          </g>
        ))}
      </g>
    );
  }
  return null;
}

/**
 * @param {'healthy'|'happy'|'hungry'|'dirty'|'sick'} state from the server
 * @param {'eat'|'wash'|'cheer'} [reaction] plays once
 * @param {number|string} [reactionKey] change it to play a reaction again
 */
export default function Tiger({ state = 'healthy', reaction, reactionKey = 0, className = '', decorative = false }) {
  const pet = PET_STATES[state] ? state : 'healthy';
  const id = useId();
  const sick = pet === 'sick';

  return (
    <svg
      viewBox="0 0 320 340"
      className={`tiger tiger-${pet} ${className}`}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': PET_STATES[pet].alt })}
    >
      <defs>
        <clipPath id={`${id}h`}><path d={HEAD} /></clipPath>
        <clipPath id={`${id}b`}><path d={BODY} /></clipPath>
        {/* Gives every line a slightly wobbly, hand-inked edge. */}
        <filter id={`${id}r`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="3.2" />
        </filter>
      </defs>

      <ellipse cx="160" cy="328" rx="104" ry="10" fill={INK} opacity=".16" />

      <g filter={`url(#${id}r)`}>
        <BehindExtras state={pet} />

        <g key={`${reaction ?? 'none'}-${reactionKey}`} className={reaction ? `t-react-${reaction}` : undefined}>
          <g className="t-whole">
            <g className="t-tail" fill="none" strokeLinecap="round">
              <path d={TAIL} stroke={INK} strokeWidth="32" />
              <path d={TAIL} stroke={FUR} strokeWidth="21" />
              <path d={TAIL} stroke={INK} strokeWidth="21" strokeDasharray="7 20" strokeDashoffset="-30" strokeLinecap="butt" />
            </g>

            <path d={BODY} className="t-fur t-edge" />
            <g clipPath={`url(#${id}b)`}>
              <ellipse className="t-belly" cx="160" cy="276" rx="60" ry="50" fill={CREAM} />
              <g className="t-ink">
                <path d="M56 232q22 -4 30 6q-16 7 -30 4z" /><path d="M54 260q20 -4 28 6q-15 7 -28 4z" />
                <path d="M264 232q-22 -4 -30 6q16 7 30 4z" /><path d="M266 260q-20 -4 -28 6q15 7 28 4z" />
              </g>
            </g>
            <ellipse cx="116" cy="318" rx="31" ry="16" className="t-fur t-edge" />
            <ellipse cx="204" cy="318" rx="31" ry="16" className="t-fur t-edge" />
            <path d="M107 315v8M117 314v9M195 314v9M205 315v8" className="t-line" strokeWidth="3.5" />

            {/* The pocket pouch */}
            <path d="M110 198Q150 232 206 262" fill="none" stroke={INK} strokeWidth="13" />
            <path d="M110 198Q150 232 206 262" fill="none" stroke="#24573f" strokeWidth="6" />

            <Arms state={pet} />

            <g className="t-pouch" stroke={INK} strokeWidth="5" strokeLinejoin="round">
              <path d="M178 254h44q5 0 5 5v20q0 16 -16 16h-22q-16 0 -16 -16v-20q0 -5 5 -5z" fill="#2f7352" />
              <path d="M173 258q0 -4 5 -4h44q5 0 5 4q-6 18 -27 18t-27 -18z" fill="#24573f" />
              <circle cx="200" cy="275" r="10" fill="#f7c948" strokeWidth="4" />
              <g stroke="none"><Paw x={200} y={276} s={0.55} fill={INK} /></g>
            </g>

            <g className="t-head">
              {[[90, 68, -1], [230, 68, 1]].map(([x, y, side]) => (
                <g key={x} className={side < 0 ? 't-ear t-ear-left' : 't-ear t-ear-right'}>
                  <circle cx={x} cy={y} r="26" className="t-fur t-edge" />
                  <circle cx={x - side * 2} cy={y + 3} r="13" fill="#f7c6a8" />
                </g>
              ))}
              <path d={HEAD} className="t-fur" />
              <g clipPath={`url(#${id}h)`}>
                <ellipse cx="72" cy="184" rx="40" ry="34" fill={CREAM} />
                <ellipse cx="248" cy="184" rx="40" ry="34" fill={CREAM} />
                <ellipse cx="160" cy="174" rx="52" ry="36" fill={CREAM} />
                {/* Leaf-shaped stripes */}
                <g className="t-ink">
                  <path d="M160 44q11 21 0 40q-11 -19 0 -40z" />
                  <path d="M134 48q15 13 11 30q-15 -10 -11 -30z" />
                  <path d="M186 48q-15 13 -11 30q15 -10 11 -30z" />
                  <path d="M54 112q18 -5 30 5q-15 8 -30 3z" /><path d="M54 138q17 -4 27 6q-14 7 -27 2z" />
                  <path d="M266 112q-18 -5 -30 5q15 8 30 3z" /><path d="M266 138q-17 -4 -27 6q14 7 27 2z" />
                </g>
                <ellipse cx="94" cy="158" rx="14" ry="10" fill={sick ? '#a9c08a' : '#f08a6a'} opacity=".6" />
                <ellipse cx="226" cy="158" rx="14" ry="10" fill={sick ? '#a9c08a' : '#f08a6a'} opacity=".6" />
              </g>
              <path d={HEAD} fill="none" className="t-edge" />
              <Brows state={pet} />
              <Eyes state={pet} />
              <path d="M150 142q10 -5 20 0q-2 9 -10 10q-8 -1 -10 -10z" fill="#b4513f" className="t-edge-thin" />
              <Mouth state={pet} />
            </g>
            <FrontExtras state={pet} />
          </g>
          <Reaction type={reaction} />
        </g>
      </g>
    </svg>
  );
}
