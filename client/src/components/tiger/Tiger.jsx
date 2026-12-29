import { useId } from 'react';
import { PET_STATES } from '../../lib/petStates.js';
import './tiger.css';

/* Pawket's tiger: original artwork drawn as SVG. Its own features are the leaf-shaped
   stripes, the curled tail and the green pocket pouch with a paw clasp (paw + pocket). */

function Eyes({ state }) {
  if (state === 'happy') {
    return (
      <g className="t-line" strokeWidth="6">
        <path d="M103 126q14 -17 28 0" />
        <path d="M189 126q14 -17 28 0" />
      </g>
    );
  }
  const half = state === 'sick';
  return (
    <g className="t-blink">
      {[117, 203].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="124" rx="11" ry="14" className="t-ink" />
          <circle cx={x + 4} cy="118" r="4.2" fill="#fff" />
          <circle cx={x - 4} cy="130" r="2" fill="#fff" />
          {half && <path d={`M${x - 15} 106h30v18q-15 5 -30 0z`} className="t-fur" />}
          {half && <path d={`M${x - 13} 124q13 5 26 0`} className="t-line" strokeWidth="4" />}
        </g>
      ))}
    </g>
  );
}

function Brows({ state }) {
  if (state === 'healthy' || state === 'happy') return null;
  return (
    <g className="t-line" strokeWidth="5">
      <path d="M101 105q9 -9 21 -10" />
      <path d="M219 105q-9 -9 -21 -10" />
    </g>
  );
}

function Mouth({ state }) {
  if (state === 'happy') {
    return (
      <g>
        <path d="M138 155q22 7 44 0q-2 27 -22 27t-22 -27z" className="t-ink" />
        <path d="M147 173q13 -10 26 0q-5 8 -13 8t-13 -8z" fill="#f08a80" />
      </g>
    );
  }
  if (state === 'healthy') return <path d="M160 149v7q-9 11 -20 3M160 156q9 11 20 3" className="t-line" strokeWidth="4.5" />;
  if (state === 'hungry') return <ellipse cx="160" cy="164" rx="8" ry="9" className="t-ink" />;
  if (state === 'dirty') return <path d="M141 164q6 -8 12 0t13 0t13 0" className="t-line" strokeWidth="4.5" />;
  return <path d="M146 167q14 -11 28 0" className="t-line" strokeWidth="4.5" />;
}

