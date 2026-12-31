/**
 * 8 Kinetic Swiss Parametric Poster Templates (动态海报印版)
 * Inspired by YHMX · Field Terminal src/printworks.js (MIT License, Copyright (c) 2026 YHMX).
 * Every poster recomputes its SVG vector artwork live from a scrubbable parameter value [0..100].
 */
import { escapeHtml } from './dialog.js';

export const POSTER_THEMES = [
  { key: 'atlas', word: 'ATLAS', cls: 'p-atlas', swatch: '#1E6FEB', label: '地形拓印', control: '倾角', start: 66, format: v => `${Math.round(v * 0.76)}°` },
  { key: 'signal', word: 'SIGNAL', cls: 'p-signal', swatch: '#14181F', label: '信号采集', control: '振幅', start: 44, format: v => `${Math.round(v)}%` },
  { key: 'ridge', word: 'RIDGE', cls: 'p-ridge', swatch: '#2E9BFF', label: '山脊剖面', control: '日高', start: 69, format: v => `${Math.round(v * 0.9)}°` },
  { key: 'iris', word: 'IRIS', cls: 'p-iris', swatch: '#1E6FEB', label: '光圈叶片', control: '光圈', start: 35, format: v => `ƒ/${(1.4 + (v / 100) * 14.6).toFixed(1)}` },
  { key: 'luna', word: 'SAKURA', cls: 'p-luna', swatch: '#F472B6', label: '樱花相位', control: '花期', start: 56, format: v => `${Math.round(v)}%` },
  { key: 'trail', word: 'TRAIL', cls: 'p-trail', swatch: '#64748B', label: '双轨转角', control: '转角', start: 72, format: v => `${Math.round((v - 50) * 0.48)}°` },
  { key: 'pass', word: 'PASS', cls: 'p-pass', swatch: '#223047', label: '卫星过境', control: '过境', start: 62, format: v => `${Math.round(v)}%` },
  { key: 'dawn', word: 'DAWN', cls: 'p-dawn', swatch: '#F472B6', label: '晨昏分界', control: '分界', start: 47, format: v => `${Math.round(v)}%` },
];

export function renderBarcode() {
  const widths = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2];
  return `<div class="barcode" aria-hidden="true">${widths.map(w => `<i style="width:${w}px"></i>`).join('')}</div>`;
}

function cropMarks(stroke = 'currentColor') {
  return `<g stroke="${stroke}" stroke-width="0.9" opacity="0.42" fill="none">
    <path d="M4 14V4h10M206 4h10v10M4 186v10h10M216 186v10h-10"/>
  </g>`;
}

