/**
 * Class Terminal (打字机终端)
 * IME-safe keystroke listener adapted from YHMX · Field Terminal src/journal/keystrokes.js (MIT License, Copyright (c) 2026 YHMX).
 * Drives a live printhead carriage indicator, animated thermal paper feed strip, LED strike pulse,
 * and optional mechanical tick SFX while keeping localStorage CRUD / JSON backup intact.
 */
import { CONFIG } from '../config.js';
import { openDialog, confirmDialog, toast, escapeHtml } from '../ui/dialog.js';
import { openGuideModal } from '../ui/guide-modal.js';
import { playTick, store } from '../store.js';

const STORAGE_KEY = 'cs2_terminal_logs_v1';
const MAX_LEN = 400;

function loadLogs() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(raw)) return raw;
  } catch {}
  return [];
}
function saveLogs(list) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch {}
}

// IME-safe keystroke action emitter (from YHMX src/journal/keystrokes.js, MIT)
function listenToKeys(field, act) {
  let composing = false, awaitingCommit = false, commit = 0;
  const count = value => {
    if (!value) return 1;
    if (value.length > 12) return 6;
    const n = Array.from(value).length;
    return n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 6;
  };
  const finish = () => { clearTimeout(commit); awaitingCommit = false; };
  field.addEventListener('compositionstart', () => { composing = true; finish(); });
  field.addEventListener('compositionend', e => {
    composing = false;
    if (!e.data) return;
    const steps = count(e.data);
    awaitingCommit = true;
    commit = window.setTimeout(() => { awaitingCommit = false; act('strike', steps); }, 0);
  });
  field.addEventListener('input', e => {
    if (composing || e.isComposing) return;
    const type = e.inputType || '';
    if (awaitingCommit) finish();
    if (type === 'insertLineBreak' || type === 'insertParagraph') act('line', 1);
    else if (type.startsWith('delete') || type === 'historyUndo') act('back', 1);
    else if (type === 'insertFromPaste' || type === 'insertFromDrop') act('strike', 6);
    else act('strike', count(e.data));
  });
}

