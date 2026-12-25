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

  let names = [];
  let nodes = [];
  let frame = 0;
  let lastWidth = 0;
  let lastHeight = 0;
  let startTime = 0;
  let reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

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
      const element = document.createElement("span");
      element.className = "marquee-name";
      if (name === "陆铭琛") element.classList.add("marquee-name--gold");
      const glyphElements = Array.from(name, (character) => {
        const glyph = document.createElement("span");
        glyph.className = "marquee-glyph";
        glyph.textContent = character;
        element.appendChild(glyph);
        return glyph;
      });
      const verticalJitter = (laneRandom[lane]() - .5) * height * .04;
      const laneTop = height * laneYPositions[lane] + verticalJitter;
      const safeTop = Math.min(height - 52, Math.max(32, laneTop));
      element.style.top = `${safeTop}px`;
      field.appendChild(element);
      const elementRect = element.getBoundingClientRect();
      const nameWidth = elementRect.width;
      const glyphs = glyphElements.map((glyph) => {
        const rect = glyph.getBoundingClientRect();
        return { element: glyph, left: rect.left - elementRect.left, width: rect.width };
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
    if (reducedMotion.matches) {
      render(0, true);
    } else {
      frame = requestAnimationFrame(tick);
    }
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
      const opacity = staticOnly ? .48 : .58;
      item.element.style.transform = `translate3d(${x}px,0,0)`;
      item.element.style.opacity = String(opacity);

      for (const glyph of item.glyphs) {
        const glyphLeft = xOnPage + glyph.left;
        const glyphRight = glyphLeft + glyph.width;
        const overlap = overlapsHeroVertically
          ? Math.max(0, Math.min(glyphRight, guard.right) - Math.max(glyphLeft, guard.left))
          : 0;
        const glyphOpacity = glyph.width ? Math.max(0, 1 - overlap / glyph.width) : 1;
        glyph.element.style.opacity = String(glyphOpacity);
      }
    }
  }

  function tick(now) {
    render(now - startTime);
    frame = requestAnimationFrame(tick);
  }

  async function init() {
    try {
      const response = await fetch("/entry/names.json", { cache: "no-cache" });
      if (!response.ok) throw new Error(`names.json returned ${response.status}`);
      const list = await response.json();
      if (!Array.isArray(list)) throw new Error("姓名数据格式不正确");
      names = list.map((name) => String(name).trim()).filter(Boolean);
      buildMarquee();
    } catch (error) {
      console.warn("姓名弹幕未能加载", error);
    }
  }

  window.addEventListener("resize", () => {
    const rect = field.getBoundingClientRect();
    if (Math.abs(rect.width - lastWidth) > 18 || Math.abs(rect.height - lastHeight) > 18) {
      cancelAnimationFrame(frame);
      buildMarquee();
    }
  }, { passive: true });

  reducedMotion.addEventListener?.("change", () => {
    cancelAnimationFrame(frame);
    if (reducedMotion.matches) {
      render(0, true);
    } else {
      startTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  });

  init();
})();