export function renderPosterArtSvg(key, param = 56) {
  const p = Math.max(0, Math.min(100, Number(param)));
  const t = p / 100;
  switch (key) {
    case 'atlas': {
      const tilt = -24 + t * 48;
      const flat = 0.42 + (1 - Math.abs(t - 0.5) * 1.4) * 0.32;
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#14181F')}
        <g fill="none" stroke="#14181F" stroke-width="1.2" opacity="0.76">
          ${[16, 29, 42, 55, 68, 80].map((r, i) => `<ellipse cx="106" cy="${114 - i * t * 4}" rx="${(r * 1.12).toFixed(1)}" ry="${(r * flat).toFixed(1)}" transform="rotate(${tilt.toFixed(1)} 106 112)"/>`).join('')}
        </g>
        <line x1="16" y1="112" x2="204" y2="112" stroke="#1E6FEB" stroke-width="0.8" stroke-dasharray="3 3" opacity="0.6"/>
        <circle cx="${(120 + t * 44).toFixed(1)}" cy="56" r="22" fill="#14181F"/>
        <circle cx="${(120 + t * 44).toFixed(1)}" cy="56" r="9" fill="#2E9BFF"/>
        <circle cx="${(120 + t * 44).toFixed(1)}" cy="56" r="2.8" fill="#FFFFFF"/>
      </svg>`;
    }
    case 'signal': {
      const amp = 8 + t * 22;
      const ring = r => Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        const dr = Math.sin(a * 6 + t * Math.PI * 2) * amp * (r / 88);
        const rr = r + dr;
        return `${i ? 'L' : 'M'}${(110 + rr * Math.cos(a)).toFixed(1)},${(100 + rr * Math.sin(a)).toFixed(1)}`;
      }).join('') + 'Z';
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#FFFFFF')}
        <g fill="none" stroke="#FFFFFF" stroke-width="1.15" opacity="0.86">
          ${[32, 46, 60, 74].map(r => `<path d="${ring(r)}"/>`).join('')}
        </g>
        <circle cx="110" cy="100" r="${(8 + t * 8).toFixed(1)}" fill="#2E9BFF"/>
        <circle cx="176" cy="64" r="4.5" fill="#F472B6"/>
      </svg>`;
    }
    case 'ridge': {
      const sunY = 148 - t * 108;
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#94B2D4')}
        <rect x="12" y="12" width="196" height="176" fill="#0F141B" stroke="rgba(148,178,212,0.22)" stroke-width="0.8"/>
        <circle cx="152" cy="${sunY.toFixed(1)}" r="16" fill="#F472B6" opacity="0.9"/>
        ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => {
          const y0 = 68 + i * 15;
          const shift = Math.sin(i * 0.9 + t * 3.1) * 14;
          return `<polyline fill="none" stroke="${i === 2 ? '#2E9BFF' : 'rgba(226,236,248,0.46)'}" stroke-width="${i === 2 ? 1.9 : 0.9}"
            points="12,${(y0 + 14).toFixed(1)} 48,${(y0 - 8 + shift).toFixed(1)} 84,${(y0 + 6).toFixed(1)} 118,${(y0 - 20 + shift * 0.5).toFixed(1)} 154,${(y0 + 3).toFixed(1)} 188,${(y0 - 11).toFixed(1)} 208,${(y0 + 12).toFixed(1)}"/>`;
        }).join('')}
      </svg>`;
    }
    case 'iris': {
      const rot = t * 52;
      const hole = 12 + (1 - t) * 28;
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#1E6FEB')}
        <circle cx="110" cy="100" r="76" fill="none" stroke="#1E6FEB" stroke-width="1.2" stroke-dasharray="2 4"/>
        <circle cx="110" cy="100" r="62" fill="#1E6FEB"/>
        <g fill="none" stroke="#F5F7FA" stroke-width="1.8" transform="rotate(${rot.toFixed(1)} 110 100)">
          ${Array.from({ length: 9 }, (_, i) => {
            const a = (i / 9) * Math.PI * 2;
            return `<line x1="${(110 + hole * Math.cos(a)).toFixed(1)}" y1="${(100 + hole * Math.sin(a)).toFixed(1)}" x2="${(110 + 60 * Math.cos(a + 0.52)).toFixed(1)}" y2="${(100 + 60 * Math.sin(a + 0.52)).toFixed(1)}"/>`;
          }).join('')}
        </g>
        <circle cx="110" cy="100" r="${hole.toFixed(1)}" fill="#14181F"/>
        <circle cx="110" cy="100" r="4" fill="#2E9BFF"/>
      </svg>`;
    }
    case 'luna': {
      const cx = 176 - t * 132;
      const fill = t > 0.72 && t < 0.88 ? '#A3C962' : '#F472B6';
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        <defs><pattern id="plDot" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.4" fill="${fill}"/></pattern></defs>
        ${cropMarks('#94B2D4')}
        <circle cx="110" cy="100" r="64" fill="url(#plDot)" opacity="0.9"/>
        <circle cx="${cx.toFixed(1)}" cy="92" r="56" fill="#101622" opacity="0.92"/>
        <circle cx="110" cy="100" r="64" fill="none" stroke="rgba(233,238,245,.52)" stroke-width="1"/>
        <ellipse cx="110" cy="100" rx="94" ry="22" fill="none" stroke="rgba(186,208,232,.48)" stroke-width="0.9" transform="rotate(-22 110 100)"/>
        <circle cx="${(110 + 94 * Math.cos(t * Math.PI * 2)).toFixed(1)}" cy="${(100 + 22 * Math.sin(t * Math.PI * 2)).toFixed(1)}" r="4" fill="#FFFFFF" stroke="#2E9BFF" stroke-width="1.4" transform="rotate(-22 110 100)"/>
      </svg>`;
    }
    case 'trail': {
      const steer = (t - 0.5) * 32;
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#14181F')}
        <g stroke="rgba(38,56,78,.2)" stroke-width="0.8">
          ${[36, 72, 108, 144, 180].map(v => `<line x1="${v}" y1="16" x2="${v}" y2="184"/>`).join('')}
          ${[40, 76, 112, 148].map(v => `<line x1="16" y1="${v}" x2="204" y2="${v}"/>`).join('')}
        </g>
        <path d="M58 176 Q ${(58 + steer * 2.2).toFixed(1)} 104, ${(88 + steer * 3).toFixed(1)} 28" fill="none" stroke="#1E6FEB" stroke-width="9" stroke-dasharray="12 6"/>
        <path d="M138 176 Q ${(138 + steer * 1.4).toFixed(1)} 108, ${(158 + steer * 2.1).toFixed(1)} 34" fill="none" stroke="#14181F" stroke-width="5" stroke-dasharray="10 6"/>
        <circle cx="110" cy="100" r="8" fill="#F472B6"/>
      </svg>`;
    }
    case 'pass': {
      const ang = Math.PI * (1.12 - 1.24 * t);
      const sx = 110 + 92 * Math.cos(ang);
      const sy = 100 + 26 * Math.sin(ang);
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#FFFFFF')}
        <circle cx="110" cy="100" r="62" fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.55)" stroke-width="1"/>
        <ellipse cx="110" cy="100" rx="62" ry="22" fill="none" stroke="rgba(255,255,255,.32)" stroke-width="0.8"/>
        <ellipse cx="110" cy="100" rx="22" ry="62" fill="none" stroke="rgba(255,255,255,.32)" stroke-width="0.8"/>
        <g transform="rotate(-24 110 100)">
          <ellipse cx="110" cy="100" rx="92" ry="26" fill="none" stroke="#2E9BFF" stroke-width="1.8"/>
          <rect x="${(sx - 8).toFixed(1)}" y="${(sy - 4).toFixed(1)}" width="16" height="8" fill="#2E9BFF" stroke="#FFFFFF" stroke-width="0.8"/>
        </g>
        <circle cx="72" cy="138" r="3.5" fill="#F472B6"/>
      </svg>`;
    }
    default: {
      const splitY = 48 + t * 102;
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#14181F')}
        <circle cx="110" cy="${(splitY - 12).toFixed(1)}" r="44" fill="#F472B6" opacity="0.84"/>
        <path d="M12 ${(splitY + 18).toFixed(1)} Q 60 ${(splitY - 22).toFixed(1)}, 110 ${(splitY + 12).toFixed(1)} T 208 ${(splitY + 4).toFixed(1)} L 208 188 L 12 188 Z" fill="#14181F"/>
        <path d="M12 ${(splitY + 42).toFixed(1)} Q 64 ${(splitY + 18).toFixed(1)}, 118 ${(splitY + 46).toFixed(1)} T 208 ${(splitY + 34).toFixed(1)} L 208 188 L 12 188 Z" fill="#1E6FEB"/>
        <line x1="12" y1="${splitY.toFixed(1)}" x2="208" y2="${splitY.toFixed(1)}" stroke="#FFFFFF" stroke-width="1.1" stroke-dasharray="4 4"/>
      </svg>`;
    }
  }
}

