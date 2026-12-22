/** The card's look. Surfaces, text, radius and font come from the Home Assistant theme; the machines and their two colours (water blue, warm amber) are the card's own. */
import { css } from "lit";

export const styles = css`
:host{display:block;container-type:inline-size;--ml-accent:#e87722;--ml-wash:#38bdf8;--ml-dry:#f59e0b;--ml-done:#10b981;--ml-danger:#ef4444;--ml-warn:#f59e0b;--ml-surface:color-mix(in srgb,var(--primary-text-color) 4.5%,transparent);--ml-surface-hover:color-mix(in srgb,var(--primary-text-color) 9%,transparent);--ml-border:color-mix(in srgb,var(--primary-text-color) 11%,transparent);--ml-border-strong:color-mix(in srgb,var(--primary-text-color) 20%,transparent);--ml-radius:var(--ha-card-border-radius,14px);--ml-ease:cubic-bezier(0.16,1,0.3,1);--ml-chassis-hi:#f2f4f7;--ml-chassis-mid:#e4e8ee;--ml-chassis-lo:#cfd5df;--ml-chassis-rim:rgba(255,255,255,0.24);--ml-ring-hi:#ffffff;--ml-ring-mid:#eef1f5;--ml-ring-lo:#d2d8e2;--ml-seam:rgba(15,23,42,0.22);--ml-recess:rgba(15,23,42,0.13);--ml-recess-in:rgba(15,23,42,0.08);--ml-brand:rgba(30,41,59,0.62);--ml-brand-sub:rgba(51,65,85,0.56);--ml-dial-tick:rgba(30,41,59,0.44);--ml-louver:rgba(30,41,59,0.26);}
:host([data-theme="light"]){--ml-wash:#0284c7;--ml-dry:#d97706;--ml-done:#059669;--ml-danger:#dc2626;--ml-surface:color-mix(in srgb,var(--primary-text-color) 3.8%,transparent);--ml-surface-hover:color-mix(in srgb,var(--primary-text-color) 7.5%,transparent);--ml-chassis-hi:#fbfcfd;--ml-chassis-mid:#eff2f6;--ml-chassis-lo:#dde3ec;--ml-chassis-rim:rgba(15,23,42,0.16);}
*{box-sizing:border-box;}
ha-card{overflow:hidden;border-radius:var(--ml-radius);color:var(--primary-text-color);font-family:var(--ha-font-family-body,system-ui,-apple-system,sans-serif);}
ha-card[data-layout="stacked"]{max-width:840px;margin:0 auto;}
.ml-pair-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 18px 11px;border-bottom:1px solid var(--ml-border);min-width:0;}
.ml-pair-title-wrap{display:flex;align-items:baseline;gap:8px;min-width:0;}
.ml-pair-title{margin:0;font-size:1.04rem;font-weight:600;letter-spacing:-0.015em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ml-pair-sub{overflow:hidden;text-overflow:ellipsis;font-size:0.84rem;color:var(--secondary-text-color);white-space:nowrap;}
.ml-head-badges{display:flex;align-items:center;gap:8px;flex-shrink:0;}
.ml-leak-pill{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:2px 11px;border-radius:999px;font-size:0.8rem;font-weight:500;border:1px solid var(--ml-border);background:var(--ml-surface);color:var(--secondary-text-color);cursor:pointer;transition:background 180ms var(--ml-ease);}
.ml-leak-pill:hover{background:var(--ml-surface-hover);}
.ml-leak-pill .dot{width:7px;height:7px;border-radius:50%;background:var(--ml-done);}
.ml-leak-pill[data-wet="true"]{background:color-mix(in srgb,var(--ml-danger) 16%,transparent);border-color:color-mix(in srgb,var(--ml-danger) 48%,transparent);color:color-mix(in srgb,var(--ml-danger) 74%,var(--primary-text-color));font-weight:600;}
.ml-leak-pill[data-wet="true"] .dot{background:var(--ml-danger);animation:ml-pulse 1.2s ease-in-out infinite;}

/* Pair body: stacked vs side-by-side */
.ml-pair-body{display:grid;grid-template-columns:minmax(0,1fr);}
@container (min-width:760px){
.ml-pair-body[data-layout="side_by_side"]{grid-template-columns:repeat(2,minmax(0,1fr));}
.ml-pair-body[data-layout="side_by_side"] .ml-unit+.ml-unit{border-top:none;border-left:1px solid var(--ml-border);}
}

/* Flush stacked tower layout: zero gap between Dryer and Washer on >=480px */
.ml-stacked-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:0;}
.ml-stacked-grid .ml-unit-divider{height:1px;background:var(--ml-border);margin:0 18px;}
.ml-tower-col{display:none;}
.ml-stack-kit-inline{display:none;}
@container (min-width:480px){
.ml-stacked-grid{grid-template-columns:154px minmax(0,1fr);column-gap:22px;padding:16px 18px;align-items:stretch;}
.ml-stacked-grid .ml-unit{display:contents;}
.ml-stacked-grid .ml-unit .ml-visual{display:none;}
.ml-tower-col{display:flex;flex-direction:column;align-items:center;justify-content:center;width:154px;gap:0;grid-column:1;grid-row:1 / span 3;align-self:center;filter:drop-shadow(0 8px 18px rgba(0,0,0,0.22));}
.ml-tower-slot{width:100%;display:block;cursor:pointer;line-height:0;}
.ml-tower-slot .ml-svg{filter:none;}
.ml-tower-kit{width:96%;height:7px;background:linear-gradient(180deg,#525d6d 0%,#94a3b8 45%,#334155 100%);border-radius:1.5px;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 1px 0 rgba(255,255,255,0.35),0 1px 2px rgba(0,0,0,0.35);position:relative;z-index:2;}
.ml-tower-kit::after{content:"";width:32px;height:2px;border-radius:2px;background:rgba(15,23,42,0.55);}
.ml-stacked-grid .ml-info{grid-column:2;padding:6px 0;justify-content:center;}
.ml-stacked-grid .ml-info[data-slot="top"]{grid-row:1;padding-bottom:14px;}
.ml-stacked-grid .ml-unit-divider{grid-column:2;grid-row:2;margin:0;align-self:center;}
.ml-stacked-grid .ml-info[data-slot="bottom"]{grid-row:3;padding-top:14px;}
}

/* Individual appliance unit (standalone, side-by-side, or phone stacked) */
.ml-unit{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;padding:16px 18px;min-width:0;position:relative;}
@container (min-width:470px){
.ml-unit:not(.ml-stacked-unit){grid-template-columns:152px minmax(0,1fr);gap:20px;align-items:center;}
}
@container (min-width:760px){
.ml-pair-body[data-layout="side_by_side"] .ml-unit{grid-template-columns:132px minmax(0,1fr);gap:14px;}
}
.ml-visual{display:flex;align-items:center;justify-content:center;width:100%;max-width:152px;margin:0 auto;cursor:pointer;border-radius:8px;transition:transform 200ms var(--ml-ease);}
.ml-visual:hover{transform:translateY(-1px);}
.ml-visual:focus-visible,.ml-tower-slot:focus-visible{outline:2px solid var(--ml-accent);outline-offset:3px;border-radius:8px;}
.ml-svg{width:100%;height:auto;display:block;filter:drop-shadow(0 6px 14px rgba(0,0,0,0.18));}
.ml-custom-img{width:100%;aspect-ratio:190/262;border-radius:8px;display:block;object-fit:contain;}
.ml-custom-img[data-fit="cover"]{object-fit:cover;}

/* Live SVG state physics (driven by data-motion / data-door on either .ml-unit or .ml-tower-slot) */
.ml-aura{opacity:0;transition:opacity 400ms ease;}
.ml-aura-wash{fill:color-mix(in srgb,var(--ml-wash) 22%,transparent);filter:blur(12px);}
.ml-aura-dry{fill:color-mix(in srgb,var(--ml-dry) 22%,transparent);filter:blur(12px);}
.ml-water,.ml-heat-waves,.ml-dry-pulse,.ml-cavity,.ml-door-edge,.ml-spin-sheen{opacity:0;transition:opacity 300ms ease;}
.ml-dial{transition:transform 420ms var(--ml-ease);}
.ml-door-leaf{transition:transform 420ms var(--ml-ease);transform-box:view-box;}
.ml-door-left{transform-origin:29px 128px;}
.ml-door-right{transform-origin:171px 128px;}
[data-door="open"] .ml-cavity,[data-door="open"] .ml-door-edge{opacity:1;}
[data-door="open"] .ml-door-left{transform:scaleX(0.54);}
[data-door="open"] .ml-door-right{transform:scaleX(0.54);}
[data-motion="wash"] .ml-aura-wash{opacity:0.9;}
[data-motion="wash"] .ml-drum{animation:ml-tumble var(--ml-spin-dur,4.2s) ease-in-out infinite;}
[data-motion="wash"] .ml-water{opacity:1;}
[data-motion="wash"] .ml-wave{animation:ml-slosh 2.8s ease-in-out infinite;}
[data-motion="wash"] .ml-wave.w2{animation:ml-slosh 3.4s ease-in-out infinite reverse;}
[data-motion="spin"] .ml-aura-wash{opacity:1;}
[data-motion="spin"] .ml-drum{animation:ml-spin var(--ml-spin-dur,0.55s) linear infinite;}
[data-motion="spin"] .ml-spin-sheen{opacity:var(--ml-spin-sheen,0.3);animation:ml-spin calc(var(--ml-spin-dur,0.55s) * 0.72) linear infinite;}
[data-motion="dry"] .ml-aura-dry{opacity:0.9;}
[data-motion="dry"] .ml-dry-pulse{opacity:0.45;animation:ml-breathe 2.6s ease-in-out infinite;}
[data-motion="dry"] .ml-heat-waves{opacity:0.72;}
[data-motion="dry"] .ml-heat{animation:ml-rise 2.2s ease-in-out infinite;}
[data-motion="dry"] .ml-heat.h2{animation-delay:0.55s;}
[data-motion="dry"] .ml-heat.h3{animation-delay:1.1s;}
[data-motion="cool"] .ml-aura-wash{opacity:0.55;}
@keyframes ml-tumble{0%{transform:rotate(0deg)}45%{transform:rotate(220deg)}55%{transform:rotate(220deg)}95%,100%{transform:rotate(360deg)}}
@keyframes ml-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes ml-slosh{0%,100%{transform:translateX(-4px)}50%{transform:translateX(5px)}}
@keyframes ml-breathe{0%,100%{opacity:0.18}50%{opacity:0.58}}
@keyframes ml-rise{0%{transform:translateY(4px);opacity:0.15}50%{transform:translateY(-2px);opacity:0.85}100%{transform:translateY(-7px);opacity:0.1}}
@keyframes ml-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.3);opacity:0.55}}
@media (prefers-reduced-motion:reduce){.ml-drum,.ml-spin-sheen,.ml-wave,.ml-dry-pulse,.ml-heat,.ml-leak-pill .dot{animation:none!important;}.ml-door-leaf,.ml-dial{transition:none!important;}}

/* Info & telemetry column */
.ml-info{display:flex;flex-direction:column;gap:10px;min-width:0;}
.ml-top-row{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;min-width:0;flex-wrap:wrap;}
.ml-name-block{min-width:0;display:flex;flex-direction:column;gap:2px;flex:1 1 175px;}
.ml-name{font-size:1.05rem;font-weight:600;letter-spacing:-0.015em;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ml-series{font-size:0.82rem;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ml-top-badges{display:inline-flex;align-items:center;gap:6px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end;}
.ml-door-pill,.ml-alert-pill{display:inline-flex;align-items:center;gap:5px;min-height:28px;padding:2px 11px;border-radius:999px;font-size:0.8rem;font-weight:500;line-height:1;white-space:nowrap;border:1px solid var(--ml-border);background:var(--ml-surface);color:var(--secondary-text-color);cursor:pointer;transition:background 160ms var(--ml-ease),border-color 160ms var(--ml-ease),color 160ms var(--ml-ease);}
.ml-door-pill:hover,.ml-alert-pill:hover{background:var(--ml-surface-hover);}
.ml-door-pill svg,.ml-alert-pill svg{width:13px;height:13px;flex-shrink:0;}
.ml-door-pill[data-open="true"]{background:color-mix(in srgb,var(--ml-warn) 15%,transparent);border-color:color-mix(in srgb,var(--ml-warn) 42%,transparent);color:color-mix(in srgb,var(--ml-warn) 74%,var(--primary-text-color));font-weight:600;}
.ml-alert-pill[data-severity="fault"]{background:color-mix(in srgb,var(--ml-danger) 16%,transparent);border-color:color-mix(in srgb,var(--ml-danger) 48%,transparent);color:color-mix(in srgb,var(--ml-danger) 74%,var(--primary-text-color));font-weight:600;}
.ml-alert-pill[data-severity="info"]{background:color-mix(in srgb,var(--ml-warn) 16%,transparent);border-color:color-mix(in srgb,var(--ml-warn) 45%,transparent);color:color-mix(in srgb,var(--ml-warn) 74%,var(--primary-text-color));font-weight:600;}
.ml-status-badge{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:2px 11px;border-radius:999px;font-size:0.82rem;font-weight:600;line-height:1;white-space:nowrap;flex-shrink:0;background:var(--ml-surface);color:var(--secondary-text-color);border:1px solid var(--ml-border);}
.ml-status-badge .sdot{width:7px;height:7px;border-radius:50%;background:currentColor;flex:none;}
.ml-status-badge[data-tone="running"]{background:color-mix(in srgb,var(--ml-unit-accent) 15%,transparent);border-color:color-mix(in srgb,var(--ml-unit-accent) 36%,transparent);color:color-mix(in srgb,var(--ml-unit-accent) 74%,var(--primary-text-color));}
.ml-status-badge[data-tone="done"]{background:color-mix(in srgb,var(--ml-done) 15%,transparent);border-color:color-mix(in srgb,var(--ml-done) 36%,transparent);color:color-mix(in srgb,var(--ml-done) 74%,var(--primary-text-color));}
.ml-status-badge[data-tone="ready"],.ml-status-badge[data-tone="accent"]{background:color-mix(in srgb,var(--ml-accent) 14%,transparent);border-color:color-mix(in srgb,var(--ml-accent) 34%,transparent);color:color-mix(in srgb,var(--ml-accent) 74%,var(--primary-text-color));}
.ml-status-badge[data-tone="warn"]{background:color-mix(in srgb,var(--ml-warn) 15%,transparent);border-color:color-mix(in srgb,var(--ml-warn) 38%,transparent);color:color-mix(in srgb,var(--ml-warn) 74%,var(--primary-text-color));}
.ml-status-badge[data-tone="danger"]{background:color-mix(in srgb,var(--ml-danger) 16%,transparent);border-color:color-mix(in srgb,var(--ml-danger) 44%,transparent);color:color-mix(in srgb,var(--ml-danger) 74%,var(--primary-text-color));}

/* Error / maintenance meaning banner */
.ml-alert-banner{display:flex;flex-direction:column;gap:3px;padding:9px 12px;border-radius:10px;font-size:0.86rem;line-height:1.38;cursor:pointer;border:1px solid var(--ml-border);}
.ml-alert-banner[data-severity="fault"]{background:color-mix(in srgb,var(--ml-danger) 11%,transparent);border-color:color-mix(in srgb,var(--ml-danger) 36%,transparent);}
.ml-alert-banner[data-severity="info"]{background:color-mix(in srgb,var(--ml-warn) 11%,transparent);border-color:color-mix(in srgb,var(--ml-warn) 36%,transparent);}
.ml-alert-head{display:flex;align-items:baseline;gap:6px;font-weight:600;}
.ml-alert-code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:0.82rem;font-weight:700;padding:1px 6px;border-radius:5px;background:color-mix(in srgb,currentColor 16%,transparent);}
.ml-alert-banner[data-severity="fault"] .ml-alert-head{color:color-mix(in srgb,var(--ml-danger) 74%,var(--primary-text-color));}
.ml-alert-banner[data-severity="info"] .ml-alert-head{color:color-mix(in srgb,var(--ml-warn) 74%,var(--primary-text-color));}
.ml-alert-desc{color:var(--primary-text-color);opacity:0.92;}
.ml-alert-remedy{color:var(--secondary-text-color);font-size:0.82rem;}

.ml-cycle{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:10px;background:var(--ml-surface);border:1px solid var(--ml-border);min-width:0;}
.ml-cycle-main{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0;}
.ml-program-line{font-size:1rem;font-weight:600;overflow-wrap:anywhere;}
.ml-phase-inline{font-weight:400;color:var(--secondary-text-color);}
.ml-time-big{font-size:1.25rem;line-height:1.2;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;}
.ml-cycle-sub{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:0.84rem;color:var(--secondary-text-color);font-variant-numeric:tabular-nums;}
.ml-progress-track{height:7px;border-radius:999px;background:color-mix(in srgb,var(--primary-text-color) 12%,transparent);overflow:hidden;}
.ml-progress-fill{width:100%;height:100%;border-radius:999px;background:var(--ml-unit-accent);transform-origin:left;transition:transform 450ms var(--ml-ease);}
.ml-chips{display:flex;flex-wrap:wrap;gap:6px;}
.ml-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font-size:0.8rem;font-weight:500;font-variant-numeric:tabular-nums;background:var(--ml-surface);border:1px solid var(--ml-border);color:var(--secondary-text-color);}
.ml-chip[data-warn="true"]{color:color-mix(in srgb,var(--ml-warn) 74%,var(--primary-text-color));border-color:color-mix(in srgb,var(--ml-warn) 38%,transparent);}
.ml-chip[data-ok="true"]{color:color-mix(in srgb,var(--ml-done) 74%,var(--primary-text-color));border-color:color-mix(in srgb,var(--ml-done) 35%,transparent);}
.ml-controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;}
.ml-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 13px;border-radius:999px;border:1px solid var(--ml-border-strong);background:var(--ml-surface);color:var(--primary-text-color);font:inherit;font-size:0.9rem;font-weight:600;cursor:pointer;transition:background 160ms var(--ml-ease),transform 120ms var(--ml-ease),opacity 160ms ease;}
.ml-btn:hover:not(:disabled){background:var(--ml-surface-hover);}
.ml-btn:active:not(:disabled){background:var(--ml-border-strong);transition:none;}
.ml-btn:disabled{opacity:0.42;cursor:not-allowed;}
.ml-btn-primary{background:var(--ml-unit-accent);border-color:transparent;color:#ffffff;}
.ml-btn-primary:hover:not(:disabled){filter:brightness(1.08);background:var(--ml-unit-accent);}
.ml-btn-primary:disabled{background:var(--ml-surface);border-color:var(--ml-border);color:var(--secondary-text-color);opacity:0.55;}
.ml-btn-danger{color:var(--ml-danger);border-color:color-mix(in srgb,var(--ml-danger) 40%,transparent);}
.ml-btn-active{background:color-mix(in srgb,var(--ml-accent) 16%,transparent);border-color:color-mix(in srgb,var(--ml-accent) 44%,transparent);color:var(--ml-accent);}
.ml-select{min-height:36px;max-width:100%;padding:0 28px 0 12px;border-radius:999px;border:1px solid var(--ml-border-strong);background-color:var(--ml-surface);color:var(--primary-text-color);font:inherit;font-size:0.9rem;font-weight:500;cursor:pointer;appearance:none;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 14px) 15px,calc(100% - 9px) 15px;background-size:5px 5px,5px 5px;background-repeat:no-repeat;}
.ml-select:focus-visible,.ml-btn:focus-visible{outline:2px solid var(--ml-accent);outline-offset:2px;}
.ml-foot{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;font-size:0.8rem;color:var(--secondary-text-color);font-variant-numeric:tabular-nums;}
.ml-lan-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--ml-done);margin-right:4px;vertical-align:middle;}
ha-card[data-stack-pos="top"]{border-bottom-left-radius:4px;border-bottom-right-radius:4px;}
ha-card[data-stack-pos="bottom"]{border-top-left-radius:4px;border-top-right-radius:4px;}
/* Improvements on card 1.0. Phones and touch: 44px controls that fill the row; a machine that is busy, armed or out of reach says so. */
.ml-tower-slot,.ml-visual{width:100%;padding:0;border:0;background:none;font:inherit;color:inherit;-webkit-tap-highlight-color:transparent;}
.ml-select-wrap{display:inline-flex;min-width:0;max-width:100%;}
.ml-btn[data-busy="true"]{opacity:0.7;pointer-events:none;}
.ml-btn[data-busy="true"]::before{content:"";width:13px;height:13px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:ml-spin 0.8s linear infinite;}
.ml-btn-danger[data-armed="true"]{background:var(--ml-danger);border-color:transparent;color:#fff;}
.ml-ack{margin-top:10px;}
.ml-btn-primary{color:#0b1220;}
.ml-btn-primary:disabled{color:var(--secondary-text-color);}
[data-offline="true"] .ml-svg{opacity:0.5;}
.ml-leak-pill[data-offline="true"] .dot{background:var(--secondary-text-color);}
.ml-stacked-unit .ml-visual{max-width:168px;}
.asleep *{animation-play-state:paused!important;}
@container (max-width:479.98px){
.ml-controls>.ml-btn{flex:1 1 calc(33.3% - 8px);min-width:0;padding-inline:6px;}
.ml-controls>.ml-select-wrap{flex:1 1 calc(50% - 8px);}
.ml-btn,.ml-select{min-height:44px;width:100%;}
.ml-select{background-position:calc(100% - 17px) 20px,calc(100% - 12px) 20px;}
.ml-info{gap:12px;}
}
@media (pointer:coarse){.ml-btn,.ml-select{min-height:44px;}.ml-select{background-position:calc(100% - 17px) 20px,calc(100% - 12px) 20px;}}
@media (prefers-reduced-motion:reduce){.ml-aura,.ml-progress-fill{transition:none!important;}}
`;
