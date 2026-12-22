/** The machines, drawn: a front view of a Miele W1 washer and T1 dryer whose display, dial, door, drum, water and warm air follow the real machine.
 *  Everything that moves is CSS (styles.ts) on `data-motion` and `data-door` of the element around the drawing, so a state change never rebuilds it or restarts its motion. */
import { html, svg } from "lit";
import type { TemplateResult } from "lit";
import type { MachineView } from "../core/model.ts";

const HONEYCOMB_DOTS = [{ r: 16, n: 6 }, { r: 27, n: 12 }, { r: 37, n: 16 }].flatMap(({ r, n }) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  return svg`<circle cx=${(100 + Math.cos(a) * r).toFixed(1)} cy=${(128 + Math.sin(a) * r).toFixed(1)} r="1.45" fill="rgba(255,255,255,0.22)"></circle>`;
}));
const DRYER_LOUVERS = Array.from({ length: 9 }, (_, i) => svg`<rect x="108" y=${(212 + i * 5.2).toFixed(1)} width="66" height="2.3" rx="1.15" fill="var(--ml-louver)"></rect>`);

function washer(uid: string, snap: MachineView): TemplateResult {
  const isLit = !snap.isOff || Boolean(snap.alert);
  const startGlow = snap.mobileStart || snap.rawStatus === "programmed" || snap.isRunning;
  const screenColor = snap.alert?.severity === "fault" ? "#f87171" : snap.alert?.severity === "info" ? "#fbbf24" : snap.isFinished ? "#34d399" : isLit ? "#f8fafc" : "rgba(148,163,184,0.32)";
  return html`<svg class="ml-svg" viewBox="5 3 190 262" aria-hidden="true">
<defs>
<linearGradient id="${uid}-wb" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="var(--ml-chassis-hi)"/><stop offset="55%" stop-color="var(--ml-chassis-mid)"/><stop offset="100%" stop-color="var(--ml-chassis-lo)"/></linearGradient>
<linearGradient id="${uid}-wr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="var(--ml-ring-hi)"/><stop offset="50%" stop-color="var(--ml-ring-mid)"/><stop offset="100%" stop-color="var(--ml-ring-lo)"/></linearGradient>
<radialGradient id="${uid}-wd" cx="46%" cy="42%" r="58%"><stop offset="0%" stop-color="#8b95a5"/><stop offset="38%" stop-color="#4e5868"/><stop offset="72%" stop-color="#28303d"/><stop offset="100%" stop-color="#131820"/></radialGradient>
<linearGradient id="${uid}-wg" x1="0.15" y1="0.05" x2="0.85" y2="0.95"><stop offset="0%" stop-color="rgba(255,255,255,0.26)"/><stop offset="32%" stop-color="rgba(255,255,255,0.04)"/><stop offset="100%" stop-color="rgba(0,0,0,0.24)"/></linearGradient>
<clipPath id="${uid}-wp"><circle cx="100" cy="128" r="46"/></clipPath>
</defs>
<circle class="ml-aura ml-aura-wash" cx="100" cy="128" r="76"/>
<rect x="6" y="4" width="188" height="260" rx="8" fill="url(#${uid}-wb)" stroke="var(--ml-chassis-rim)" stroke-width="1.2"/>
<line x1="12" y1="5.5" x2="188" y2="5.5" stroke="rgba(255,255,255,0.6)" stroke-width="1"/>
<path d="M6 58 L38 58 Q50 58 60 51 Q76 41 100 41 L194 41" fill="none" stroke="var(--ml-seam)" stroke-width="1.15"/>
<line x1="69" y1="4.5" x2="69" y2="46.5" stroke="var(--ml-seam)" stroke-width="1"/>
<text x="16" y="18.5" font-family="Georgia,'Times New Roman',serif" font-size="10.2" font-weight="700" letter-spacing="0.4" fill="var(--ml-brand)">Miele</text>
<text x="16" y="29" font-family="system-ui,-apple-system,sans-serif" font-size="5.6" font-weight="600" letter-spacing="0.2" fill="var(--ml-brand-sub)">W1 Excellence</text>
<rect x="17" y="37" width="38" height="12.5" rx="6.25" fill="var(--ml-recess)" stroke="var(--ml-seam)" stroke-width="0.9"/>
<rect x="20" y="39.5" width="32" height="7.5" rx="3.75" fill="var(--ml-recess-in)"/>
<rect x="74" y="9" width="56" height="27" rx="2.5" fill="#0d1117" stroke="rgba(255,255,255,0.12)" stroke-width="0.8"/>
<g fill="${isLit ? "rgba(226,232,240,0.45)" : "rgba(148,163,184,0.16)"}">
<rect x="78" y="13" width="8" height="1.5" rx="0.7"/>
<rect x="78" y="17.5" width="10" height="1.5" rx="0.7" fill="${isLit ? "#ffffff" : "rgba(148,163,184,0.16)"}"/>
<rect x="78" y="22" width="7" height="1.5" rx="0.7"/>
<rect x="78" y="26.5" width="9" height="1.5" rx="0.7"/>
<rect x="78" y="31" width="6" height="1.5" rx="0.7"/>
</g>
<text class="ml-screen-text" x="125" y="21.5" text-anchor="end" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="10.5" font-weight="700" letter-spacing="0.5" fill="${screenColor}">${snap.screenText}</text>
<rect class="ml-start-led" x="111" y="29" width="14" height="3.2" rx="1.6" fill="${startGlow ? "#22c55e" : "rgba(34,197,94,0.22)"}"/>
<g stroke="var(--ml-dial-tick)" stroke-width="0.75" opacity="0.75">
<line x1="143" y1="14" x2="152" y2="17"/><line x1="141" y1="20" x2="150" y2="21"/><line x1="141" y1="26" x2="150" y2="25"/><line x1="143" y1="32" x2="152" y2="29"/>
<line x1="176" y1="17" x2="185" y2="14"/><line x1="178" y1="21" x2="187" y2="20"/><line x1="178" y1="25" x2="187" y2="26"/><line x1="176" y1="29" x2="185" y2="32"/>
</g>
<circle cx="164" cy="23" r="10.5" fill="var(--ml-ring-lo)" opacity="0.55"/>
<g class="ml-dial" style="transform-origin:164px 23px;transform:rotate(${snap.dialAngle}deg)">
<circle cx="164" cy="23" r="9.4" fill="url(#${uid}-wr)" stroke="var(--ml-seam)" stroke-width="0.8"/>
<line x1="164" y1="14.2" x2="164" y2="19.5" stroke="#e87722" stroke-width="2.1" stroke-linecap="round"/>
</g>
<circle cx="100" cy="128" r="74" fill="var(--ml-recess)" opacity="0.55"/>
<circle cx="100" cy="128" r="69" fill="#1a202a" stroke="var(--ml-seam)" stroke-width="1.1" class="ml-cavity"/>
<circle cx="100" cy="128" r="61" fill="#252d3b" stroke="rgba(255,255,255,0.08)" stroke-width="1.1" class="ml-cavity"/>
<rect x="155" y="121" width="5" height="14" rx="2" fill="#94a3b8" opacity="0.75" class="ml-cavity"/>
<circle cx="100" cy="128" r="49" fill="#181e27" stroke="rgba(0,0,0,0.35)" stroke-width="1.4"/>
<g clip-path="url(#${uid}-wp)">
<circle cx="100" cy="128" r="46" fill="url(#${uid}-wd)"/>
<g class="ml-drum" style="transform-origin:100px 128px;">
${HONEYCOMB_DOTS}
<path d="M100 84 L105 112 L95 112 Z" fill="rgba(226,232,240,0.22)"/>
<path d="M62 150 L87 135 L92 143 Z" fill="rgba(226,232,240,0.20)"/>
<path d="M138 150 L108 143 L113 135 Z" fill="rgba(226,232,240,0.20)"/>
<circle cx="100" cy="128" r="10.5" fill="#7a8494" stroke="rgba(255,255,255,0.32)" stroke-width="1"/>
<circle cx="100" cy="128" r="5.5" fill="#434c5b"/>
</g>
<circle class="ml-spin-sheen" cx="100" cy="128" r="34" fill="none" stroke="rgba(226,232,240,0.85)" stroke-width="7" stroke-dasharray="26 18 14 22" style="transform-origin:100px 128px;"/>
<g class="ml-water">
<path class="ml-wave" d="M44 146 Q72 138 100 146 T156 146 L156 178 L44 178 Z" fill="rgba(56,189,248,0.34)"/>
<path class="ml-wave w2" d="M44 150 Q74 157 104 149 T164 150 L164 178 L44 178 Z" fill="rgba(186,230,253,0.22)"/>
</g>
</g>
<ellipse class="ml-cavity" cx="72" cy="130" rx="22" ry="58" fill="rgba(0,0,0,0.28)"/>
<g class="ml-door-leaf ml-door-left">
<path class="ml-door-edge" fill-rule="evenodd" d="M108 57 A71 71 0 1 0 108 199 A71 71 0 1 0 108 57 Z M108 82 A46 46 0 1 1 108 174 A46 46 0 1 1 108 82 Z" fill="var(--ml-ring-lo)" stroke="var(--ml-seam)" stroke-width="0.9"/>
<path class="ml-door-ring" fill-rule="evenodd" d="M100 57 A71 71 0 1 0 100 199 A71 71 0 1 0 100 57 Z M100 82 A46 46 0 1 1 100 174 A46 46 0 1 1 100 82 Z" fill="url(#${uid}-wr)" stroke="var(--ml-seam)" stroke-width="1.2"/>
<circle cx="100" cy="128" r="54" fill="none" stroke="var(--ml-seam)" stroke-width="1" opacity="0.7"/>
<circle cx="100" cy="128" r="46" fill="url(#${uid}-wg)" stroke="rgba(0,0,0,0.28)" stroke-width="1.2"/>
<path d="M68 104 A39 39 0 0 1 124 96" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="3.2" stroke-linecap="round"/>
<path d="M 129 63.5 A 70.5 70.5 0 0 1 151.5 79.5" fill="none" stroke="#e87722" stroke-width="3.4" stroke-linecap="round"/>
</g>
<rect x="15" y="206" width="58" height="48" rx="4" fill="url(#${uid}-wb)" stroke="var(--ml-seam)" stroke-width="1.1"/>
<circle cx="44" cy="218" r="4.5" fill="var(--ml-recess)" stroke="var(--ml-seam)" stroke-width="0.8"/>
</svg>`;
}

