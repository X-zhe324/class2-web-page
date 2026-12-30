(() => {
  const field = document.getElementById("nameMarquee");
  if (!field) return;

  const laneYPositions = [.09, .24, .43, .61, .77, .92];
  const laneCount = laneYPositions.length;
  const laneGap = 250;
  const laneRandom = Array.from({ length: laneCount }, (_, lane) => {
    let state = 8147 + lane * 619;
    return () => {
      state = (state * 48271) % 2147483647;
      return state / 2147483647;
    };
  });

  const entryPage = document.getElementById("entryPage");
  const personModal = document.getElementById("personModal");
  const editorModal = document.getElementById("personEditorModal");
  const personImage = document.getElementById("personImage");
  const personTitle = document.getElementById("personCardTitle");
  const personText = document.getElementById("personCardText");
  const personCount = document.getElementById("personPageCount");
  const personPrev = document.getElementById("personPrev");
  const personNext = document.getElementById("personNext");
  const card = document.querySelector(".person-detail-card");
  const editorPages = document.getElementById("personEditorPages");
  const editorForm = document.getElementById("personEditorForm");
  const editorStatus = document.getElementById("personEditorStatus");
  const profileModal = document.getElementById("personProfileModal");
  const profileEditorModal = document.getElementById("personProfileEditorModal");
  const profileFieldsRoot = document.getElementById("personProfileFields");
  const profileInputsRoot = document.getElementById("personProfileInputs");
  const profileForm = document.getElementById("personProfileForm");
  const profileEditorStatus = document.getElementById("personProfileEditorStatus");
  const profileKeys = [
    ["birthday", "生日", "text"],
    ["hometown", "家乡", "text"],
    ["hobbies", "爱好", "textarea"],
    ["signature", "个性签名", "textarea"],
    ["favoriteBook", "喜欢的书籍", "text"],
    ["favoriteMusic", "喜欢的音乐", "text"],
    ["favoriteMovie", "喜欢的电影", "text"],
    ["favoriteFood", "喜欢的美食", "text"],
    ["favoriteGame", "喜欢的游戏", "text"],
    ["favoriteCharacter", "喜欢的二次元或三次元人物", "textarea"],
  ];
  const maxStoryPages = 12;

  let names = [];
  let nodes = [];
  let frame = 0;
  let layoutFrame = 0;
  let lastWidth = 0;
  let lastHeight = 0;
  let startTime = 0;
  let activeName = "";
  let activePages = [];
  let activeProfile = {};
  let activePageIndex = 0;
  let currentUser = null;
  let reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function canEditActiveCard() {
    return Boolean(currentUser && (currentUser.role === "admin" || currentUser.displayName === activeName));
  }

  function updateOwnershipControls() {
    const canEdit = canEditActiveCard();
    document.getElementById("personEditButton").hidden = !canEdit;
    document.getElementById("personProfileEdit").hidden = !canEdit;
    document.getElementById("personProfileDelete").hidden = !canEdit;
  }

  async function refreshCurrentUser() {
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });
      if (!response.ok) {
        currentUser = null;
      } else {
        const result = await readJsonResponse(response, "读取登录状态");
        currentUser = result.user || null;
      }
    } catch {
      currentUser = null;
    }
    updateOwnershipControls();
  }

  async function authorizedFetch(url, options = {}) {
    if (canEditActiveCard()) {
      return fetch(url, { ...options, credentials: "same-origin" });
    }
    let token = sessionStorage.getItem("classMemoryCloudflareAdminToken");
    if (!token) token = window.prompt("请输入管理员密码以编辑同学故事");
    if (!token) throw new Error("已取消管理员验证");
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await fetch(url, {
        ...options,
        headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` },
      });
      if (response.status !== 401) {
        sessionStorage.setItem("classMemoryCloudflareAdminToken", token);
        return response;
      }
      sessionStorage.removeItem("classMemoryCloudflareAdminToken");
      if (attempt === 0) {
        token = window.prompt("管理员密码不正确，请重试");
        if (!token) throw new Error("已取消管理员验证");
      }
    }
    throw new Error("管理员密码不正确");
  }

  async function readJsonResponse(response, action) {
    const body = await response.text();
    if (!body.trim()) {
      throw new Error(`${action}失败（HTTP ${response.status}）。服务器没有返回内容，请刷新页面后重试。`);
    }
    try {
      return JSON.parse(body);
    } catch {
      throw new Error(response.ok
        ? `${action}失败。服务器返回的数据无法解析，请稍后重试。`
        : `${action}失败（HTTP ${response.status}）。请稍后重试。`);
    }
  }

  function buildMarquee() {
    const rect = field.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    if (!width || !height || !names.length) return;

    field.replaceChildren();
    nodes = [];
    lastWidth = width;
    lastHeight = height;
    const spacing = Math.max(laneGap, width * .15);

    names.forEach((name, index) => {
      const lane = index % laneCount;
      const element = document.createElement("button");
      element.type = "button";
      element.className = "marquee-name";
      element.setAttribute("aria-label", `查看${name}的故事卡`);
      element.title = `查看${name}的故事卡`;
      if (name === "陆铭琛") element.classList.add("marquee-name--gold");
      const glyphElements = Array.from(name, (character) => {
        const glyph = document.createElement("span");
        glyph.className = "marquee-glyph";
        glyph.textContent = character;
        element.appendChild(glyph);
        return glyph;
      });
      element.addEventListener("click", () => openPersonStory(name));
      const verticalJitter = (laneRandom[lane]() - .5) * height * .04;
      const laneTop = height * laneYPositions[lane] + verticalJitter;
      const safeTop = Math.min(height - 52, Math.max(32, laneTop));
      element.style.top = `${safeTop}px`;
      field.appendChild(element);
      const elementRect = element.getBoundingClientRect();
      const nameWidth = elementRect.width;
      const glyphs = glyphElements.map((glyph) => {
        const glyphRect = glyph.getBoundingClientRect();
        return { element: glyph, left: glyphRect.left - elementRect.left, width: glyphRect.width };
      });
      nodes.push({ element, name, width: nameWidth, height: elementRect.height, lane, glyphs });
    });

    for (let lane = 0; lane < laneCount; lane += 1) {
      const laneItems = nodes.filter((item) => item.lane === lane);
      const loopLength = width + laneItems.reduce((sum, item) => sum + item.width, 0)
        + laneItems.length * spacing;
      const featuredItem = laneItems.find((item) => item.name === "陆铭琛");
      let laneShift = lane * loopLength / laneCount;
      let offset = 0;
      for (let index = 0; index < laneItems.length; index += 1) {
        const item = laneItems[index];
        const nextItem = laneItems[(index + 1) % laneItems.length];
        item.offset = offset;
        item.loopLength = loopLength;
        item.spacing = spacing;
        offset += nextItem.width + spacing;
      }
      if (featuredItem) {
        const desiredX = Math.max(0, Math.min(width - featuredItem.width - 24, width * .9));
        laneShift = (width + spacing - desiredX - featuredItem.offset + loopLength) % loopLength;
      }
      for (let index = 0; index < laneItems.length; index += 1) {
        const item = laneItems[index];
        item.laneShift = laneShift;
        item.staticX = laneItems.length > 1
          ? (width - item.width) * index / (laneItems.length - 1)
          : Math.max(0, (width - item.width) / 2);
      }
    }

    startTime = performance.now();
    if (reducedMotion.matches) render(0, true);
    else frame = requestAnimationFrame(tick);
  }

  function render(elapsed, staticOnly = false) {
    const fieldRect = field.getBoundingClientRect();
    const heroRect = document.querySelector(".hero")?.getBoundingClientRect();
    const guard = heroRect ? {
      left: heroRect.left - 24,
      right: heroRect.right + 24,
      top: heroRect.top - 18,
      bottom: heroRect.bottom + 18,
    } : null;
    const pixelsPerSecond = Math.max(20, lastWidth * .035);

    for (const item of nodes) {
      const travelDistance = staticOnly ? 0 : elapsed * pixelsPerSecond / 1000;
      const distance = ((travelDistance + item.offset + item.laneShift) % item.loopLength + item.loopLength)
        % item.loopLength;
      const x = staticOnly ? item.staticX : lastWidth + item.spacing - distance;
      const y = parseFloat(item.element.style.top) || 0;
      const yOnPage = fieldRect.top + y;
      const xOnPage = fieldRect.left + x;
      const overlapsHeroVertically = guard && yOnPage < guard.bottom && yOnPage + item.height > guard.top;
      item.element.style.transform = `translate3d(${x}px,0,0)`;
      item.element.style.opacity = staticOnly ? ".48" : ".58";

      for (const glyph of item.glyphs) {
        const glyphLeft = xOnPage + glyph.left;
        const glyphRight = glyphLeft + glyph.width;
        const overlap = overlapsHeroVertically
          ? Math.max(0, Math.min(glyphRight, guard.right) - Math.max(glyphLeft, guard.left))
          : 0;
        glyph.element.style.opacity = String(glyph.width ? Math.max(0, 1 - overlap / glyph.width) : 1);
      }
    }
  }

  function tick(now) {
    render(now - startTime);
    frame = requestAnimationFrame(tick);
  }

  async function openPersonStory(name) {
    activeName = name;
    activePages = [];
    activePageIndex = 0;
    updateOwnershipControls();
    personTitle.textContent = name;
    document.getElementById("personCardStatus").textContent = "正在读取故事卡…";
    entryPage.classList.add("person-story-open");
    personModal.classList.add("open");
    personModal.setAttribute("aria-hidden", "false");
    document.getElementById("personClose").focus({ preventScroll: true });
    renderPersonPage();
    try {
      const response = await fetch(`/api/classmates/${encodeURIComponent(name)}`, { cache: "no-store" });
      const result = await readJsonResponse(response, "读取故事卡");
      if (!response.ok) throw new Error(result.error || "故事卡读取失败");
      if (activeName !== name) return;
      activePages = Array.isArray(result.pages) ? result.pages : [];
      activeProfile = result.profile && typeof result.profile === "object" ? result.profile : {};
      activePageIndex = 0;
      renderPersonPage();
      renderProfile();
      document.getElementById("personCardStatus").textContent = "";
    } catch (error) {
      document.getElementById("personCardStatus").textContent = error.message || "暂时无法读取故事卡";
    }
  }

  function renderPersonPage() {
    personTitle.textContent = activeName;
    const page = activePages[activePageIndex];
    personImage.src = page?.image || "/scenes/welcome.svg";
    personImage.alt = page ? `${activeName}的照片，第 ${activePageIndex + 1} 页` : `${activeName}的故事卡封面`;
    personText.textContent = page?.text || activeProfile.signature || "";
    const hasPages = activePages.length > 0;
    personPrev.hidden = !hasPages || activePages.length < 2;
    personNext.hidden = !hasPages || activePages.length < 2;
    personCount.hidden = !hasPages;
    personCount.textContent = hasPages ? `${activePageIndex + 1} / ${activePages.length}` : "";
    card.classList.remove("shuffle-in", "shuffle-in-back", "shuffle-out", "shuffle-out-back");
  }

  function renderProfile() {
    document.getElementById("personProfileName").textContent = activeName;
    profileFieldsRoot.replaceChildren();
    for (const [key, label] of profileKeys) {
      const term = document.createElement("dt");
      term.textContent = label;
      const definition = document.createElement("dd");
      definition.textContent = String(activeProfile[key] || "");
      profileFieldsRoot.append(term, definition);
    }
    personText.textContent = activePages[activePageIndex]?.text || activeProfile.signature || "";
  }

  function buildProfileEditor() {
    profileInputsRoot.replaceChildren();
    for (const [key, label, type] of profileKeys) {
      const field = document.createElement("label");
      field.className = "person-profile-input-label";
      field.append(document.createTextNode(label));
      const input = type === "textarea" ? document.createElement("textarea") : document.createElement("input");
      input.name = key;
      input.maxLength = 600;
      if (type === "textarea") input.rows = key === "signature" ? 2 : 3;
      else input.type = key === "birthday" ? "date" : "text";
      input.placeholder = `填写${label}`;
      field.append(input);
      profileInputsRoot.append(field);
    }
  }

  function openProfile() {
    renderProfile();
    updateOwnershipControls();
    profileModal.classList.add("open");
    profileModal.setAttribute("aria-hidden", "false");
    document.getElementById("personProfileClose").focus({ preventScroll: true });
  }

  function openProfileEditor() {
    profileForm.reset();
    for (const [key] of profileKeys) {
      const input = profileForm.elements.namedItem(key);
      if (input) input.value = activeProfile[key] || "";
    }
    document.getElementById("personProfileEditorName").textContent = activeName;
    profileEditorStatus.textContent = "";
    profileEditorModal.classList.add("open");
    profileEditorModal.setAttribute("aria-hidden", "false");
    document.getElementById("personProfileEditorClose").focus({ preventScroll: true });
  }

  function turnPersonPage(direction) {
    if (activePages.length < 2) return;
    const nextIndex = (activePageIndex + direction + activePages.length) % activePages.length;
    card.classList.remove("shuffle-in", "shuffle-in-back");
    card.classList.add(direction > 0 ? "shuffle-out" : "shuffle-out-back");
    window.setTimeout(() => {
      activePageIndex = nextIndex;
      const page = activePages[activePageIndex];
      personImage.src = page.image;
      personImage.alt = `${activeName}的照片，第 ${activePageIndex + 1} 页`;
      personText.textContent = page.text;
      personCount.textContent = `${activePageIndex + 1} / ${activePages.length}`;
      card.classList.remove("shuffle-out", "shuffle-out-back");
      card.classList.add(direction > 0 ? "shuffle-in" : "shuffle-in-back");
    }, reducedMotion.matches ? 0 : 280);
  }

  function closePersonStory() {
    personModal.classList.remove("open");
    personModal.setAttribute("aria-hidden", "true");
    entryPage.classList.remove("person-story-open");
    activeName = "";
  }

  function appendEditorPage(page = {}) {
    if (editorPages.children.length >= maxStoryPages) {
      editorStatus.textContent = "每张卡片最多 12 页。";
      return;
    }
    const article = document.createElement("article");
    article.className = "person-editor-page";
    article.dataset.image = page.image || "";
    const head = document.createElement("div");
    head.className = "person-editor-page-head";
    const number = document.createElement("strong");
    number.textContent = `第 ${editorPages.children.length + 1} 页`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "person-remove-page";
    remove.textContent = "移除";
    remove.addEventListener("click", () => {
      article.remove();
      renumberEditorPages();
    });
    head.append(number, remove);

    const preview = document.createElement("img");
    preview.className = "person-editor-preview";
    preview.alt = "当前页照片预览";
    preview.hidden = !page.image;
    if (page.image) preview.src = page.image;

    const photoLabel = document.createElement("label");
    photoLabel.className = "person-editor-label";
    photoLabel.append(document.createTextNode("照片"));
    const file = document.createElement("input");
    file.type = "file";
    file.accept = "image/jpeg,image/png,image/webp,image/gif,image/avif";
    file.className = "person-editor-file";
    file.addEventListener("change", () => {
      const selected = file.files?.[0];
      if (!selected) return;
      if (selected.size > 12 * 1024 * 1024) {
        file.value = "";
        editorStatus.textContent = "照片不能超过 12 MB。";
        return;
      }
      preview.src = URL.createObjectURL(selected);
      preview.hidden = false;
      article.dataset.image = "";
      editorStatus.textContent = "";
    });
    photoLabel.append(file);

    const textLabel = document.createElement("label");
    textLabel.className = "person-editor-label";
    textLabel.append(document.createTextNode("这一页的文字"));
    const text = document.createElement("textarea");
    text.className = "person-editor-text";
    text.rows = 3;
    text.maxLength = 600;
    text.required = true;
    text.placeholder = "写下这张照片里的故事";
    text.value = page.text || "";
    textLabel.append(text);

    article.append(head, preview, photoLabel, textLabel);
    editorPages.append(article);
    renumberEditorPages();
  }

  function renumberEditorPages() {
    [...editorPages.children].forEach((page, index) => {
      page.querySelector(".person-editor-page-head strong").textContent = `第 ${index + 1} 页`;
      page.querySelector(".person-editor-file").name = `pageImage${index}`;
    });
  }

  function openEditor() {
    editorForm.reset();
    editorPages.replaceChildren();
    editorStatus.textContent = "";
    document.getElementById("personEditorName").textContent = activeName;
    if (activePages.length) activePages.forEach((page) => appendEditorPage(page));
    else appendEditorPage();
    editorModal.classList.add("open");
    editorModal.setAttribute("aria-hidden", "false");
    document.getElementById("personEditorClose").focus({ preventScroll: true });
  }

  document.getElementById("personClose").addEventListener("click", closePersonStory);
  personModal.addEventListener("click", (event) => {
    if (event.target === personModal) closePersonStory();
  });
  personPrev.addEventListener("click", () => turnPersonPage(-1));
  personNext.addEventListener("click", () => turnPersonPage(1));
  document.getElementById("personEditButton").addEventListener("click", openEditor);
  document.getElementById("personDetailsButton").addEventListener("click", openProfile);
  document.getElementById("personProfileClose").addEventListener("click", () => {
    profileModal.classList.remove("open");
    profileModal.setAttribute("aria-hidden", "true");
  });
  profileModal.addEventListener("click", (event) => {
    if (event.target === profileModal) {
      profileModal.classList.remove("open");
      profileModal.setAttribute("aria-hidden", "true");
    }
  });
  document.getElementById("personProfileEdit").addEventListener("click", openProfileEditor);
  document.getElementById("personProfileDelete").addEventListener("click", async (event) => {
    if (!activeName) return;
    const confirmed = window.confirm(`确定删除${activeName}的个人介绍卡吗？这只会清空个人资料，图文故事和照片会保留。`);
    if (!confirmed) return;
    const button = event.currentTarget;
    button.disabled = true;
    const status = document.getElementById("personProfileStatus");
    status.textContent = "正在删除个人介绍卡…";
    try {
      const response = await authorizedFetch(`/api/classmates/${encodeURIComponent(activeName)}/profile`, {
        method: "DELETE",
      });
      const result = await readJsonResponse(response, "删除个人介绍卡");
      if (!response.ok) throw new Error(result.error || "删除失败");
      activeProfile = {};
      renderProfile();
      status.textContent = "个人介绍卡已删除，图文故事和照片已保留。";
    } catch (error) {
      status.textContent = error.message || "删除失败，请稍后重试。";
    } finally {
      button.disabled = false;
    }
  });
  document.getElementById("personProfileEditorClose").addEventListener("click", () => {
    profileEditorModal.classList.remove("open");
    profileEditorModal.setAttribute("aria-hidden", "true");
  });
  profileEditorModal.addEventListener("click", (event) => {
    if (event.target === profileEditorModal) {
      profileEditorModal.classList.remove("open");
      profileEditorModal.setAttribute("aria-hidden", "true");
    }
  });
  document.getElementById("personProfileForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const profile = Object.fromEntries(profileKeys.map(([key]) => [
      key,
      String(profileForm.elements.namedItem(key)?.value || "").trim(),
    ]));
    const saveButton = document.getElementById("personProfileSaveButton");
    saveButton.disabled = true;
    profileEditorStatus.textContent = "正在保存个人介绍…";
    try {
      const response = await authorizedFetch(`/api/classmates/${encodeURIComponent(activeName)}/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const result = await readJsonResponse(response, "保存个人介绍");
      if (!response.ok) throw new Error(result.error || "保存失败");
      activeProfile = result.profile && typeof result.profile === "object" ? result.profile : profile;
      renderProfile();
      document.getElementById("personCardStatus").textContent = "个人介绍已保存";
      profileEditorModal.classList.remove("open");
      profileEditorModal.setAttribute("aria-hidden", "true");
    } catch (error) {
      profileEditorStatus.textContent = error.message || "保存失败，请稍后重试。";
    } finally {
      saveButton.disabled = false;
    }
  });
  document.getElementById("personEditorClose").addEventListener("click", () => {
    editorModal.classList.remove("open");
    editorModal.setAttribute("aria-hidden", "true");
  });
  editorModal.addEventListener("click", (event) => {
    if (event.target === editorModal) {
      editorModal.classList.remove("open");
      editorModal.setAttribute("aria-hidden", "true");
    }
  });
  document.getElementById("personAddPage").addEventListener("click", () => appendEditorPage());

  editorForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const blocks = [...editorPages.children];
    if (!blocks.length) {
      editorStatus.textContent = "请至少保留一页图文内容。";
      return;
    }
    if (blocks.length > maxStoryPages) {
      editorStatus.textContent = "每张卡片最多 12 页。";
      return;
    }
    for (const [index, block] of blocks.entries()) {
      if (!block.dataset.image && !block.querySelector(".person-editor-file").files?.length) {
        editorStatus.textContent = `请为第 ${index + 1} 页选择一张照片。`;
        return;
      }
      if (!block.querySelector(".person-editor-text").value.trim()) {
        editorStatus.textContent = `请为第 ${index + 1} 页填写文字。`;
        return;
      }
    }

    const form = new FormData();
    form.set("pageManifest", JSON.stringify(blocks.map((block) => ({
      image: block.dataset.image,
      text: block.querySelector(".person-editor-text").value,
    }))));
    blocks.forEach((block, index) => {
      const file = block.querySelector(".person-editor-file").files?.[0];
      if (file) form.set(`pageImage${index}`, file);
    });
    const saveButton = document.getElementById("personSaveButton");
    saveButton.disabled = true;
    editorStatus.textContent = "正在保存图文卡…";
    try {
      const response = await authorizedFetch(`/api/classmates/${encodeURIComponent(activeName)}`, {
        method: "PUT",
        body: form,
      });
      const result = await readJsonResponse(response, "保存图文卡");
      if (!response.ok) throw new Error(result.error || "保存失败");
      activePages = Array.isArray(result.pages) ? result.pages : [];
      activePageIndex = 0;
      renderPersonPage();
      renderProfile();
      document.getElementById("personCardStatus").textContent = "图文卡已保存";
      editorModal.classList.remove("open");
      editorModal.setAttribute("aria-hidden", "true");
    } catch (error) {
      editorStatus.textContent = error.message || "保存失败，请稍后重试。";
    } finally {
      saveButton.disabled = false;
    }
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (profileEditorModal.classList.contains("open")) {
        profileEditorModal.classList.remove("open");
        profileEditorModal.setAttribute("aria-hidden", "true");
      } else if (profileModal.classList.contains("open")) {
        profileModal.classList.remove("open");
        profileModal.setAttribute("aria-hidden", "true");
      } else if (editorModal.classList.contains("open")) {
        editorModal.classList.remove("open");
        editorModal.setAttribute("aria-hidden", "true");
      } else if (personModal.classList.contains("open")) closePersonStory();
    }
    if (personModal.classList.contains("open") && !editorModal.classList.contains("open")) {
      if (event.key === "ArrowRight") turnPersonPage(1);
      if (event.key === "ArrowLeft") turnPersonPage(-1);
    }
  });

  buildProfileEditor();
  function scheduleMarqueeBuild() {
    cancelAnimationFrame(layoutFrame);
    layoutFrame = requestAnimationFrame(() => {
      const rect = field.getBoundingClientRect();
      if (!names.length || !rect.width || !rect.height) return;
      if (!nodes.length || Math.abs(rect.width - lastWidth) > 18 || Math.abs(rect.height - lastHeight) > 18) {
        cancelAnimationFrame(frame);
        buildMarquee();
      }
    });
  }

  let namesRequest;
  async function init() {
    if (namesRequest) return namesRequest;
    namesRequest = (async () => {
    try {
      await refreshCurrentUser();
      const response = await fetch("/entry/names.json", { cache: "no-store" });
      if (!response.ok) throw new Error(`names.json returned ${response.status}`);
      const list = await readJsonResponse(response, "读取姓名弹幕");
      if (!Array.isArray(list)) throw new Error("姓名数据格式不正确");
      names = list.map((name) => String(name).trim()).filter(Boolean);
      scheduleMarqueeBuild();
    } catch (error) {
      console.warn("姓名弹幕未能加载", error);
      namesRequest = null;
    }
    })();
    return namesRequest;
  }

  window.addEventListener("resize", scheduleMarqueeBuild, { passive: true });
  window.addEventListener("pageshow", () => {
    if (names.length) scheduleMarqueeBuild();
    else init();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (names.length) scheduleMarqueeBuild();
      else init();
    }
  });
  if ("ResizeObserver" in window) new ResizeObserver(scheduleMarqueeBuild).observe(field);

  reducedMotion.addEventListener?.("change", () => {
    cancelAnimationFrame(frame);
    if (reducedMotion.matches) render(0, true);
    else {
      startTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  });

  init();
})();
