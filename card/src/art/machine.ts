/** The machines, drawn: a front view of a Miele W1 washer and T1 dryer that shows what is happening (drum, water, warm air, door, dial, display).
 *  Product colours are fixed on purpose: the machines are white in every theme. Everything that moves is CSS on `data-motion`, so a state change never rebuilds the drawing. */
import { css, svg } from "lit";
import type { TemplateResult } from "lit";
import type { Appliance } from "../core/config.ts";
import type { MachineView } from "../core/model.ts";

const HOLES = [[16, 6], [27, 12], [37, 16]].flatMap(([r, n]) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  return svg`<circle cx=${(100 + Math.cos(a) * r).toFixed(1)} cy=${(128 + Math.sin(a) * r).toFixed(1)} r="1.45" />`;
}));
const LOUVRES = Array.from({ length: 9 }, (_, i) => svg`<rect x="108" y=${(212 + i * 5.2).toFixed(1)} width="66" height="2.3" rx="1.15" />`);
const TICKS = [[143, 14, 152, 17], [141, 20, 150, 21], [141, 26, 150, 25], [143, 32, 152, 29], [176, 17, 185, 14], [178, 21, 187, 20], [178, 25, 187, 26], [176, 29, 185, 32]].map(([a, b, c, d]) => svg`<line x1=${a} y1=${b} x2=${c} y2=${d} />`);

const drum = (id: string) => svg`
  <g clip-path="url(#${id}-port)">
    <circle cx="100" cy="128" r="46" fill="url(#${id}-drum)" />
    <g class="drum">
      <g fill="#fff" fill-opacity=".22">${HOLES}</g>
      <g fill="#e2e8f0" fill-opacity=".22"><path d="M100 84l5 28h-10z" /><path d="M62 150l25-15 5 8z" /><path d="M138 150l-30-7 5-8z" /></g>
      <circle cx="100" cy="128" r="10.5" fill="#7a8494" stroke="#fff" stroke-opacity=".32" /><circle cx="100" cy="128" r="5.5" fill="#434c5b" />
    </g>
    <circle class="blur-ring" cx="100" cy="128" r="34" fill="none" stroke="#e2e8f0" stroke-width="7" stroke-dasharray="26 18 14 22" />
    <g class="water"><path d="M30 146q28-8 56 0t56 0 42 0v40H30z" fill="#38bdf8" fill-opacity=".42" /><path class="w2" d="M30 151q30 7 60-1t60 1 34 0v36H30z" fill="#bae6fd" fill-opacity=".3" /></g>
    <g class="warm"><circle cx="100" cy="128" r="46" fill="url(#${id}-warm)" /></g>
  </g>`;

const washerFront = (id: string) => svg`
  <circle cx="100" cy="128" r="69" fill="#1a202a" /><circle cx="100" cy="128" r="49" fill="#181e27" />
  ${drum(id)}
  <g class="leaf left">
    <path fill-rule="evenodd" d="M100 57a71 71 0 1 0 0 142 71 71 0 1 0 0-142zm0 25a46 46 0 1 1 0 92 46 46 0 1 1 0-92z" fill="url(#${id}-ring)" stroke="#0f172a" stroke-opacity=".22" stroke-width="1.2" />
    <circle cx="100" cy="128" r="54" fill="none" stroke="#0f172a" stroke-opacity=".16" />
    <circle cx="100" cy="128" r="46" fill="url(#${id}-glass)" stroke="#000" stroke-opacity=".28" stroke-width="1.2" />
    <path d="M68 104a39 39 0 0 1 56-8" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="3.2" stroke-linecap="round" />
    <path d="M129 63.5a70.5 70.5 0 0 1 22.5 16" fill="none" stroke="#e87722" stroke-width="3.6" stroke-linecap="round" />
  </g>
  <rect x="15" y="206" width="58" height="48" rx="4" fill="url(#${id}-body)" stroke="#0f172a" stroke-opacity=".2" /><circle cx="44" cy="218" r="4.5" fill="#94a3b8" fill-opacity=".5" />`;

const dryerFront = (id: string) => svg`
  <circle cx="100" cy="128" r="69" fill="#1a202a" />
  ${drum(id)}
  <g class="leaf right">
    <circle cx="100" cy="128" r="71" fill="url(#${id}-ring)" stroke="#0f172a" stroke-opacity=".22" stroke-width="1.2" />
    <circle cx="100" cy="128" r="59.5" fill="none" stroke="#0f172a" stroke-opacity=".14" />
    <circle class="glow" cx="100" cy="128" r="65" fill="none" stroke="#f08a2e" stroke-width="3" />
    <path d="M48.5 79.5a70.5 70.5 0 0 1 22.5-16" fill="none" stroke="#e87722" stroke-width="3.6" stroke-linecap="round" />
  </g>
  <g fill="url(#${id}-body)" stroke="#0f172a" stroke-opacity=".2"><rect x="14" y="206" width="84" height="50" rx="3.5" /><rect x="100" y="206" width="84" height="50" rx="3.5" /></g>
  <circle cx="88" cy="231" r="4.3" fill="#94a3b8" fill-opacity=".5" /><g fill="#475569" fill-opacity=".45">${LOUVRES}</g>`;