export function renderTerminalView(container, { navigate }) {
  let logs = loadLogs();
  let tag = '随记';
  let filterTag = 'all';
  let searchQ = '';
  let editingId = null;
  let twTimer = 0;
  let carriageCol = 0;
  let ledTimer = 0;

  container.innerHTML = `
    <section class="terminal-view dot-grid" aria-label="打字机终端">
      <aside class="term-left">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;position:relative;z-index:3">
          <button class="btn-outline btn-sm" type="button" id="tmBackHome">← 返回总览</button>
          <span class="mono" style="font-size:10px;color:var(--ink-soft)">TERMINAL // TYPEWRITER</span>
        </div>
        <div class="term-giant-log" aria-hidden="true">LOG</div>
        <div class="term-printer-wrap">
          <div class="term-carriage-rail" aria-hidden="true">
            <span class="term-carriage-head" id="tmCarriage"></span>
          </div>
          <img src="/assets/renders/terminal-printer.webp" srcset="/assets/renders/terminal-printer.webp 1x, /assets/renders/terminal-printer@2x.webp 2x" alt="CS·2 工业日志记录机">
          <div id="tmSlipSlot" style="width:100%"></div>
        </div>
        <div>
          <div class="term-typewriter" id="tmTypewriter" aria-live="off"></div>
          <div class="term-status-row" style="margin-top:10px">
            <span class="term-led" id="tmLed"><i id="tmLedDot"></i>LOCALSTORAGE · IME TYPEWRITER</span>
            <button class="btn-outline btn-sm" type="button" id="tmGuideBtn">设置</button>
          </div>
        </div>
      </aside>

      <div class="term-right">
        <div class="term-composer">
          <div class="term-tag-bar">
            <div class="term-tags">
              <button class="term-tag-btn active" type="button" data-tag="随记">随记</button>
              <button class="term-tag-btn" type="button" data-tag="想法">想法</button>
            </div>
            <span class="mono" style="font-size:9.5px;color:var(--ink-soft)">打字联动纸带与打印头 · 仅存于本机</span>
          </div>
          <textarea class="hud-textarea" id="tmInput" rows="4" maxlength="${MAX_LEN}" placeholder="写下今天的记录或想法（键入时左侧打印头与状态灯联动）"></textarea>
          <div class="term-composer-foot">
            <span class="mono" style="font-size:10px;color:var(--ink-soft)" id="tmCount">0 / ${MAX_LEN}</span>
            <div style="display:flex;gap:8px">
              <button class="btn-outline btn-sm" type="button" id="tmCancelEdit" hidden>取消</button>
              <button class="btn-accent btn-sm" type="button" id="tmSubmit">写入并出纸 »</button>
            </div>
          </div>
        </div>

        <div class="term-list-head">
          <strong style="font-size:15px">我的随记 <span class="tag-num" id="tmTotal">${logs.length}</span></strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            <input class="hud-input" id="tmSearch" type="search" placeholder="搜索" style="width:130px;padding:6px 10px;font-size:12px">
            <select class="hud-select" id="tmFilter" style="width:auto;padding:6px 8px;font-size:12px">
              <option value="all">全部</option>
              <option value="随记">随记</option>
              <option value="想法">想法</option>
            </select>
            <button class="btn-dark btn-sm" type="button" id="tmPublicBtn">拟公开标记</button>
            <button class="btn-outline btn-sm" type="button" id="tmExportBtn">导出</button>
            <label class="btn-outline btn-sm" style="cursor:pointer">导入<input type="file" id="tmImportInput" accept="application/json" hidden></label>
          </div>
        </div>

        <div class="term-list" id="tmList"></div>
      </div>
    </section>
  `;

  const input = container.querySelector('#tmInput');
  const countEl = container.querySelector('#tmCount');
  const listEl = container.querySelector('#tmList');
  const totalEl = container.querySelector('#tmTotal');
  const submitBtn = container.querySelector('#tmSubmit');
  const cancelBtn = container.querySelector('#tmCancelEdit');
  const carriage = container.querySelector('#tmCarriage');
  const ledDot = container.querySelector('#tmLedDot');

  const updateCount = () => { countEl.textContent = `${input.value.length} / ${MAX_LEN}`; };

  const pulseCarriage = (kind, steps) => {
    if (kind === 'line') carriageCol = 0;
    else if (kind === 'back') carriageCol = Math.max(0, carriageCol - steps);
    else carriageCol = (carriageCol + steps) % 28;
    if (carriage) carriage.style.left = `${(carriageCol / 28) * 90 + 2}%`;
    if (ledDot) {
      ledDot.classList.add('strike');
      clearTimeout(ledTimer);
      ledTimer = window.setTimeout(() => ledDot.classList.remove('strike'), 120);
    }
    if (kind === 'strike') playTick(1120 + (carriageCol % 5) * 45, 0.012);
    else if (kind === 'line') playTick(620, 0.028);
  };
  listenToKeys(input, pulseCarriage);

  const renderList = () => {
    totalEl.textContent = String(logs.length);
    const filtered = logs.filter(item => {
      if (filterTag !== 'all' && item.tag !== filterTag) return false;
      if (searchQ && !(item.text + item.tag).toLowerCase().includes(searchQ)) return false;
      return true;
    });
    if (!filtered.length) {
      listEl.innerHTML = `<div class="mono" style="padding:28px;text-align:center;border-bottom:1px dashed var(--line);font-size:11px;color:var(--ink-soft)">暂无随记，在上方写下第一条吧。</div>`;
      return;
    }
    listEl.innerHTML = filtered.map(item => `
      <article class="term-entry" data-id="${escapeHtml(item.id)}">
        <div class="term-entry-top">
          <span><span class="tag-num" style="${item.tag === '想法' ? 'background:#14181F;color:#2E9BFF' : ''}">${escapeHtml(item.tag)}</span> &nbsp;${escapeHtml(item.createdAt)}${item.publicDraft ? ' · <strong style="color:#1E6FEB">待公开</strong>' : ''}</span>
          <span>${item.text.length} CHARS</span>
        </div>
        <p>${escapeHtml(item.text)}</p>
        <div class="term-entry-actions">
          <button class="btn-outline btn-sm" type="button" data-edit="${escapeHtml(item.id)}">编辑</button>
          <button class="btn-danger btn-sm" type="button" data-del="${escapeHtml(item.id)}">删除</button>
        </div>
      </article>
    `).join('');

    listEl.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const it = logs.find(x => x.id === btn.dataset.edit); if (!it) return;
        editingId = it.id; tag = it.tag;
        container.querySelectorAll('[data-tag]').forEach(b => b.classList.toggle('active', b.dataset.tag === tag));
        input.value = it.text; updateCount();
        submitBtn.textContent = '保存修改 »'; cancelBtn.hidden = false; input.focus();
      });
    });
    listEl.querySelectorAll('[data-del]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!await confirmDialog('确定删除这条本地随记吗？', '删除随记')) return;
        logs = logs.filter(x => x.id !== btn.dataset.del);
        saveLogs(logs); toast('已删除'); renderList();
      });
    });
  };

  container.querySelectorAll('[data-tag]').forEach(btn => {
    btn.addEventListener('click', () => {
      tag = btn.dataset.tag;
      container.querySelectorAll('[data-tag]').forEach(b => b.classList.toggle('active', b === btn));
      playTick(840, 0.02);
    });
  });
  input.addEventListener('input', updateCount);
  cancelBtn.addEventListener('click', () => {
    editingId = null; input.value = ''; updateCount(); submitBtn.textContent = '写入并出纸 »'; cancelBtn.hidden = true;
  });
  submitBtn.addEventListener('click', () => {
    const text = input.value.trim();
    if (!text) { toast('请先输入内容'); return; }
    if (editingId) {
      const target = logs.find(x => x.id === editingId);
      if (target) { target.text = text; target.tag = tag; }
      editingId = null; submitBtn.textContent = '写入并出纸 »'; cancelBtn.hidden = true;
      toast('随记已更新');
    } else {
      const stamp = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
      logs.unshift({ id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, tag, text, publicDraft: false, createdAt: stamp });
      toast('已写入本地随记');
    }
    saveLogs(logs);
    const slipSlot = container.querySelector('#tmSlipSlot');
    if (slipSlot) {
      slipSlot.innerHTML = `<div class="term-slip"><strong>PRINT OK</strong> · [${escapeHtml(tag)}] ${escapeHtml(text.slice(0, 26))}${text.length > 26 ? '…' : ''}</div>`;
    }
    carriageCol = 0; if (carriage) carriage.style.left = '2%';
    input.value = ''; updateCount(); playTick(1080, 0.04); renderList();
  });

  const twEl = container.querySelector('#tmTypewriter');
  const bootLine = `CS·2 TERMINAL // ONLINE · ${logs.length} ENTRIES`;
  if (store.settings.reducedMotion) twEl.textContent = bootLine;
  else {
    let i = 0;
    const stepTw = () => {
      if (!twEl.isConnected) return;
      twEl.textContent = bootLine.slice(0, i);
      if (i < bootLine.length) { i += 2; twTimer = window.setTimeout(stepTw, 28); }
    };
    stepTw();
  }

  container.querySelector('#tmBackHome').addEventListener('click', () => navigate('/home'));
  container.querySelector('#tmSearch').addEventListener('input', e => { searchQ = e.target.value.trim().toLowerCase(); renderList(); });
  container.querySelector('#tmFilter').addEventListener('change', e => { filterTag = e.target.value; renderList(); });
  container.querySelector('#tmGuideBtn').addEventListener('click', () => openGuideModal());
  container.querySelector('#tmExportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: CONFIG.brand, exportedAt: new Date().toISOString(), logs }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.download = `cs2-terminal-logs-${new Date().toISOString().slice(0, 10)}.json`; a.href = url; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); toast('已导出 JSON 备份');
  });
  container.querySelector('#tmImportInput').addEventListener('change', async e => {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const incoming = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.logs) ? parsed.logs : null);
      if (!incoming) throw new Error('JSON 格式不正确');
      logs = incoming.filter(x => x && typeof x.text === 'string').map(x => ({
        id: String(x.id || `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
        tag: x.tag === '想法' ? '想法' : '随记',
        text: x.text.slice(0, MAX_LEN),
        publicDraft: Boolean(x.publicDraft),
        createdAt: String(x.createdAt || ''),
      }));
      saveLogs(logs); renderList(); toast(`已导入 ${logs.length} 条随记`);
    } catch (err) { toast(err.message || '导入失败'); }
    e.target.value = '';
  });
  container.querySelector('#tmPublicBtn').addEventListener('click', () => {
    const wrap = document.createElement('div');
    wrap.innerHTML = `<div class="term-public-note">当前勾选仅存于本机 <code>localStorage</code>。公开留言同步待协作者 <strong>X-zhe324</strong> 确认后端接口后开启。</div>${logs.length ? logs.map(item => `<label class="public-pick-item"><input type="checkbox" data-pub="${escapeHtml(item.id)}" ${item.publicDraft ? 'checked' : ''} style="margin-top:4px"><div><div class="mono" style="font-size:9px;opacity:.65">${escapeHtml(item.tag)} · ${escapeHtml(item.createdAt)}</div><div>${escapeHtml(item.text)}</div></div></label>`).join('') : '<p class="mono" style="opacity:.6">暂无随记</p>'}<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn-outline btn-sm" type="button" data-dialog-close>取消</button><button class="btn-accent btn-sm" type="button" id="pubSaveBtn">保存标记 »</button></div>`;
    const h = openDialog({ title: '拟公开随记（本地标记）', badge: 'PUB', content: wrap });
    wrap.querySelector('#pubSaveBtn').addEventListener('click', () => {
      const checked = new Set([...wrap.querySelectorAll('[data-pub]:checked')].map(el => el.dataset.pub));
      logs.forEach(item => { item.publicDraft = checked.has(item.id); });
      saveLogs(logs); toast(`已标记 ${checked.size} 条`); h.close(); renderList();
    });
  });

  renderList();
  return () => { clearTimeout(twTimer); clearTimeout(ledTimer); };
}