export function buildPosterHTML(member, themeIdx = 0, { photoUrl = '', signature = '', extraAttr = '', paramVal = null } = {}) {
  const t = POSTER_THEMES[themeIdx % POSTER_THEMES.length];
  const pVal = paramVal === null ? t.start : paramVal;
  const sub = signature ? escapeHtml(signature.slice(0, 26)) : `${member.unit} · ${t.label}`;
  const art = photoUrl
    ? `<img class="poster-photo-halftone" src="${escapeHtml(photoUrl)}" alt="${escapeHtml(member.displayName)}">`
    : renderPosterArtSvg(t.key, pVal);

  return `
    <article class="poster ${t.cls}" ${extraAttr}>
      ${t.key === 'atlas' ? '<div class="poster-band"></div>' : ''}
      <div class="poster-top"><span>CS·2 / PRINT</span><span>#${member.num}</span></div>
      <div>
        <div class="poster-word">${escapeHtml(t.word)}</div>
        <div class="mono" style="font-size:9px;opacity:.75">${sub}</div>
      </div>
      <div class="poster-art" data-art-key="${t.key}">${art}</div>
      <div class="poster-foot"><span>${escapeHtml(member.displayName)}</span>${renderBarcode()}</div>
    </article>
  `;
}

/**
 * 3-Plate Spot-Color Separation (三色印版拆片) matching reference video Frame 37:
 *  - PLATE 01: 底纸网格 (Paper stock + fine registration grid + crop marks)
 *  - PLATE 02: 主色印版 (Primary parametric vector artwork — live updates on slider!)
 *  - PLATE 03: 专色标版 (Accent wordmark, sakura/blue dot, unit code & barcode)
 */