export function machineArt(id: string, appliance: Appliance, a: MachineView["art"]): TemplateResult {
  return svg`<svg class="machine" viewBox="5 3 190 262" aria-hidden="true" focusable="false" data-motion=${a.motion} data-door=${a.doorOpen ? "open" : "closed"} data-lit=${a.lit ? "1" : "0"}>
    <defs>
      <linearGradient id="${id}-body" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fbfcfd" /><stop offset=".55" stop-color="#e9edf2" /><stop offset="1" stop-color="#d0d7e1" /></linearGradient>
      <linearGradient id="${id}-ring" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" /><stop offset=".5" stop-color="#eef1f5" /><stop offset="1" stop-color="#cdd4df" /></linearGradient>
      <radialGradient id="${id}-drum" cx=".46" cy=".42" r=".58"><stop stop-color="#8b95a5" /><stop offset=".38" stop-color="#4e5868" /><stop offset=".72" stop-color="#28303d" /><stop offset="1" stop-color="#131820" /></radialGradient>
      <radialGradient id="${id}-warm"><stop offset=".2" stop-color="#ffb45c" stop-opacity=".75" /><stop offset="1" stop-color="#e87722" stop-opacity=".12" /></radialGradient>
      <linearGradient id="${id}-glass" x1=".15" y1=".05" x2=".85" y2=".95"><stop stop-color="#fff" stop-opacity=".26" /><stop offset=".32" stop-color="#fff" stop-opacity=".04" /><stop offset="1" stop-opacity=".24" /></linearGradient>
      <clipPath id="${id}-port"><circle cx="100" cy="128" r="46" /></clipPath>
    </defs>
    <rect x="6" y="4" width="188" height="260" rx="8" fill="url(#${id}-body)" stroke="#0f172a" stroke-opacity=".16" stroke-width="1.2" />
    <path d="M6 58h32q12 0 22-7 16-10 40-10h94M69 4.5v42" fill="none" stroke="#0f172a" stroke-opacity=".2" />
    <text x="16" y="21" font-family="Georgia,'Times New Roman',serif" font-size="11" font-weight="700" fill="#8c1d2f">Miele</text>
    <rect x="17" y="35" width="38" height="12.5" rx="6.25" fill="#94a3b8" fill-opacity=".32" />
    <rect x="74" y="9" width="56" height="27" rx="3" fill="#0d1117" />
    <text class="screen" data-tone=${a.screenTone} x="102" y="27" text-anchor="middle" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="15" font-weight="700">${a.screen}</text>
    <rect class="start" data-on=${a.startLit ? "1" : "0"} x="95" y="31.5" width="14" height="2.6" rx="1.3" />
    <g stroke="#475569" stroke-width=".75" stroke-opacity=".7">${TICKS}</g>
    <g class="dial" style="transform:rotate(${a.dial}deg)"><circle cx="164" cy="23" r="9.8" fill="url(#${id}-ring)" stroke="#0f172a" stroke-opacity=".25" /><path d="M164 14.2v5.3" stroke="#e87722" stroke-width="2.2" stroke-linecap="round" /></g>
    <circle cx="100" cy="128" r="74" fill="#94a3b8" fill-opacity=".22" />
    ${appliance === "dryer" ? dryerFront(id) : washerFront(id)}
  </svg>` as TemplateResult;
}

/** Only `transform` and `opacity` are animated. `.asleep` (the card is off screen) and reduced motion stop everything. */
export const machineStyles = css`
  .machine { display: block; width: 100%; height: auto; }
  .screen { fill: #f8fafc; }
  .screen[data-tone="danger"] { fill: #f87171; }
  .screen[data-tone="positive"] { fill: #4ade80; }
  .start { fill: #22c55e; fill-opacity: .22; }
  .start[data-on="1"] { fill-opacity: 1; }
  .dial { transform-box: view-box; transform-origin: 164px 23px; transition: transform var(--lu-motion-scroll, 300ms) var(--lu-ease, ease-out); }
  .drum, .blur-ring { transform-box: view-box; transform-origin: 100px 128px; }
  .water, .warm, .blur-ring, .glow { opacity: 0; transition: opacity var(--lu-motion-scroll, 300ms) linear; }
  .leaf { transform-box: view-box; transition: transform var(--lu-motion-scroll, 300ms) var(--lu-ease, ease-out); }
  .leaf.left { transform-origin: 29px 128px; }
  .leaf.right { transform-origin: 171px 128px; }
  [data-door="open"] .leaf { transform: scaleX(.4); }
  [data-motion="wash"] .water, [data-motion="spin"] .blur-ring { opacity: 1; }
  [data-motion="spin"] .blur-ring { opacity: .3; animation: lb-turn .5s linear infinite; }
  [data-motion="spin"] .drum { animation: lb-turn .7s linear infinite; }
  [data-motion="wash"] .drum { animation: lb-tumble 5s ease-in-out infinite; }
  [data-motion="wash"] .water path { animation: lb-slosh 3s ease-in-out infinite; }
  [data-motion="wash"] .water .w2 { animation-duration: 3.8s; animation-direction: reverse; }
  [data-motion="dry"] .glow { opacity: .8; animation: lb-breathe 3s ease-in-out infinite; }
  [data-motion="dry"] .warm { opacity: 1; }
  .asleep * { animation-play-state: paused !important; }
  @keyframes lb-turn { to { transform: rotate(360deg); } }
  @keyframes lb-tumble { 0% { transform: rotate(0); } 45%, 55% { transform: rotate(220deg); } 95%, 100% { transform: rotate(0); } }
  @keyframes lb-slosh { 0%, 100% { transform: translateX(-6px); } 50% { transform: translateX(6px); } }
  @keyframes lb-breathe { 0%, 100% { opacity: .3; } 50% { opacity: .85; } }
  @media (prefers-reduced-motion: reduce) { .machine * { animation: none !important; transition: none !important; } }
`;
