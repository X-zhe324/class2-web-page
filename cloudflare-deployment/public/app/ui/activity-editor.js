import { createActivity, updateActivity, compressImageFile } from '../api.js';
import { openDialog, toast, escapeHtml } from './dialog.js';

const MAX_PAGES = 12;

export function openActivityEditor(existing = null, onSaved) {
  const form = document.createElement('form');
  form.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 180px;gap:12px">
      <div class="hud-field">
        <label for="aeTitle">活动标题</label>
        <input id="aeTitle" class="hud-input" name="title" required maxlength="70" placeholder="例如：春日郊游" value="${escapeHtml(existing?.title || '')}">
      </div>
      <div class="hud-field">
        <label for="aeDate">活动日期</label>
        <input id="aeDate" class="hud-input" name="date" type="date" required value="${escapeHtml(existing?.date || new Date().toISOString().slice(0, 10))}">
      </div>
    </div>
    <div class="hud-field">
      <label for="aeDesc">总说明</label>
      <textarea id="aeDesc" class="hud-textarea" name="description" rows="2" required placeholder="写下这一天的故事">${escapeHtml(existing?.description || '')}</textarea>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin:14px 0 10px">
      <strong style="font-size:13px">图文页（1–12 页 · 前端自动压缩至长边 ≤2560px）</strong>
      <button class="btn-outline btn-sm" type="button" id="aeAddPage">＋ 添加一页</button>
    </div>
    <div id="aePages"></div>
    <p id="aeStatus" class="mono" style="margin:8px 0 0;font-size:10px;color:#c7321a;min-height:14px"></p>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px">
      <button class="btn-outline btn-sm" type="button" data-dialog-close>取消</button>
      <button class="btn-accent btn-sm" type="submit" id="aeSubmit">${existing ? '保存修改 »' : '发布活动 »'}</button>
    </div>
  `;

  const pagesRoot = form.querySelector('#aePages');
  const statusEl = form.querySelector('#aeStatus');
  const objectUrls = [];

  const handle = openDialog({
    title: existing ? '编辑活动图文卡' : '新增活动档案',
    badge: existing ? 'EDIT' : 'NEW',
    content: form,
    onClose: () => objectUrls.forEach(u => URL.revokeObjectURL(u)),
  });

  const renumber = () => {
    [...pagesRoot.children].forEach((el, idx) => {
      el.querySelector('.ed-pnum').textContent = `PAGE ${String(idx + 1).padStart(2, '0')}`;
    });
  };

  const addPage = (page = {}) => {
    if (pagesRoot.children.length >= MAX_PAGES) {
      statusEl.textContent = '最多支持 12 页图文内容';
      return;
    }
    const block = document.createElement('div');
    block.className = 'ed-page';
    block.dataset.image = page.image || '';
    block._file = null;

    block.innerHTML = `
      <div class="ed-page-head">
        <span class="tag-num ed-pnum">PAGE 01</span>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn-outline btn-sm" data-move="-1" title="上移">↑</button>
          <button type="button" class="btn-outline btn-sm" data-move="1" title="下移">↓</button>
          <button type="button" class="btn-danger btn-sm" data-rm>移除</button>
        </div>
      </div>
      <img class="ed-preview" alt="页面预览" ${page.image ? `src="${escapeHtml(page.image)}"` : 'hidden'}>
      <div class="hud-field">
        <label>选择照片（JPG / PNG / WebP / GIF / AVIF，≤12MB）</label>
        <input class="hud-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif">
      </div>
      <div class="hud-field" style="margin-bottom:0">
        <label>本页文字</label>
        <textarea class="hud-textarea" rows="2" maxlength="600" required placeholder="为这张照片写一句话">${escapeHtml(page.text || '')}</textarea>
      </div>
    `;

    const fileInput = block.querySelector('input[type="file"]');
    const preview = block.querySelector('.ed-preview');
    fileInput.addEventListener('change', async () => {
      const raw = fileInput.files?.[0];
      if (!raw) return;
      try {
        statusEl.textContent = '正在校验与压缩图片…';
        const compressed = await compressImageFile(raw);
        block._file = compressed;
        block.dataset.image = '';
        const url = URL.createObjectURL(compressed);
        objectUrls.push(url);
        preview.src = url;
        preview.hidden = false;
        statusEl.textContent = `已就绪：${Math.round(compressed.size / 1024)} KB`;
      } catch (err) {
        fileInput.value = '';
        statusEl.textContent = err.message;
      }
    });

    block.querySelector('[data-rm]').addEventListener('click', () => {
      if (pagesRoot.children.length <= 1) { statusEl.textContent = '至少保留一页'; return; }
      block.remove();
      renumber();
    });
    block.querySelectorAll('[data-move]').forEach(btn => {
      btn.addEventListener('click', () => {
        const dir = Number(btn.dataset.move);
        if (dir < 0 && block.previousElementSibling) pagesRoot.insertBefore(block, block.previousElementSibling);
        if (dir > 0 && block.nextElementSibling) pagesRoot.insertBefore(block.nextElementSibling, block);
        renumber();
      });
    });

    pagesRoot.appendChild(block);
    renumber();
  };

  const initialPages = existing?.pages?.length
    ? existing.pages
    : (existing?.photos?.length ? existing.photos.map(img => ({ image: img, text: existing.description || '' })) : [{ image: '', text: '' }]);
  initialPages.forEach(p => addPage(p));

  form.querySelector('#aeAddPage').addEventListener('click', () => addPage());

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const blocks = [...pagesRoot.children];
    for (let i = 0; i < blocks.length; i++) {
      if (!blocks[i].dataset.image && !blocks[i]._file) {
        statusEl.textContent = `请为第 ${i + 1} 页选择照片`;
        return;
      }
      if (!blocks[i].querySelector('textarea').value.trim()) {
        statusEl.textContent = `请为第 ${i + 1} 页填写文字`;
        return;
      }
    }

    const fd = new FormData();
    fd.set('title', form.elements.title.value.trim());
    fd.set('date', form.elements.date.value);
    fd.set('description', form.elements.description.value.trim());
    fd.set('pageManifest', JSON.stringify(blocks.map(b => ({
      image: b.dataset.image || '',
      text: b.querySelector('textarea').value.trim(),
    }))));
    blocks.forEach((b, i) => {
      if (b._file) fd.set(`pageImage${i}`, b._file);
    });

    const btn = form.querySelector('#aeSubmit');
    btn.disabled = true;
    statusEl.textContent = '正在提交至云端…';
    try {
      const saved = existing ? await updateActivity(existing.id, fd) : await createActivity(fd);
      toast(existing ? '活动卡片已更新' : '新活动已发布');
      handle.close();
      onSaved?.(saved);
    } catch (err) {
      statusEl.textContent = err.message || '保存失败';
    } finally {
      btn.disabled = false;
    }
  });
}