function dryer(uid: string, snap: MachineView): TemplateResult {
  const isLit = !snap.isOff || Boolean(snap.alert);
  const startGlow = snap.mobileStart || snap.rawStatus === "programmed" || snap.isRunning;
  const screenColor = snap.alert?.severity === "fault" ? "#f87171" : snap.alert?.severity === "info" ? "#fbbf24" : snap.isFinished ? "#34d399" : isLit ? "#f8fafc" : "rgba(148,163,184,0.32)";
  return html`<svg class="ml-svg" viewBox="5 3 190 262" aria-hidden="true">
<defs>
<linearGradient id="${uid}-db" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="var(--ml-chassis-hi)"/><stop offset="55%" stop-color="var(--ml-chassis-mid)"/><stop offset="100%" stop-color="var(--ml-chassis-lo)"/></linearGradient>
<linearGradient id="${uid}-dd" x1="0.15" y1="0.08" x2="0.85" y2="0.95"><stop offset="0%" stop-color="var(--ml-ring-hi)"/><stop offset="55%" stop-color="var(--ml-ring-mid)"/><stop offset="100%" stop-color="var(--ml-ring-lo)"/></linearGradient>
<radialGradient id="${uid}-dc" cx="50%" cy="45%" r="58%"><stop offset="0%" stop-color="#7c8798"/><stop offset="45%" stop-color="#414b5c"/><stop offset="80%" stop-color="#222936"/><stop offset="100%" stop-color="#11161f"/></radialGradient>
</defs>
<circle class="ml-aura ml-aura-dry" cx="100" cy="128" r="76"/>
<rect x="6" y="4" width="188" height="260" rx="8" fill="url(#${uid}-db)" stroke="var(--ml-chassis-rim)" stroke-width="1.2"/>
<line x1="12" y1="5.5" x2="188" y2="5.5" stroke="rgba(255,255,255,0.6)" stroke-width="1"/>
<path d="M6 58 L38 58 Q50 58 60 51 Q76 41 100 41 L194 41" fill="none" stroke="var(--ml-seam)" stroke-width="1.15"/>
<line x1="69" y1="4.5" x2="69" y2="46.5" stroke="var(--ml-seam)" stroke-width="1"/>
<text x="16" y="18.5" font-family="Georgia,'Times New Roman',serif" font-size="10.2" font-weight="700" letter-spacing="0.4" fill="var(--ml-brand)">Miele</text>
<text x="16" y="29" font-family="system-ui,-apple-system,sans-serif" font-size="5.6" font-weight="600" letter-spacing="0.2" fill="var(--ml-brand-sub)">T1 Excellence</text>
<rect x="17" y="37" width="38" height="12.5" rx="6.25" fill="var(--ml-recess)" stroke="var(--ml-seam)" stroke-width="0.9"/>
<rect x="20" y="39.5" width="32" height="7.5" rx="3.75" fill="var(--ml-recess-in)"/>
<rect x="74" y="9" width="56" height="27" rx="2.5" fill="#0d1117" stroke="rgba(255,255,255,0.12)" stroke-width="0.8"/>
<g fill="${isLit ? "rgba(226,232,240,0.45)" : "rgba(148,163,184,0.16)"}">
<rect x="78" y="13.5" width="9" height="1.5" rx="0.7"/>
<rect x="78" y="19" width="11" height="1.5" rx="0.7" fill="${isLit ? "#ffffff" : "rgba(148,163,184,0.16)"}"/>
<rect x="78" y="24.5" width="8" height="1.5" rx="0.7"/>
<rect x="78" y="30" width="10" height="1.5" rx="0.7"/>
</g>
<circle cx="94" cy="13" r="1.5" fill="${snap.isRunning ? "#fbbf24" : isLit ? "rgba(226,232,240,0.45)" : "rgba(148,163,184,0.16)"}"/>
<text class="ml-screen-text" x="125" y="21.5" text-anchor="end" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="10.5" font-weight="700" letter-spacing="0.5" fill="${screenColor}">${snap.screenText}</text>
<rect class="ml-start-led" x="111" y="29" width="14" height="3.2" rx="1.6" fill="${startGlow ? "#22c55e" : "rgba(34,197,94,0.22)"}"/>
<g stroke="var(--ml-dial-tick)" stroke-width="0.75" opacity="0.75">
<line x1="143" y1="14" x2="152" y2="17"/><line x1="141" y1="20" x2="150" y2="21"/><line x1="141" y1="26" x2="150" y2="25"/><line x1="143" y1="32" x2="152" y2="29"/>
<line x1="176" y1="17" x2="185" y2="14"/><line x1="178" y1="21" x2="187" y2="20"/><line x1="178" y1="25" x2="187" y2="26"/><line x1="176" y1="29" x2="185" y2="32"/>
</g>
<circle cx="164" cy="23" r="10.5" fill="var(--ml-ring-lo)" opacity="0.55"/>
<g class="ml-dial" style="transform-origin:164px 23px;transform:rotate(${snap.dialAngle}deg)">
<circle cx="164" cy="23" r="9.4" fill="url(#${uid}-dd)" stroke="var(--ml-seam)" stroke-width="0.8"/>
<line x1="164" y1="14.2" x2="164" y2="19.5" stroke="#e87722" stroke-width="2.1" stroke-linecap="round"/>
</g>
<circle cx="100" cy="128" r="74" fill="var(--ml-recess)" opacity="0.55"/>
<g class="ml-cavity">
<circle cx="100" cy="128" r="69" fill="#1a202a" stroke="var(--ml-seam)" stroke-width="1.2"/>
<circle cx="100" cy="128" r="61" fill="#262f3d" stroke="rgba(255,255,255,0.08)" stroke-width="1.2"/>
<circle cx="100" cy="128" r="53" fill="url(#${uid}-dc)" stroke="rgba(0,0,0,0.48)" stroke-width="1.4"/>
<path d="M74 174 Q100 186 126 174 L122 183 Q100 192 78 183 Z" fill="#475569" stroke="rgba(255,255,255,0.16)" stroke-width="0.8"/>
<rect x="40" y="121" width="5" height="14" rx="2" fill="#94a3b8" opacity="0.75"/>
<ellipse class="ml-open-shadow" cx="124" cy="134" rx="28" ry="62" fill="rgba(0,0,0,0.34)"/>
</g>
<g class="ml-door-leaf ml-door-right">
<circle class="ml-door-edge" cx="92" cy="128" r="71" fill="var(--ml-ring-lo)" stroke="var(--ml-seam)" stroke-width="1"/>
<circle class="ml-door-ring" cx="100" cy="128" r="71" fill="url(#${uid}-dd)" stroke="var(--ml-seam)" stroke-width="1.2"/>
<circle cx="100" cy="128" r="59.5" fill="none" stroke="var(--ml-seam)" stroke-width="0.9" opacity="0.65"/>
<circle class="ml-dry-pulse" cx="100" cy="128" r="65" fill="none" stroke="#e87722" stroke-width="1.6"/>
<path d="M 48.5 79.5 A 70.5 70.5 0 0 1 71 63.5" fill="none" stroke="#e87722" stroke-width="3.4" stroke-linecap="round"/>
</g>
<rect x="14" y="206" width="84" height="50" rx="3.5" fill="url(#${uid}-db)" stroke="var(--ml-seam)" stroke-width="1.05"/>
<circle cx="88" cy="231" r="4.3" fill="var(--ml-recess)" stroke="var(--ml-seam)" stroke-width="0.7"/>
<rect x="100" y="206" width="84" height="50" rx="3.5" fill="url(#${uid}-db)" stroke="var(--ml-seam)" stroke-width="1.05"/>
<g class="ml-louver-group">${DRYER_LOUVERS}</g>
<g class="ml-heat-waves" fill="none" stroke="#e87722" stroke-width="1.8" stroke-linecap="round">
<path class="ml-heat" d="M122 250 Q119 239 124 228 T122 210"/>
<path class="ml-heat h2" d="M141 250 Q138 239 143 228 T141 210"/>
<path class="ml-heat h3" d="M160 250 Q157 239 162 228 T160 210"/>
</g>
</svg>`;
}

export const machineArt = (uid: string, view: MachineView): TemplateResult => (view.appliance === "dryer" ? dryer(uid, view) : washer(uid, view));
