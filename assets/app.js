(function () {
  const docEl = document.getElementById('doc');
  const tocEl = document.getElementById('toc-content');
  const progressEl = document.getElementById('reading-progress');
  const backTopBtn = document.getElementById('back-to-top');
  const tocToggleBtn = document.getElementById('toc-toggle');
  const tocGlobalToggle = document.getElementById('toc-global-toggle');
  const mobileOverlay = document.getElementById('mobile-overlay');
  const copyLinkBtn = document.getElementById('copy-link-btn');
  const MD_PATH = 'content/tutorial.md';

  function updateOffsetsVar() {
    const topnav = document.querySelector('.topnav');
    const topnavH = topnav ? topnav.getBoundingClientRect().height : 56;
    document.documentElement.style.setProperty('--topnav-h', topnavH + 'px');
  }

  function isDesktop() {
    return matchMedia('(min-width: 993px)').matches;
  }

  function getScroller() {
    const content = document.querySelector('.content');
    return isDesktop() && content ? content : window;
  }

  function clearHashAndDisableRestore() {
    if ('scrollRestoration' in history) {
      try { history.scrollRestoration = 'manual'; } catch (e) {}
    }
    if (location.hash) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    }
  }

  function forceScrollTop() {
    const scroller = getScroller();
    try {
      if (scroller === window) window.scrollTo(0, 0);
      else scroller.scrollTop = 0;
    } catch (e) {}
    updateProgress();
  }

  function slugify(text) {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\u4e00-\u9fa5\-\s]/g, '')
      .replace(/[\s]+/g, '-')
      .replace(/\-+/g, '-');
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseMarkdown(md) {
    // 处理围栏代码块 ```
    const codeFenceMap = [];
    md = md.replace(/```([\s\S]*?)```/g, function (_, code) {
      const placeholder = `::CODE_BLOCK_${codeFenceMap.length}::`;
      codeFenceMap.push(`<pre><code>${escapeHtml(code)}</code></pre>`);
      return placeholder;
    });

    // 标题
    md = md.replace(/^######\s+(.*)$/gm, (_, t) => `<h6>${t}</h6>`);
    md = md.replace(/^#####\s+(.*)$/gm, (_, t) => `<h5>${t}</h5>`);
    md = md.replace(/^####\s+(.*)$/gm, (_, t) => `<h4>${t}</h4>`);
    md = md.replace(/^###\s+(.*)$/gm, (_, t) => `<h3>${t}</h3>`);
    md = md.replace(/^##\s+(.*)$/gm, (_, t) => `<h2>${t}</h2>`);
    md = md.replace(/^#\s+(.*)$/gm, (_, t) => `<h1>${t}</h1>`);

    // 有序列表
    md = md.replace(/^(\d+)\.\s+(.+)$/gm, '<ol>$1</ol>');
    // 简易地块处理成列表（多行聚合）
    md = md.replace(/(?:^|\n)(?:\d+\.\s+.*(?:\n\d+\.\s+.*)*)/g, function (block) {
      const items = block.trim().split(/\n/).map(line => line.replace(/^\d+\.\s+/, '')).map(li => `<li>${li}</li>`).join('');
      return `\n<ol>${items}</ol>`;
    });

    // 无序列表
    md = md.replace(/^(?:\-|\*)\s+(.+)$/gm, '<ul>$1</ul>');
    md = md.replace(/(?:^|\n)(?:[\-\*]\s+.*(?:\n[\-\*]\s+.*)*)/g, function (block) {
      const items = block.trim().split(/\n/).map(line => line.replace(/^[\-\*]\s+/, '')).map(li => `<li>${li}</li>`).join('');
      return `\n<ul>${items}</ul>`;
    });

    // 粗体/斜体/行内代码/链接/图片
    md = md.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    md = md.replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<em>$1</em>');
    md = md.replace(/`([^`]+)`/g, '<code>$1</code>');
    // 图片 ![alt](url)
    md = md.replace(/!\[(.*?)\]\((.+?)\)/g, '<img src="$2" alt="$1" />');
    md = md.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank" rel="noopener">$1<\/a>');

    // 段落
    md = md
      .split(/\n\n+/)
      .map(chunk => /<(h\d|ul|ol|pre)/.test(chunk) ? chunk : `<p>${chunk.trim()}</p>`)
      .join('\n');

    // 还原代码块
    codeFenceMap.forEach((html, i) => {
      md = md.replace(`::CODE_BLOCK_${i}::`, html);
    });

    return md;
  }

  function buildTocAndAnchorize(container) {
    const headers = Array.from(container.querySelectorAll('h1, h2, h3, h4, h5, h6'));
    const tocRoot = document.createElement('ul');

    let currentLevel = 1;
    let currentList = tocRoot;
    const listStack = [tocRoot];

    headers.forEach((h) => {
      const level = Number(h.tagName.substring(1));
      const text = h.textContent || '';
      const id = slugify(text);
      if (!h.id) h.id = id;

      if (level > currentLevel) {
        for (let i = currentLevel; i < level; i++) {
          const newList = document.createElement('ul');
          const lastLi = currentList.lastElementChild || currentList.appendChild(document.createElement('li'));
          lastLi.appendChild(newList);
          listStack.push(newList);
          currentList = newList;
        }
      } else if (level < currentLevel) {
        for (let i = currentLevel; i > level; i--) {
          listStack.pop();
        }
        currentList = listStack[listStack.length - 1];
      }
      currentLevel = level;

      const li = document.createElement('li');
      const a = document.createElement('a');
      a.textContent = text;
      a.href = `#${id}`;
      li.appendChild(a);
      currentList.appendChild(li);
    });

    tocEl.innerHTML = '';
    tocEl.appendChild(tocRoot);
  }

  function enableScrollSpy() {
    const links = Array.from(tocEl.querySelectorAll('a'));
    const headings = links
      .map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))))
      .filter(Boolean);

    const rootEl = isDesktop() ? document.querySelector('.content') : null;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        const id = entry.target.id;
        const link = tocEl.querySelector(`a[href="#${CSS.escape(id)}"]`);
        if (!link) return;
        if (entry.isIntersecting) {
          links.forEach(l => l.classList.remove('active'));
          link.classList.add('active');
          history.replaceState(null, '', `#${id}`);
        }
      });
    }, { root: rootEl || null, rootMargin: '0px 0px -70% 0px', threshold: 0.01 });

    headings.forEach(h => observer.observe(h));

    tocEl.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a) return;
      e.preventDefault();
      const target = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (target) {
        if (isDesktop()) {
          const scroller = document.querySelector('.content');
          const top = target.offsetTop;
          scroller && scroller.scrollTo({ top, behavior: 'smooth' });
        } else {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
      // 移动端点击目录后关闭抽屉
      if (document.body.classList.contains('toc-open')) closeMobileToc();
    });
  }

  function getScrollMetrics() {
    const scroller = getScroller();
    if (scroller === window) {
      const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
      const scrollHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
      const clientHeight = document.documentElement.clientHeight;
      return { scrollTop, total: scrollHeight - clientHeight };
    } else {
      return { scrollTop: scroller.scrollTop, total: scroller.scrollHeight - scroller.clientHeight };
    }
  }

  function updateProgress() {
    const { scrollTop, total } = getScrollMetrics();
    const percent = total > 0 ? Math.min(100, Math.max(0, (scrollTop / total) * 100)) : 0;
    if (progressEl) progressEl.style.width = percent + '%';
    if (backTopBtn) backTopBtn.classList.toggle('show', scrollTop > 400);
  }

  let boundScroller = null;
  function bindScrollSource() {
    const next = getScroller();
    if (boundScroller === next) return;
    if (boundScroller) {
      boundScroller.removeEventListener('scroll', updateProgress);
    }
    boundScroller = next;
    boundScroller.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
  }

  function bindBackToTop() {
    if (!backTopBtn) return;
    backTopBtn.addEventListener('click', () => {
      // 清除 hash，避免浏览器回滚到锚点
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      const contentEl = document.querySelector('.content');
      // 同时重置窗口与内容容器，确保真正到顶
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (contentEl) contentEl.scrollTo({ top: 0, behavior: 'smooth' });
      // 最后强制一次同步置零，兜底
      setTimeout(() => {
        window.scrollTo(0, 0);
        if (contentEl) contentEl.scrollTop = 0;
        updateProgress();
      }, 350);
    });
  }

  async function loadMarkdown() {
    try {
      // 支持预览模式：从 URL 参数读取内容
      const usp = new URLSearchParams(location.search);
      let md = '';
      if (usp.get('preview') === '1' && usp.get('content')) {
        md = decodeURIComponent(usp.get('content'));
      } else {
        const res = await fetch(MD_PATH, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`加载失败: ${res.status}`);
        md = await res.text();
      }
      const html = parseMarkdown(md.trim());
      docEl.innerHTML = html;
      buildTocAndAnchorize(docEl);
      enableScrollSpy();
      bindBackToTop();
      bindScrollSource();
      window.addEventListener('resize', bindScrollSource);
      updateOffsetsVar();
      window.addEventListener('resize', updateOffsetsVar);

      // 固定到顶部，并设置进度为 0
      setTimeout(forceScrollTop, 0);
    } catch (err) {
      docEl.innerHTML = `<p style="color:#dc2626;">加载 Markdown 出错：${escapeHtml(String(err))}</p>`;
    }
  }

  function openMobileToc() {
    document.body.classList.add('toc-open');
    if (tocToggleBtn) tocToggleBtn.setAttribute('aria-expanded', 'true');
    if (mobileOverlay) mobileOverlay.setAttribute('aria-hidden', 'false');
  }
  function closeMobileToc() {
    document.body.classList.remove('toc-open');
    if (tocToggleBtn) tocToggleBtn.setAttribute('aria-expanded', 'false');
    if (mobileOverlay) mobileOverlay.setAttribute('aria-hidden', 'true');
  }
  function bindMobileToc() {
    // 兼容旧按钮（如果仍存在）
    if (tocToggleBtn) tocToggleBtn.addEventListener('click', () => {
      if (matchMedia('(max-width: 768px)').matches) {
        if (document.body.classList.contains('toc-open')) closeMobileToc();
        else openMobileToc();
      } else {
        document.body.classList.toggle('toc-collapsed');
      }
    });
    // 顶部导航按钮
    if (tocGlobalToggle) tocGlobalToggle.addEventListener('click', () => {
      if (matchMedia('(max-width: 768px)').matches) {
        if (document.body.classList.contains('toc-open')) closeMobileToc();
        else openMobileToc();
      } else {
        document.body.classList.toggle('toc-collapsed');
        tocGlobalToggle.setAttribute('aria-expanded', String(!document.body.classList.contains('toc-collapsed')));
      }
    });
    if (mobileOverlay) mobileOverlay.addEventListener('click', closeMobileToc);
  }

  function bindCopyLink() {
    if (!copyLinkBtn) return;
    copyLinkBtn.addEventListener('click', async () => {
      try {
        const url = location.href;
        await navigator.clipboard.writeText(url);
        toast('已复制页面链接');
      } catch (e) {
        // 兼容回退
        const textarea = document.createElement('textarea');
        textarea.value = location.href;
        document.body.appendChild(textarea);
        textarea.select();
        try { document.execCommand('copy'); toast('已复制页面链接'); } catch (err) { toast('复制失败，请手动复制'); }
        finally { document.body.removeChild(textarea); }
      }
    });
  }

  function toast(message) {
    const el = document.createElement('div');
    el.textContent = message;
    el.style.position = 'fixed';
    el.style.right = '16px';
    el.style.top = 'calc(var(--topnav-h) + 12px)';
    el.style.background = 'rgba(0,0,0,0.75)';
    el.style.color = '#fff';
    el.style.padding = '8px 12px';
    el.style.borderRadius = '8px';
    el.style.zIndex = '1100';
    el.style.fontSize = '13px';
    document.body.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity .25s ease';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 300);
    }, 1200);
  }

  clearHashAndDisableRestore();
  loadMarkdown();
  bindMobileToc();
  updateOffsetsVar();
  bindCopyLink();
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) setTimeout(forceScrollTop, 0);
  });
})();


