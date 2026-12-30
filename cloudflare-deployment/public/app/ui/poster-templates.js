import { escapeHtml } from './dialog.js';

export const POSTER_THEMES = [
  { key: 'atlas', word: 'ATLAS', cls: 'p-atlas', swatch: '#FFE500', label: '地形拓印' },
  { key: 'signal', word: 'SIGNAL', cls: 'p-signal', swatch: '#16181B', label: '信号采集' },
  { key: 'ridge', word: 'RIDGE', cls: 'p-ridge', swatch: '#E5462B', label: '山脊剖面' },
  { key: 'iris', word: 'IRIS', cls: 'p-iris', swatch: '#1E4FD6', label: '光圈叶片' },
  { key: 'luna', word: 'LUNA', cls: 'p-luna', swatch: '#131722', label: '月相推演' },
  { key: 'trail', word: 'TRAIL', cls: 'p-trail', swatch: '#F3EFE4', label: '月面车辙' },
  { key: 'pass', word: 'PASS', cls: 'p-pass', swatch: '#1E4FD6', label: '卫星过境' },
  { key: 'dawn', word: 'DAWN', cls: 'p-dawn', swatch: '#F1EAD7', label: '晨昏分界' },
];

export function renderBarcode() {
  const widths = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1, 1, 3, 2];
  return `<div class="barcode" aria-hidden="true">${widths.map(w => `<i style="width:${w}px"></i>`).join('')}</div>`;
}

function graphicSvg(key) {
  switch (key) {
    case 'atlas':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><g fill="none" stroke="#16181B" stroke-width="2"><polygon points="28,152 96,38 162,118 192,152"/><path d="M55 152 C 92 98, 124 112, 158 152"/><circle cx="152" cy="60" r="24" fill="#16181B"/><circle cx="152" cy="60" r="11" fill="#FFE500" stroke="none"/></g></svg>`;
    case 'signal':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><g fill="none" stroke="#16181B" stroke-width="2.2"><ellipse cx="110" cy="100" rx="84" ry="44" transform="rotate(-18 110 100)"/><ellipse cx="110" cy="100" rx="64" ry="30" transform="rotate(14 110 100)"/><ellipse cx="110" cy="100" rx="44" ry="18" transform="rotate(-4 110 100)"/><circle cx="110" cy="100" r="14" fill="#16181B"/></g></svg>`;
    case 'ridge':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><rect x="8" y="8" width="204" height="184" fill="#23262B"/><polyline points="8,144 52,96 96,122 142,56 184,110 212,86 212,192 8,192" fill="#E5462B"/><polyline points="8,162 66,126 112,148 166,104 212,136 212,192 8,192" fill="#16181B"/><circle cx="142" cy="56" r="8" fill="#FFE500"/></svg>`;
    case 'iris':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><circle cx="110" cy="100" r="78" fill="#1E4FD6"/><circle cx="110" cy="100" r="54" fill="#F6F7FA" stroke="#1E4FD6" stroke-width="4" stroke-dasharray="14 8"/><polygon points="110,58 148,124 72,124" fill="#1E4FD6"/><circle cx="110" cy="104" r="14" fill="#FFE500"/></svg>`;
    case 'luna':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><circle cx="110" cy="100" r="74" fill="#FFE500"/><circle cx="136" cy="86" r="64" fill="#131722"/><circle cx="60" cy="48" r="3" fill="#fff"/><circle cx="184" cy="148" r="3" fill="#FFE500"/><ellipse cx="110" cy="100" rx="96" ry="22" fill="none" stroke="rgba(255,255,255,.3)" transform="rotate(-22 110 100)"/></svg>`;
    case 'trail':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><g stroke="rgba(22,24,27,.18)" stroke-width="1">${[40,80,120,160].map(v => `<line x1="${v}" y1="0" x2="${v}" y2="200"/><line x1="0" y1="${v}" x2="220" y2="${v}"/>`).join('')}</g><circle cx="110" cy="100" r="52" fill="none" stroke="#E5462B" stroke-width="12" stroke-dasharray="16 10"/><circle cx="110" cy="100" r="18" fill="#16181B"/></svg>`;
    case 'pass':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><circle cx="110" cy="100" r="68" fill="rgba(255,255,255,.14)" stroke="#fff" stroke-width="2"/><ellipse cx="110" cy="100" rx="94" ry="28" fill="none" stroke="#FFE500" stroke-width="3" transform="rotate(-25 110 100)"/><rect x="150" y="64" width="16" height="10" fill="#FFE500"/></svg>`;
    default:
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%"><circle cx="110" cy="104" r="56" fill="#E5462B"/><path d="M0 118 Q 55 86, 110 116 T 220 108 L 220 200 L 0 200 Z" fill="#16181B"/><path d="M0 144 Q 60 120, 115 148 T 220 136 L 220 200 L 0 200 Z" fill="#FFE500"/></svg>`;
  }
}

export function buildPosterHTML(member, themeIdx = 0, { photoUrl = '', signature = '', extraAttr = '' } = {}) {
  const t = POSTER_THEMES[themeIdx % POSTER_THEMES.length];
  const displayWord = member.isPlaceholder ? t.word : t.word;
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
