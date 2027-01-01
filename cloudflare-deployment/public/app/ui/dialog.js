const openStack = [];
let toastTimer = 0;

export function toast(message, duration = 2400) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), duration);
}

function getFocusable(root) {
  return [...root.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')]
    .filter(el => el.offsetParent !== null);
}

export function openDialog({ title, badge = 'SYS', content, footer = '', size = '', onMount, onClose }) {
  const layer = document.getElementById('dialogLayer') || document.body;
  const prevFocus = document.activeElement;
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-card ${size}" role="dialog" aria-modal="true" aria-label="${escapeAttr(title)}">
      <div class="modal-head">
        <strong><span class="tag-num">${escapeHtml(badge)}</span><span>${escapeHtml(title)}</span></strong>
        <button class="modal-close" type="button" data-dialog-close aria-label="关闭弹窗">×</button>
      </div>
      <div class="modal-body" data-dialog-body></div>
      ${footer ? `<div class="modal-foot" data-dialog-foot>${footer}</div>` : ''}
    </div>
  `;
  const bodyEl = modal.querySelector('[data-dialog-body]');
  if (typeof content === 'string') bodyEl.innerHTML = content;
  else if (content instanceof Node) bodyEl.appendChild(content);

  let closed = false;
  const close = (result) => {
    if (closed) return;
    closed = true;
    const idx = openStack.indexOf(handle);
    if (idx >= 0) openStack.splice(idx, 1);
    modal.remove();
    document.removeEventListener('keydown', onKey);
    if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus({ preventScroll: true });
    onClose?.(result);
  };

  const onKey = (e) => {
    if (openStack[openStack.length - 1] !== handle) return;
    if (e.key === 'Escape') { e.preventDefault(); close(null); return; }
    if (e.key === 'Tab') {
      const list = getFocusable(modal);
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };

  modal.addEventListener('click', e => {
    if (e.target === modal || e.target.closest('[data-dialog-close]')) close(null);
  });
  document.addEventListener('keydown', onKey);

  const handle = { el: modal, bodyEl, close };
  openStack.push(handle);
  layer.appendChild(modal);

  onMount?.(handle);
  const first = getFocusable(modal)[0];
  first?.focus({ preventScroll: true });
  return handle;
}

export function hasOpenDialog() {
  return openStack.length > 0;
}

export function closeTopDialog() {
  openStack[openStack.length - 1]?.close(null);
}

export function confirmDialog(message, title = '操作确认') {
  return new Promise(resolve => {
    let settled = false;
    const done = val => { if (!settled) { settled = true; resolve(val); } };
    openDialog({
      title,
      badge: 'CHK',
      size: 'narrow',
      content: `<p style="margin:0;line-height:1.8;font-size:13.5px">${escapeHtml(message)}</p>`,
      footer: `<button class="btn-outline btn-sm" type="button" data-confirm="0">取消</button><button class="btn-accent btn-sm" type="button" data-confirm="1">确认执行 »</button>`,
      onMount(handle) {
        handle.el.querySelector('[data-confirm="0"]').addEventListener('click', () => { done(false); handle.close(false); });
        handle.el.querySelector('[data-confirm="1"]').addEventListener('click', () => { done(true); handle.close(true); });
      },
      onClose: () => done(false),
    });
  });
}

export function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function escapeAttr(str) {
  return escapeHtml(str).replace(/`/g, '&#96;');
}