export function renderPosterPlatesHTML(member, themeIdx = 0, paramVal = null) {
  const t = POSTER_THEMES[themeIdx % POSTER_THEMES.length];
  const pVal = paramVal === null ? t.start : paramVal;
  return `
    <div class="poster-plates-3d" id="nPlates3d" aria-label="三色印版拆片视图">
      <div class="plate plate-paper" data-plate="1">
        <span class="plate-tag">PLATE 01 · 底纸网格</span>
        <svg viewBox="0 0 220 290" class="plate-grid-svg" aria-hidden="true">
          <g stroke="rgba(19,23,30,0.16)" stroke-width="0.7" fill="none">
            ${Array.from({ length: 7 }, (_, i) => `<line x1="${20 + i * 30}" y1="14" x2="${20 + i * 30}" y2="276"/>`).join('')}
            ${Array.from({ length: 9 }, (_, i) => `<line x1="14" y1="${20 + i * 31}" x2="206" y2="${20 + i * 31}"/>`).join('')}
          </g>
          ${cropMarks('#14181F')}
          <circle cx="24" cy="24" r="5" fill="none" stroke="#1E6FEB" stroke-width="1"/>
          <line x1="17" y1="24" x2="31" y2="24" stroke="#1E6FEB" stroke-width="0.8"/>
          <line x1="24" y1="17" x2="24" y2="31" stroke="#1E6FEB" stroke-width="0.8"/>
        </svg>
        <div class="plate-foot-mono">CS·2 // PAPER STOCK 240GSM</div>
      </div>

      <div class="plate plate-ink" data-plate="2">
        <span class="plate-tag" style="background:#1E6FEB;color:#fff">PLATE 02 · 主色印版</span>
        <div class="plate-art-slot" data-art-key="${t.key}">${renderPosterArtSvg(t.key, pVal)}</div>
        <div class="plate-foot-mono" style="color:#1E6FEB">SPOT INK // ${escapeHtml(t.label)}</div>
      </div>

      <div class="plate plate-accent" data-plate="3">
        <span class="plate-tag" style="background:#F472B6;color:#14181F">PLATE 03 · 专色标版</span>
        <div class="poster-top" style="color:#14181F"><span>CS·2 / PRINT</span><span>#${member.num}</span></div>
        <div>
          <div class="poster-word" style="color:#14181F">${escapeHtml(t.word)}</div>
          <div class="mono" style="font-size:9px;color:#1E6FEB;font-weight:700">${escapeHtml(member.unit)} · ${escapeHtml(t.control)}</div>
        </div>
        <div class="plate-sakura-dot" aria-hidden="true"></div>
        <div class="poster-foot" style="color:#14181F"><span>${escapeHtml(member.displayName)}</span>${renderBarcode()}</div>
      </div>
    </div>
  `;
}
