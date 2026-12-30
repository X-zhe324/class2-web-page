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
  const widths = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2];
  return `<div class="barcode" aria-hidden="true">${widths.map(w => `<i style="width:${w}px"></i>`).join('')}</div>`;
}

function cropMarks(stroke = 'currentColor') {
  return `<g stroke="${stroke}" stroke-width="0.9" opacity="0.42" fill="none">
    <path d="M4 14V4h10M206 4h10v10M4 186v10h10M216 186v10h-10"/>
  </g>`;
}

function graphicSvg(key) {
  switch (key) {
    case 'atlas':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#14181F')}
        <g fill="none" stroke="#14181F" stroke-width="1.2" opacity="0.72">
          ${[18,32,46,60,74].map(r => `<ellipse cx="106" cy="112" rx="${r * 1.15}" ry="${r * 0.62}" transform="rotate(-12 106 112)"/>`).join('')}
        </g>
        <line x1="16" y1="112" x2="204" y2="112" stroke="#14181F" stroke-width="0.7" stroke-dasharray="3 3" opacity="0.45"/>
        <circle cx="152" cy="58" r="24" fill="#14181F"/>
        <circle cx="152" cy="58" r="10" fill="#2E9BFF"/>
        <circle cx="152" cy="58" r="3" fill="#FFFFFF"/>
      </svg>`;
    case 'signal':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#FFFFFF')}
        <g fill="none" stroke="#FFFFFF" stroke-width="1.1" opacity="0.88">
          ${[0,1,2,3,4,5].map(i => `<ellipse cx="110" cy="100" rx="${34 + i * 11}" ry="${14 + i * 7}" transform="rotate(${-18 + i * 9} 110 100)"/>`).join('')}
        </g>
        <circle cx="110" cy="100" r="12" fill="#FFFFFF"/>
        <circle cx="176" cy="64" r="4.5" fill="#F472B6"/>
      </svg>`;
    case 'ridge':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#94B2D4')}
        <rect x="12" y="12" width="196" height="176" fill="#0F141B" stroke="rgba(148,178,212,0.22)" stroke-width="0.8"/>
        ${[0,1,2,3,4,5,6].map(i => {
          const y0 = 62 + i * 18;
          return `<polyline fill="none" stroke="${i === 2 ? '#2E9BFF' : 'rgba(226,236,248,0.45)'}" stroke-width="${i === 2 ? 1.8 : 0.9}"
            points="12,${y0 + 14} 48,${y0 - 8 + i * 2} 84,${y0 + 6} 118,${y0 - 22 + i * 3} 154,${y0 + 2} 188,${y0 - 12 + i} 208,${y0 + 12}"/>`;
        }).join('')}
        <circle cx="118" cy="74" r="5" fill="#F472B6"/>
      </svg>`;
    case 'iris':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#1E6FEB')}
        <circle cx="110" cy="100" r="76" fill="none" stroke="#1E6FEB" stroke-width="1.2" stroke-dasharray="2 4"/>
        <circle cx="110" cy="100" r="62" fill="#1E6FEB"/>
        <g fill="none" stroke="#F5F7FA" stroke-width="1.6">
          ${[0,60,120,180,240,300].map(a => `<line x1="110" y1="100" x2="${110 + 58 * Math.cos(a * Math.PI / 180)}" y2="${100 + 58 * Math.sin(a * Math.PI / 180)}" transform="rotate(18 110 100)"/>`).join('')}
        </g>
        <polygon points="110,66 139,83 139,117 110,134 81,117 81,83" fill="#F5F7FA"/>
        <circle cx="110" cy="100" r="14" fill="#14181F"/>
        <circle cx="110" cy="100" r="5" fill="#2E9BFF"/>
      </svg>`;
    case 'luna':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        <defs><pattern id="plDot" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.4" fill="#2E9BFF"/></pattern></defs>
        ${cropMarks('#94B2D4')}
        <circle cx="110" cy="100" r="68" fill="url(#plDot)" opacity="0.82"/>
        <circle cx="136" cy="84" r="58" fill="#101622"/>
        <ellipse cx="110" cy="100" rx="94" ry="20" fill="none" stroke="rgba(186,208,232,.48)" stroke-width="0.9" transform="rotate(-22 110 100)"/>
        <circle cx="52" cy="48" r="2.2" fill="#FFFFFF"/>
        <circle cx="182" cy="148" r="3.5" fill="#F472B6"/>
      </svg>`;
    case 'trail':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#14181F')}
        <g stroke="rgba(38,56,78,.22)" stroke-width="0.8">
          ${[36,72,108,144,180].map(v => `<line x1="${v}" y1="16" x2="${v}" y2="184"/>`).join('')}
          ${[40,76,112,148].map(v => `<line x1="16" y1="${v}" x2="204" y2="${v}"/>`).join('')}
        </g>
        <circle cx="110" cy="100" r="58" fill="none" stroke="#1E6FEB" stroke-width="8" stroke-dasharray="18 8"/>
        <circle cx="110" cy="100" r="38" fill="none" stroke="#14181F" stroke-width="1.2"/>
        <circle cx="110" cy="100" r="10" fill="#14181F"/>
        <circle cx="152" cy="60" r="4" fill="#F472B6"/>
      </svg>`;
    case 'pass':
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#FFFFFF')}
        <circle cx="110" cy="100" r="64" fill="rgba(255,255,255,.06)" stroke="rgba(255,255,255,.55)" stroke-width="1"/>
        <ellipse cx="110" cy="100" rx="64" ry="24" fill="none" stroke="rgba(255,255,255,.32)" stroke-width="0.8"/>
        <ellipse cx="110" cy="100" rx="24" ry="64" fill="none" stroke="rgba(255,255,255,.32)" stroke-width="0.8"/>
        <ellipse cx="110" cy="100" rx="94" ry="26" fill="none" stroke="#2E9BFF" stroke-width="2" transform="rotate(-24 110 100)"/>
        <rect x="148" y="61" width="14" height="8" fill="#2E9BFF"/>
        <circle cx="72" cy="138" r="3.5" fill="#F472B6"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 220 200" style="width:100%;height:100%">
        ${cropMarks('#14181F')}
        <circle cx="110" cy="96" r="48" fill="#F472B6" opacity="0.82"/>
        <circle cx="110" cy="96" r="62" fill="none" stroke="#14181F" stroke-width="0.9" stroke-dasharray="3 4"/>
        <path d="M12 126 Q 60 88, 110 120 T 208 112 L 208 188 L 12 188 Z" fill="#14181F"/>
        <path d="M12 150 Q 64 128, 118 152 T 208 140 L 208 188 L 12 188 Z" fill="#1E6FEB"/>
      </svg>`;
  }
}

export function buildPosterHTML(member, themeIdx = 0, { photoUrl = '', signature = '', extraAttr = '' } = {}) {
  const t = POSTER_THEMES[themeIdx % POSTER_THEMES.length];
  const sub = signature ? escapeHtml(signature.slice(0, 26)) : `${member.unit} · ${t.label}`;
  const art = photoUrl
    ? `<img class="poster-photo-halftone" src="${escapeHtml(photoUrl)}" alt="${escapeHtml(member.displayName)}">`
    : graphicSvg(t.key);

  return `
    <article class="poster ${t.cls}" ${extraAttr}>
      ${t.key === 'atlas' ? '<div class="poster-band"></div>' : ''}
      <div class="poster-top"><span>CS·2 / NOTES</span><span>#${member.num}</span></div>
      <div>
        <div class="poster-word">${escapeHtml(t.word)}</div>
        <div class="mono" style="font-size:9px;opacity:.75">${sub}</div>
      </div>
      <div class="poster-art">${art}</div>
      <div class="poster-foot"><span>${escapeHtml(member.displayName)}</span>${renderBarcode()}</div>
    </article>
  `;
}