function Arms({ state }) {
  const paths = {
    happy: ['M106 226Q74 212 66 178', 'M214 226Q246 212 254 178'],
    hungry: ['M106 226Q96 262 134 262', 'M214 226Q224 262 186 262'],
  };
  const [left, right] = paths[state] ?? ['M108 226Q92 252 100 280', 'M212 226Q228 252 220 280'];
  return (
    <g fill="none" strokeLinecap="round">
      {[left, right].map((d, i) => (
        <g key={d} className={i ? 't-arm t-arm-right' : 't-arm t-arm-left'}>
          <path d={d} stroke="#3a2a1e" strokeWidth="38" />
          <path d={d} stroke="#f2a03d" strokeWidth="28" />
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
    <g fill="#f5b041" stroke="#3a2a1e" strokeWidth="3" strokeLinejoin="round">
      {[[34, 92, 1], [288, 74, 1.2], [276, 158, 0.75]].map(([x, y, s], i) => (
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
        <g className="t-thought" stroke="#3a2a1e" strokeWidth="4">
          <circle cx="252" cy="76" r="5" fill="#fffaf0" />
          <circle cx="263" cy="62" r="7" fill="#fffaf0" />
          <ellipse cx="283" cy="33" rx="34" ry="27" fill="#fffaf0" />
          <path d="M264 34q14 -15 29 0l10 -8v17l-10 -8q-15 14 -29 -1z" fill="#8fc1d4" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="273" cy="32" r="1.6" fill="#3a2a1e" stroke="none" />
        </g>
        <g stroke="#3a2a1e" strokeWidth="5" strokeLinejoin="round">
          <path d="M22 298h62l-9 25h-44z" fill="#24573f" />
          <ellipse cx="53" cy="298" rx="31" ry="7" fill="#183d2c" />
        </g>
      </g>
    );
  }
  if (state === 'dirty') {
    return (
      <g>
        <g fill="#7a5232">
          <path d="M84 146q10 -11 21 -3t15 13t-14 13t-22 -3t0 -20z" />
          <path d="M196 78q8 -9 17 -2t9 13t-15 6t-11 -17z" />
          <path d="M122 268q12 -10 23 -1t6 18t-23 4t-6 -21z" />
          <path d="M194 294q9 -8 18 0t2 15t-20 1t0 -16z" />
          <circle cx="76" cy="174" r="4" /><circle cx="230" cy="99" r="4" /><circle cx="160" cy="292" r="3.5" />
        </g>
        <g className="t-line" strokeWidth="5" stroke="#7a5232" style={{ stroke: '#8a6a45' }}>
          <path className="t-whiff" d="M36 118q-10 -12 0 -24t0 -24" />
          <path className="t-whiff" style={{ animationDelay: '.6s' }} d="M286 128q10 -12 0 -24t0 -24" />
        </g>
      </g>
    );
  }
  if (state === 'sick') {
    return (
      <g>
        <g transform="rotate(24 176 168)" stroke="#3a2a1e" strokeWidth="4">
          <rect x="172" y="161" width="56" height="12" rx="6" fill="#fffaf0" />
          <path d="M178 167h30" stroke="#d1483a" strokeWidth="5" strokeLinecap="round" />
        </g>
        <g className="t-icepack" stroke="#3a2a1e" strokeWidth="5" strokeLinejoin="round">
          <path d="M112 62q48 -32 96 0q8 20 -10 22q-38 -12 -76 0q-18 -2 -10 -22z" fill="#a9d5e3" />
          <path d="M148 48q-4 -18 12 -18t12 18z" fill="#d1483a" />
        </g>
        <path className="t-sweat" d="M256 104q11 16 0 21q-11 -5 0 -21z" fill="#a9d5e3" stroke="#3a2a1e" strokeWidth="3.5" />
      </g>
    );
  }
  return null;
}

/* One-off reactions. Change `reactionKey` to replay the same one. */
function Reaction({ type }) {
  if (type === 'eat') {
    return (
      <g className="t-treat" stroke="#3a2a1e" strokeWidth="4" strokeLinejoin="round">
        <path d="M136 168q24 -26 48 0l16 -13v28l-16 -13q-24 24 -48 -2z" fill="#8fc1d4" />
        <circle cx="150" cy="166" r="2.4" fill="#3a2a1e" stroke="none" />
      </g>
    );
  }
  if (type === 'wash') {
    return (
      <g fill="#dff1f6" fillOpacity=".85" stroke="#5a9db5" strokeWidth="3">
        {[[70, 250, 17], [116, 290, 12], [166, 262, 20], [214, 292, 13], [252, 244, 16], [98, 206, 11], [226, 204, 12]].map(([x, y, r], i) => (
          <circle key={x} cx={x} cy={y} r={r} className="t-bubble" style={{ animationDelay: `${i * 0.09}s` }} />
        ))}
      </g>
    );
  }
  if (type === 'cheer') {
    return (
      <g fill="#e0584c" stroke="#3a2a1e" strokeWidth="3.5" strokeLinejoin="round">
        {[[62, 78, 1], [256, 70, 1.15], [160, 30, 0.9]].map(([x, y, s], i) => (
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
  const clip = useId();
  const sick = pet === 'sick';

  return (
    <svg
      viewBox="0 0 320 340"
      className={`tiger tiger-${pet} ${className}`}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': PET_STATES[pet].alt })}
    >
      <defs>
        <clipPath id={`${clip}h`}>
          <path d="M160 46C218 46 254 78 254 124C254 172 214 198 160 198S66 172 66 124C66 78 102 46 160 46z" />
        </clipPath>
        <clipPath id={`${clip}b`}><path d="M160 176C212 176 230 226 228 268C226 308 200 318 160 318S94 308 92 268C90 226 108 176 160 176z" /></clipPath>
      </defs>

      <ellipse cx="160" cy="320" rx="96" ry="11" fill="#3a2a1e" opacity=".16" />
      <BehindExtras state={pet} />

      <g key={`${reaction ?? 'none'}-${reactionKey}`} className={reaction ? `t-react-${reaction}` : undefined}>
        <g className="t-whole">
          <g className="t-tail" fill="none" strokeLinecap="round">
            <path d="M212 296C268 304 292 264 270 236C254 216 234 232 246 248" stroke="#3a2a1e" strokeWidth="30" />
            <path d="M212 296C268 304 292 264 270 236C254 216 234 232 246 248" stroke="#f2a03d" strokeWidth="20" />
            <path d="M212 296C268 304 292 264 270 236C254 216 234 232 246 248" stroke="#3a2a1e" strokeWidth="20" strokeDasharray="8 19" strokeDashoffset="-30" strokeLinecap="butt" />
          </g>

          <path d="M160 176C212 176 230 226 228 268C226 308 200 318 160 318S94 308 92 268C90 226 108 176 160 176z" className="t-fur t-edge" />
          <g clipPath={`url(#${clip}b)`}>
            <ellipse className="t-belly" cx="160" cy="270" rx="44" ry="50" fill="#fff3dc" />
            <g className="t-ink">
              <path d="M88 238q20 -4 26 6q-14 6 -26 4z" /><path d="M88 262q18 -4 24 6q-14 6 -24 4z" />
              <path d="M232 238q-20 -4 -26 6q14 6 26 4z" /><path d="M232 262q-18 -4 -24 6q14 6 24 4z" />
            </g>
          </g>
          <ellipse cx="124" cy="312" rx="29" ry="15" className="t-fur t-edge" />
          <ellipse cx="196" cy="312" rx="29" ry="15" className="t-fur t-edge" />
          <path d="M115 309v8M125 308v9M187 308v9M197 309v8" className="t-line" strokeWidth="3.5" />

          {/* The pocket pouch */}
          <path d="M112 200Q150 232 204 258" fill="none" stroke="#3a2a1e" strokeWidth="13" />
          <path d="M112 200Q150 232 204 258" fill="none" stroke="#24573f" strokeWidth="6" />

          <Arms state={pet} />

          <g className="t-pouch" stroke="#3a2a1e" strokeWidth="5" strokeLinejoin="round">
            <path d="M176 250h44q5 0 5 5v20q0 16 -16 16h-22q-16 0 -16 -16v-20q0 -5 5 -5z" fill="#2f7352" />
            <path d="M171 254q0 -4 5 -4h44q5 0 5 4q-6 18 -27 18t-27 -18z" fill="#24573f" />
            <circle cx="198" cy="271" r="10" fill="#f5b041" strokeWidth="4" />
            <g stroke="none"><Paw x={198} y={272} s={0.55} fill="#3a2a1e" /></g>
          </g>

          <g className="t-head">
            {[[92, 66, -1], [228, 66, 1]].map(([x, y, side]) => (
              <g key={x} className={side < 0 ? 't-ear t-ear-left' : 't-ear t-ear-right'}>
                <circle cx={x} cy={y} r="27" className="t-fur t-edge" />
                <circle cx={x - side * 2} cy={y + 3} r="14" fill="#fbd3b0" />
              </g>
            ))}
            <path d="M160 46C218 46 254 78 254 124C254 172 214 198 160 198S66 172 66 124C66 78 102 46 160 46z" className="t-fur" />
            <g clipPath={`url(#${clip}h)`}>
              <ellipse cx="78" cy="176" rx="38" ry="33" fill="#fff3dc" />
              <ellipse cx="242" cy="176" rx="38" ry="33" fill="#fff3dc" />
              <ellipse cx="160" cy="172" rx="47" ry="33" fill="#fff3dc" />
              {/* Leaf-shaped stripes */}
              <g className="t-ink">
                <path d="M160 48q10 20 0 38q-10 -18 0 -38z" />
                <path d="M136 50q14 13 10 29q-14 -10 -10 -29z" />
                <path d="M184 50q-14 13 -10 29q14 -10 10 -29z" />
                <path d="M62 112q17 -5 28 5q-14 8 -28 3z" /><path d="M62 136q16 -4 25 6q-13 7 -25 2z" />
                <path d="M258 112q-17 -5 -28 5q14 8 28 3z" /><path d="M258 136q-16 -4 -25 6q13 7 25 2z" />
              </g>
              <circle cx="95" cy="154" r="13" fill={sick ? '#a9c08a' : '#f08a6a'} opacity=".6" />
              <circle cx="225" cy="154" r="13" fill={sick ? '#a9c08a' : '#f08a6a'} opacity=".6" />
            </g>
            <path d="M160 46C218 46 254 78 254 124C254 172 214 198 160 198S66 172 66 124C66 78 102 46 160 46z" fill="none" className="t-edge" />
            <Brows state={pet} />
            <Eyes state={pet} />
            <path d="M148 139q12 -6 24 0q-2 11 -12 12q-10 -1 -12 -12z" fill="#b4513f" className="t-edge-thin" />
            <Mouth state={pet} />
          </g>
          <FrontExtras state={pet} />
        </g>
        <Reaction type={reaction} />
      </g>
    </svg>
  );
}
