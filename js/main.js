// Research Ecosystems – UI behaviour (no dependencies)
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDesktop = () => matchMedia('(min-width: 1025px)').matches;

  // ---------- Header shadow + back-to-top
  const header = $('.site-header');
  const toTop = $('[data-to-top]');
  const onScroll = () => {
    const y = scrollY;
    header?.classList.toggle('scrolled', y > 8);
    if (toTop) toTop.hidden = y < 600;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  toTop?.addEventListener('click', () => scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));

  // ---------- Mega menu: hover on desktop (CSS), click/tap + keyboard everywhere
  const megaItems = $$('.has-mega');
  const closeAll = (except) => megaItems.forEach((li) => {
    if (li === except) return;
    li.classList.remove('open');
    li.querySelector('.nav-link').setAttribute('aria-expanded', 'false');
  });
  megaItems.forEach((li) => {
    const link = li.querySelector('.nav-link');
    link.addEventListener('click', (e) => {
      // Desktop with a mouse: hover already shows the menu, so the click navigates to the section page.
      if (isDesktop() && matchMedia('(hover: hover)').matches) return;
      e.preventDefault();
      const open = !li.classList.contains('open');
      closeAll(li);
      li.classList.toggle('open', open);
      link.setAttribute('aria-expanded', String(open));
    });
    li.addEventListener('mouseenter', () => link.setAttribute('aria-expanded', 'true'));
    li.addEventListener('mouseleave', () => link.setAttribute('aria-expanded', 'false'));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeAll();
    document.activeElement?.blur();
    closeSearch();
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.has-mega')) closeAll(); });

  // ---------- Mobile menu
  const burger = $('[data-menu-toggle]');
  burger?.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    burger.setAttribute('aria-expanded', String(open));
  });

  // ---------- Site search (client-side index generated at build time)
  const overlay = $('[data-search]');
  const input = $('[data-search-input]');
  const results = $('[data-search-results]');
  let index = null;
  const norm = (s) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
  const openSearch = async () => {
    overlay.hidden = false;
    input.value = '';
    results.innerHTML = '';
    input.focus();
    if (!index) {
      index = await fetch(`/researchecosystems/search-${input.dataset.lang}.json`).then((r) => r.json()).catch(() => []);
      input.dispatchEvent(new Event('input')); // apply anything typed while the index was loading
    }
  };
  function closeSearch() { if (overlay && !overlay.hidden) overlay.hidden = true; }
  $('[data-search-open]')?.addEventListener('click', openSearch);
  $('[data-search-close]')?.addEventListener('click', closeSearch);
  overlay?.addEventListener('click', (e) => { if (e.target === overlay) closeSearch(); });
  input?.addEventListener('input', () => {
    const q = norm(input.value.trim());
    if (!q || !index) { results.innerHTML = ''; return; }
    const hits = index.filter((p) => norm(`${p.t} ${p.d} ${p.s}`).includes(q)).slice(0, 12);
    results.innerHTML = hits.length
      ? hits.map((p) => `<li><a href="${p.u}"><strong>${p.t}</strong><small>${p.s ? p.s + ' · ' : ''}${p.d}</small></a></li>`).join('')
      : `<li class="empty">${input.dataset.empty}</li>`;
  });

  // ---------- Hero slider
  const slides = $$('[data-slide]');
  const dots = $$('[data-dot]');
  let cur = 0, timer;
  const show = (i) => {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => { s.classList.toggle('is-active', k === cur); s.setAttribute('aria-hidden', String(k !== cur)); });
    dots.forEach((d, k) => d.setAttribute('aria-selected', String(k === cur)));
  };
  // Auto-rotation can be paused (button), and pauses while hovered/focused or under reduced motion.
  const toggle = $('[data-slider-toggle]');
  let paused = reduced, hold = false;
  const auto = () => {
    clearInterval(timer);
    if (!paused && !hold && slides.length > 1) timer = setInterval(() => show(cur + 1), 7000);
  };
  const setPaused = (v) => {
    paused = v;
    toggle?.setAttribute('aria-pressed', String(v));
    toggle?.setAttribute('aria-label', v ? toggle.dataset.labelPlay : toggle.dataset.labelPause);
    auto();
  };
  toggle?.addEventListener('click', () => setPaused(!paused));
  const hero = $('.hero');
  hero?.addEventListener('mouseenter', () => { hold = true; auto(); });
  hero?.addEventListener('mouseleave', () => { hold = false; auto(); });
  hero?.addEventListener('focusin', () => { hold = true; auto(); });
  hero?.addEventListener('focusout', () => { hold = false; auto(); });
  dots.forEach((d) => d.addEventListener('click', () => { show(+d.dataset.dot); auto(); }));
  setPaused(paused);

  // ---------- In-view effects: animated counters + diagram
  const countUp = (el) => {
    const end = +el.dataset.count, suffix = el.dataset.suffix || '', dur = 1600, t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(end * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    reduced ? (el.textContent = end + suffix) : requestAnimationFrame(step);
  };
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    if (e.target.dataset.count) countUp(e.target); else e.target.classList.add('in');
    io.unobserve(e.target);
  }), { threshold: 0.4 });
  $$('[data-count], .how-diagram').forEach((el) => io.observe(el));
  // Cards that rise in one after another (services, products): `.reveal` → `.in` when scrolled into view.
  const rio = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    rio.unobserve(e.target);
  }), { threshold: 0.15 });
  $$('.reveal').forEach((el) => (reduced ? el.classList.add('in') : rio.observe(el)));

  // ---------- Forms: static site, so submitting opens the visitor's email app with a filled-in message to us.
  // The fields are kept, so nothing is lost if no email app opens. (Wix Forms sends directly on the Wix site.)
  $$('[data-mail-form]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const label = (el) => el.closest('label').querySelector('span').firstChild.textContent.trim();
    const lines = [], picked = $$('[name="interest"]:checked', f).map(label);
    if (picked.length) lines.push(`${f.querySelector('legend').textContent}: ${picked.join(', ')}`);
    $$('input:not([type="checkbox"]), textarea', f).forEach((el) => {
      const v = el.value.trim();
      if (v) lines.push(el.matches('textarea') ? `\n${label(el)}:\n${v}` : `${label(el)}: ${v}`);
    });
    const topic = f.elements.subject?.value.trim();
    const subject = f.dataset.subject + (topic ? `: ${topic}` : '');
    f.querySelector('.form-ok').hidden = false;
    location.href = `mailto:${f.dataset.mailForm}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n').replace(/\n/g, '\r\n'))}`;
  }));

  // ---------- Message character counter (contact form)
  $$('[data-count-chars]').forEach((ta) => {
    const out = ta.parentElement.querySelector('[data-chars]');
    const upd = () => { out.textContent = ta.value.length; };
    ta.addEventListener('input', upd);
    ta.form?.addEventListener('reset', () => setTimeout(upd));
  });

  // ---------- One-page sections: close menus after an anchor jump, highlight the current section
  $$('.main-nav a[href*="#"]').forEach((a) => a.addEventListener('click', () => {
    closeAll();
    document.body.classList.remove('menu-open');
    burger?.setAttribute('aria-expanded', 'false');
    a.blur();
  }));
  const opLinks = $$('.op-nav a');
  if (opLinks.length) {
    const byId = new Map(opLinks.map((a) => [a.hash.slice(1), a]));
    const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      opLinks.forEach((a) => a.classList.remove('is-current'));
      const a = byId.get(e.target.id);
      if (!a) return;
      a.classList.add('is-current');
      // Scroll only the strip sideways: scrollIntoView() would also move the page and break the user's scroll.
      const ul = a.closest('ul'), ar = a.getBoundingClientRect(), ur = ul.getBoundingClientRect();
      if (ar.left < ur.left || ar.right > ur.right) {
        ul.scrollTo({ left: ul.scrollLeft + ar.left - ur.left - (ur.width - ar.width) / 2, behavior: reduced ? 'auto' : 'smooth' });
      }
    }), { rootMargin: '-45% 0px -50% 0px' });
    byId.forEach((_, id) => { const el = document.getElementById(id); if (el) spy.observe(el); });
  }

  // ---------- Blog: search box + pages of PER cards; ?page=N in the URL (back button and shared links work)
  const blogFilter = $('[data-blog-filter]');
  if (blogFilter) {
    const PER = 12;
    const cards = $$('[data-blog-card]').map((c) => [c, norm(c.dataset.text)]);
    const count = $('[data-blog-count]'), none = $('[data-blog-none]'), pager = $('[data-blog-pager]');
    const tpl = count.dataset.template, extra = count.textContent.split(' · ')[1];
    const arrowSvg = $('[data-pager-arrow]')?.innerHTML || '';
    const pageFromUrl = () => Math.max(1, parseInt(new URLSearchParams(location.search).get('page'), 10) || 1);
    let page = pageFromUrl();
    const urlFor = (n) => { const u = new URL(location.href); n > 1 ? u.searchParams.set('page', n) : u.searchParams.delete('page'); return u.pathname + u.search; };
    // 1 … 4 5 6 … 12: first, last, and the pages next to the current one
    const numbers = (cur, last) => {
      const keep = [...new Set([1, cur - 1, cur, cur + 1, last])].filter((n) => n >= 1 && n <= last).sort((x, y) => x - y);
      return keep.flatMap((n, i) => (i && n - keep[i - 1] > 1 ? ['…', n] : [n]));
    };
    const render = () => {
      const q = norm(blogFilter.value.trim());
      const hits = cards.filter(([, text]) => !q || text.includes(q));
      const last = Math.max(1, Math.ceil(hits.length / PER));
      page = Math.min(page, last);
      const shown = new Set(hits.slice((page - 1) * PER, page * PER).map(([c]) => c));
      cards.forEach(([c]) => { c.hidden = !shown.has(c); });
      count.textContent = (hits.length === 1 ? count.dataset.templateOne : tpl.replace('%n', hits.length)) + (extra && !q ? ` · ${extra}` : '');
      none.hidden = hits.length > 0;
      const d = pager.dataset;
      const link = (n, label, cls, aria) => `<a class="${cls}" href="${urlFor(n)}" data-page="${n}"${aria ? ` aria-label="${aria}"` : ''}>${label}</a>`;
      // Previous / Next: arrow icon + word (word hidden on phones); kept in place but inert at either end
      const step = (n, dir, on) => {
        const inner = dir === 'prev' ? `${arrowSvg}<span class="pg-word">${d.prev}</span>` : `<span class="pg-word">${d.next}</span>${arrowSvg}`;
        return on ? `<a class="pg-step pg-${dir}" href="${urlFor(n)}" data-page="${n}" aria-label="${d[dir]}">${inner}</a>`
          : `<span class="pg-step pg-${dir}" aria-disabled="true">${inner}</span>`;
      };
      pager.hidden = last < 2;
      pager.innerHTML = last < 2 ? '' : [
        step(page - 1, 'prev', page > 1),
        ...numbers(page, last).map((n) => n === '…' ? '<span class="pg-gap" aria-hidden="true">…</span>'
          : n === page ? `<span class="pg-num" aria-current="page" aria-label="${d.page} ${n}">${n}</span>`
          : link(n, n, `pg-num${Math.abs(n - page) === 1 && n !== 1 && n !== last ? ' pg-near' : ''}`, `${d.page} ${n}`)),
        step(page + 1, 'next', page < last),
      ].join('');
    };
    const go = (n) => {
      page = n;
      render();
      history.pushState({ page }, '', urlFor(page));
      // back to the top of the list, below the sticky header
      const top = $('.blog-tools').getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop || 0);
      scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
    };
    pager.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-page]');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      go(+a.dataset.page);
    });
    addEventListener('popstate', () => { page = pageFromUrl(); render(); });
    const fixUrl = () => { if (page !== pageFromUrl()) history.replaceState(null, '', urlFor(page)); }; // e.g. ?page=99 -> last page
    blogFilter.addEventListener('input', () => {
      page = 1;
      if (location.search) history.replaceState(null, '', urlFor(1));
      render();
    });
    render();
    fixUrl();
  }

  // ---------- GCRIS edition cards → tab panels (#gcris-premium etc. from menus/search open the right tab)
  const plans = $$('[data-tabs] [data-tab]');
  if (plans.length) {
    const panels = $$('[data-panel]');
    const activate = (id, scroll) => {
      const panel = panels.find((p) => p.id === id);
      if (!panel) return false;
      panels.forEach((p) => p.toggleAttribute('data-inactive', p !== panel));
      plans.forEach((c) => {
        c.setAttribute('aria-current', String(c.dataset.tab === id));
        c.closest('.plan')?.toggleAttribute('data-current', c.dataset.tab === id);
      });
      if (scroll) panel.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      return true;
    };
    plans.forEach((c) => c.addEventListener('click', (e) => {
      e.preventDefault();
      activate(c.dataset.tab, true);
      history.replaceState(null, '', `#${c.dataset.tab}`);
    }));
    const fromHash = () => activate(decodeURIComponent(location.hash.slice(1)), true);
    addEventListener('hashchange', fromHash);
    if (location.hash) fromHash();
  }

  // ---------- "Who is it for?" tabs (ARIA tabs: click, ←/→, Home/End)
  $$('[data-tablist]').forEach((box) => {
    const tabs = $$('[role="tab"]', box);
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (n === undefined) return;
        e.preventDefault();
        select(tabs[(n + tabs.length) % tabs.length], true);
      });
    });
  });

  // ---------- Screenshot gallery: open the full-size image in a dialog (plain link without JS)
  const zoomLinks = $$('[data-zoom]');
  if (zoomLinks.length && window.HTMLDialogElement) {
    const dlg = document.createElement('dialog');
    dlg.className = 'zoom';
    dlg.innerHTML = '<img alt=""><p></p><button class="icon-btn" type="button" aria-label="Close">✕</button>';
    document.body.append(dlg);
    dlg.addEventListener('click', () => dlg.close());
    zoomLinks.forEach((a) => a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const text = $('figcaption', a).textContent;
      Object.assign($('img', dlg), { src: a.href, alt: text });
      $('p', dlg).textContent = text;
      dlg.setAttribute('aria-label', text);
      dlg.showModal();
    }));
  }

  // ---------- Site assistant (rule-based demo; content comes from src/data/site.mjs)
  const bot = $('[data-chatbot]');
  if (bot) {
    const data = JSON.parse($('[data-chat-data]', bot).textContent);
    const panel = $('#chat-panel', bot), fab = $('[data-chat-toggle]', bot), log = $('[data-chat-log]', bot);
    const form = $('[data-chat-form]', bot), field = form.elements.q;
    const low = (s) => s.toLocaleLowerCase(data.lang === 'tr' ? 'tr' : 'en');
    const say = (text, who, link) => {
      const m = document.createElement('div');
      m.className = `msg${who === 'user' ? ' user' : ''}`;
      m.textContent = text;
      if (link) {
        const a = document.createElement('a');
        a.href = link.url; a.textContent = `${link.label} →`;
        m.append(document.createElement('br'), a);
      }
      log.append(m);
      log.scrollTop = log.scrollHeight;
    };
    // Short keys (≤3 letters, e.g. "ai") must start a word so they don't match inside other words.
    const hit = (q, k) => (k.length <= 3 ? new RegExp(`(^|[^\\p{L}])${k}`, 'u').test(q) : q.includes(k));
    const answer = (q) => {
      say(q, 'user');
      const lq = low(q);
      const r = data.rules.find((x) => x.keys.some((k) => hit(lq, low(k))));
      setTimeout(() => (r ? say(r.text, 'bot', { url: r.url, label: r.label })
        : say(data.fallback.text, 'bot', { url: data.fallback.url, label: data.more })), reduced ? 0 : 350);
    };
    const setOpen = (open) => {
      panel.hidden = !open;
      fab.setAttribute('aria-expanded', String(open));
      if (open) {
        if (!log.children.length) say(data.greeting, 'bot');
        field.focus();
      }
    };
    fab.addEventListener('click', () => setOpen(panel.hidden));
    $('[data-chat-close]', bot).addEventListener('click', () => { setOpen(false); fab.focus(); });
    bot.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { setOpen(false); fab.focus(); } });
    $$('[data-chat-prompt]', bot).forEach((b) => b.addEventListener('click', () => answer(b.textContent)));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = field.value.trim();
      if (q) answer(q);
      field.value = '';
    });
  }

  // ---------- Decorative network / collaboration-map background
  $$('canvas[data-network]').forEach((cv) => {
    const ctx = cv.getContext('2d');
    const mode = cv.dataset.network;
    let w, h, nodes = [], raf, visible = false;
    const density = mode === 'dense' ? 9000 : mode === 'map' ? 7000 : 14000;
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round((w * h) / density);
      nodes = Array.from({ length: n }, () => ({
        // keep nodes mostly on the right so text on the left stays readable
        x: w * (0.35 + Math.random() * 0.65), y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25, r: Math.random() * 1.8 + 0.6,
      }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const a of nodes) {
        a.x += a.vx; a.y += a.vy;
        if (a.x < w * 0.3 || a.x > w) a.vx *= -1;
        if (a.y < 0 || a.y > h) a.vy *= -1;
      }
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 130) {
            ctx.strokeStyle = `rgba(110, 200, 230, ${0.22 * (1 - d / 130)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            if (mode === 'map') { // curved "citation arcs"
              ctx.moveTo(a.x, a.y);
              ctx.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - d * 0.25, b.x, b.y);
            } else { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
            ctx.stroke();
          }
        }
      }
      for (const a of nodes) {
        ctx.fillStyle = 'rgba(150, 225, 240, .85)';
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      }
      if (!reduced && visible) raf = requestAnimationFrame(draw);
    };
    resize(); draw();
    // Mobile browsers fire resize while scrolling (address bar); rebuild only when the canvas really changed size.
    addEventListener('resize', () => {
      if (cv.clientWidth === w && cv.clientHeight === h) return;
      cancelAnimationFrame(raf); resize(); draw();
    });
    // animate only while on screen
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) draw();
    }).observe(cv);
  });
})();
