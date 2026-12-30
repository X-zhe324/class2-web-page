import { escapeHtml } from './dialog.js';

export const POSTER_THEMES = [
  { key: 'atlas', word: 'ATLAS', cls: 'p-atlas', swatch: '#1E6FEB', label: '地形拓印' },
  { key: 'signal', word: 'SIGNAL', cls: 'p-signal', swatch: '#14181F', label: '信号采集' },
  { key: 'ridge', word: 'RIDGE', cls: 'p-ridge', swatch: '#2E9BFF', label: '山脊剖面' },
  { key: 'iris', word: 'IRIS', cls: 'p-iris', swatch: '#1E6FEB', label: '光圈叶片' },
  { key: 'luna', word: 'LUNA', cls: 'p-luna', swatch: '#334155', label: '月相推演' },
  { key: 'trail', word: 'TRAIL', cls: 'p-trail', swatch: '#64748B', label: '轨道测绘' },
  { key: 'pass', word: 'PASS', cls: 'p-pass', swatch: '#223047', label: '卫星过境' },
  { key: 'dawn', word: 'DAWN', cls: 'p-dawn', swatch: '#F472B6', label: '晨昏樱迹' },
];

export function renderBarcode() {
  const widths = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1, 1, 3, 2];
  return `<div class="barcode" aria-hidden="true">${widths.map(w => `<i style="width:${w}px"></i>`).join('')}</div>`;
}

function graphicSvg(key) {
  switch (key) {
    case 'atlas':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><g fill="none" stroke="#14181F" stroke-width="2"><polygon points="28,152 96,38 162,118 192,152"/><path d="M55 152 C 92 98, 124 112, 158 152"/><circle cx="152" cy="60" r="24" fill="#14181F"/><circle cx="152" cy="60" r="11" fill="#2E9BFF" stroke="none"/></g></svg>`;
    case 'signal':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><g fill="none" stroke="#FFFFFF" stroke-width="2.2"><ellipse cx="110" cy="100" rx="84" ry="44" transform="rotate(-18 110 100)"/><ellipse cx="110" cy="100" rx="64" ry="30" transform="rotate(14 110 100)"/><ellipse cx="110" cy="100" rx="44" ry="18" transform="rotate(-4 110 100)"/><circle cx="110" cy="100" r="14" fill="#FFFFFF"/><circle cx="176" cy="72" r="5" fill="#F472B6" stroke="none"/></g></svg>`;
    case 'ridge':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><rect x="8" y="8" width="204" height="184" fill="#1D232D"/><polyline points="8,144 52,96 96,122 142,56 184,110 212,86 212,192 8,192" fill="#1E6FEB"/><polyline points="8,162 66,126 112,148 166,104 212,136 212,192 8,192" fill="#13171E"/><circle cx="142" cy="56" r="8" fill="#2E9BFF"/></svg>`;
    case 'iris':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><circle cx="110" cy="100" r="78" fill="#1E6FEB"/><circle cx="110" cy="100" r="54" fill="#F5F7FA" stroke="#1E6FEB" stroke-width="4" stroke-dasharray="14 8"/><polygon points="110,58 148,124 72,124" fill="#1E6FEB"/><circle cx="110" cy="104" r="14" fill="#2E9BFF"/></svg>`;
    case 'luna':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><circle cx="110" cy="100" r="74" fill="#2E9BFF"/><circle cx="136" cy="86" r="64" fill="#101622"/><circle cx="60" cy="48" r="3" fill="#fff"/><circle cx="184" cy="148" r="3" fill="#F472B6"/><ellipse cx="110" cy="100" rx="96" ry="22" fill="none" stroke="rgba(186,208,232,.36)" transform="rotate(-22 110 100)"/></svg>`;
    case 'trail':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><g stroke="rgba(38,56,78,.18)" stroke-width="1">${[40,80,120,160].map(v => `<line x1="${v}" y1="0" x2="${v}" y2="200"/><line x1="0" y1="${v}" x2="220" y2="${v}"/>`).join('')}</g><circle cx="110" cy="100" r="52" fill="none" stroke="#1E6FEB" stroke-width="12" stroke-dasharray="16 10"/><circle cx="110" cy="100" r="18" fill="#14181F"/></svg>`;
    case 'pass':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><circle cx="110" cy="100" r="68" fill="rgba(255,255,255,.12)" stroke="#fff" stroke-width="2"/><ellipse cx="110" cy="100" rx="94" ry="28" fill="none" stroke="#2E9BFF" stroke-width="3" transform="rotate(-25 110 100)"/><rect x="150" y="64" width="16" height="10" fill="#2E9BFF"/></svg>`;
    default:
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><circle cx="110" cy="104" r="54" fill="#F472B6" opacity="0.85"/><path d="M0 118 Q 55 86, 110 116 T 220 108 L 220 200 L 0 200 Z" fill="#14181F"/><path d="M0 144 Q 60 120, 115 148 T 220 136 L 220 200 L 0 200 Z" fill="#1E6FEB"/></svg>`;
  }
}

export function buildPosterHTML(member, themeIdx = 0, { photoUrl = '', signature = '', extraAttr = '' } = {}) {
  const t = POSTER_THEMES[themeIdx % POSTER_THEMES.length];
  const displayWord = t.word;
  const sub = signature ? escapeHtml(signature.slice(0, 26)) : `${member.unit} · ${t.label}`;
  const art = photoUrl
    ? `<img class="poster-photo-halftone" src="${escapeHtml(photoUrl)}" alt="${escapeHtml(member.displayName)}">`
    : graphicSvg(t.key);

  return `
    <article class="poster ${t.cls}" ${extraAttr}>
      ${t.key === 'atlas' ? '<div class="poster-band"></div>' : ''}
      <div class="poster-top"><span>CS·2 / NOTES</span><span>#${member.num}</span></div>
      <div>
        <div class="poster-word">${escapeHtml(displayWord)}</div>
        <div class="mono" style="font-size:9px;opacity:.75">${sub}</div>
      </div>
      <div class="poster-art">${art}</div>
      <div class="poster-foot"><span>${escapeHtml(member.displayName)}</span>${renderBarcode()}</div>
    </article>
  `;
}
