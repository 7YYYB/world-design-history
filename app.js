(() => {
  'use strict';
  const config = window.PORTFOLIO;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHTML = (value) => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const pad = (number) => String(number).padStart(2, '0');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = window.matchMedia('(max-width: 760px)');
  const main = $('#main');
  const dialog = $('.preview-dialog');
  const cursor = $('.view-cursor');
  let currentPage = '';
  let film = null;
  let framePending = false;
  let resizeTimer;
  let toastTimer;
  let activePreview = null;
  let observer;
  let effectObserver;
  let archiveFilter = 'all';
  let archiveQuery = '';

  $('#brand-name').textContent = config.name.toUpperCase();
  $('#brand-role').textContent = config.role;
  $('.identity').setAttribute('aria-label', `${config.name} home`);

  function experience() {
    return `<div class="experience">${config.experience.map((item, i) => `<div class="experience-row"><span class="year">${i === 0 ? '<i class="current-dot"></i>' : ''}${escapeHTML(item.year)}</span><strong>${escapeHTML(item.company)}</strong><span class="position">${escapeHTML(item.role)}</span></div>`).join('')}</div>`;
  }

  function effectMarkup(project, inline = false) {
    const e = escapeHTML;
    let inner = `<img src="${e(project.image)}" alt="" loading="lazy" draggable="false">`;
    const words = { sunburst: '“NOCTURNE”', porcelain: 'A taste<br>of home.', eclipse: 'ECLIPSE', koi: 'Be still.', graffiti: 'Stay<br>curious.', vortex: 'Into the<br>unknown.', morph: 'New perspectives.', particles: 'A little<br>possibility.', tiger: 'UNTAMED', overprint: 'MAKE<br>A MARK' };
    if (project.effect === 'postcard') inner += '<div class="postcard"><small>A NOTE FROM SOMEWHERE</small>Wish you<br>were here.<span>With love, the internet. ↗</span></div>';
    else if (project.effect === 'lanyard') inner += `<div class="lanyard-card"><img src="${e(project.image)}" alt=""><b>STUDIO.</b><p>CREATIVE DEPARTMENT / 001</p></div>`;
    else if (project.effect === 'glass') inner += '<div class="glass-pane"><p>LESS, BUT BETTER.</p><h3>Clarity.</h3><span>A NEW WAY TO SEE THROUGH THINGS ↗</span></div>';
    else if (project.effect === 'carousel') {
      inner = [12, 15, 16].map(n => `<img class="carousel-image" src="assets/frame-${pad(n)}.jpg" alt="Gallery photograph ${n}" loading="lazy" draggable="false">`).join('');
    } else inner += `<div class="effect-word">${words[project.effect] || e(project.title)}</div>`;
    if (project.effect === 'particles') inner += Array.from({ length: inline ? 30 : 70 }, (_, i) => `<i style="--x:${(i * 37.1) % 100}%;--y:${(i * 61.7) % 100}%;--d:${3 + i % 5}s;--delay:-${i % 7}s"></i>`).join('');
    if (!['postcard', 'lanyard', 'glass'].includes(project.effect)) inner += '<span class="effect-caption">AN EXPLORATION IN FORM & FEELING</span>';
    return `<div class="effect-stage effect-${e(project.effect)}${inline ? ' inline-effect' : ''}" style="--accent:${e(project.color)}" aria-hidden="${inline ? 'true' : 'false'}">${inner}</div>`;
  }

  function getFeaturedProjects() {
    return config.projects.filter(p => Boolean(p.appUrl));
  }

  function cardMarkup(project, displayIndex = null, isFeaturedHome = false) {
    const index = displayIndex || (config.projects.indexOf(project) + 1);
    const isCase = project.category === 'case';
    const hasApp = Boolean(project.appUrl);
    const isLink = isCase || hasApp;
    const e = escapeHTML;
    const targetHref = hasApp ? e(project.appUrl) : `#/project/${e(project.id)}`;
    const cursorLabel = isLink ? (hasApp ? e(project.cursorLabel || 'OPEN ↗') : 'VIEW ↗') : 'PLAY ↗';
    const actionText = isLink ? e(project.actionLabel || (hasApp ? 'OPEN' : 'CASE STUDY')) : '';
    const open = isLink ? `<a href="${targetHref}"` : `<button type="button" data-preview="${e(project.id)}"`;
    const close = isLink ? '</a>' : '</button>';
    const metaRight = isFeaturedHome
      ? 'LIVE'
      : (isCase ? '' : project.category === 'pro' ? 'V 1.0.0' : `↗ ${e(project.saves)}`);
    return `<article class="project-card${isFeaturedHome ? ' is-featured-work' : ''}" data-project="${e(project.id)}" data-number="${index}" style="--accent:${e(project.color)}">
      ${open} class="project-image" data-cursor="${cursorLabel}" aria-label="${isLink ? (hasApp ? 'Open interactive project' : 'View case study') : 'Play preview'}: ${e(project.title)}">
        <img src="${e(project.image)}" alt="${e(project.title)} — preview frame" loading="lazy" width="1200" height="800" draggable="false">
        ${!isFeaturedHome && !isCase ? `<span class="image-label">${project.category.toUpperCase()}</span>` : ''}
        <span class="image-action"><span class="action-text${isLink ? ' case-action' : ''}">${actionText}</span><span class="circle">↗</span></span>
      ${close}
      <div class="project-meta"><span><span class="frame-number">${pad(index)}</span> ▸ ${e(project.meta)}</span><span>${metaRight}</span></div>
      <h3>${isLink ? `<a href="${targetHref}">${e(project.title)}</a>` : `<button data-preview="${e(project.id)}">${e(project.title)}</button>`}</h3>
      ${project.subtitle ? `<p class="project-subtitle">${e(project.subtitle)}</p>` : hasApp ? `<a class="live-link" href="${targetHref}">Open live demo ↗</a>` : `<button class="live-link" data-preview="${e(project.id)}">Open live demo ↗</button>`}
    </article>`;
  }

  function filmIntro(letter, title, description, count, extra = '') {
    return `<div class="film-intro"><p class="eyebrow">${letter} / ${count}</p><h2>${title}</h2><p>${description}</p>${extra}<span class="section-index" aria-hidden="true">${letter}.</span></div>`;
  }

  function contactMarkup() {
    const nextFrame = pad(getFeaturedProjects().length + 1);
    return `<section class="contact" id="contact">
      <div class="contact-avatar-stage reveal" id="contactAvatarStage">
        <div class="contact-avatar-glow" aria-hidden="true"></div>
        <img class="contact-avatar-png" src="assets/qilulu-avatar.png?v=20261204k" alt="QILULU avatar" loading="lazy" draggable="false" />
        <span class="contact-avatar-tag" aria-hidden="true">FRAME ${nextFrame} / PNG</span>
      </div>
      <div class="contact-body reveal">
        <h2>Frame ${nextFrame} is <em>still unexposed.</em></h2>
        <p>Tell me what it should feel like. I’ll build it.</p>
        <div class="contact-email">
          <a href="mailto:${escapeHTML(config.email)}?subject=Frame%20${nextFrame}">${escapeHTML(config.email)}</a>
          <button class="copy-email" type="button" aria-label="Copy email address"><span>▢</span> Copy</button>
        </div>
      </div>
      <div class="contact-feedback reveal" id="mcFeedbackHost"></div>
    </section>`;
  }

  function footerMarkup() {
    return `<footer class="footer" id="siteFooter">
      <div class="footer-pin" id="footerCodeStage">
        <canvas class="footer-code-canvas" id="footerCodeCanvas" aria-hidden="true"></canvas>
        <div class="footer-top">
          <span>Independent mind.<br>Endless possibilities.</span>
          <button data-top type="button" aria-label="Back to top">↑</button>
        </div>
        <div class="footer-word" id="footerWord" aria-hidden="true">${escapeHTML(config.name.toUpperCase())}</div>
        <div class="footer-bottom">
          <span>Design with intent. Engineer with care.</span>
          <span>© ${new Date().getFullYear()} ${escapeHTML(config.name)}</span>
        </div>
      </div>
    </footer>`;
  }

  function renderHome() {
    const featured = getFeaturedProjects();
    const totalLabel = pad(featured.length);
    const firstTitle = escapeHTML((featured[0]?.title || 'Selected Works').toUpperCase());
    const marquee = '<span>Interactive Map</span><b>/</b><span>3D Cozy Puzzle</span><b>/</b><span>WebGL2 Glyph Art</span><b>/</b><span>Sakura Valley</span><b>/</b><span>Film Time Blocks</span><b>/</b><span>Gengar Lamp</span><b>/</b><span>Woodcraft</span><b>/</b><span>数字化展示</span><b>/</b><span>洛神赋图</span><b>/</b><span>洛神赋 · 暗室演播室</span><b>/</b><span>洛神赋 · 游观幻境</span><b>/</b>';
    main.innerHTML = `<section class="zen-hero" id="zenHero" aria-label="QILULU">
        <canvas class="zen-glyph-canvas" id="zenGlyphCanvas"></canvas>
        <a href="#/" class="zen-code-brand" aria-label="QILULU">
          <span class="zen-code-prefix">&gt;_</span><span class="zen-code-name">QILULU</span><span class="zen-code-caret" aria-hidden="true"></span>
        </a>
        <button type="button" class="zen-scroll-cue" id="zenScrollCue" aria-label="Scroll to works">
          <span class="zen-scroll-label">${totalLabel} WORKS</span>
          <span class="zen-scroll-line"></span>
        </button>
      </section>
      <div class="marquee" aria-label="Interactive Map, 3D Cozy Puzzle, WebGL2 Glyph Art, Sakura Valley, Film Time Blocks, Gengar Lamp, Woodcraft, 数字化展示, 洛神赋图, 洛神赋 · 暗室演播室, 洛神赋 · 游观幻境"><div class="marquee-track" aria-hidden="true">${Array.from({ length: 4 }, () => `<div class="marquee-segment">${marquee}</div>`).join('')}</div></div>
      <section class="film-section" id="works" aria-label="Selected work — ${featured.length} interactive spaces" style="--film-accent:${escapeHTML(featured[0]?.color || '#38e8ff')}"><div class="film-pin"><div class="film-track">
        ${filmIntro('01', 'Selected<br>works.', 'Interactive worlds, maps, 3D puzzles, and real-time shaders crafted to explore directly in the browser.', `${totalLabel} LIVE WORKS`, '<a href="#/fun">EXPLORE ALL EXPERIMENTS →</a>')}
        ${featured.map((project, idx) => cardMarkup(project, idx + 1, true)).join('')}
      </div><div class="film-hud"><div class="film-hud-left"><span class="film-counter">FRAME 01 / ${totalLabel} / ${firstTitle}</span><div class="film-progress"><i></i></div></div><div class="film-controls"><span>SCROLL TO ADVANCE</span><button data-film-step="-1" aria-label="Previous frame">←</button><button data-film-step="1" aria-label="Next frame">→</button></div></div></div></section>
      ${contactMarkup()}${footerMarkup()}`;
  }

  function renderArchive() {
    const nonCase = config.projects.filter(p => p.category !== 'case');
    const proCount = nonCase.filter(p => p.category === 'pro').length;
    const freeCount = nonCase.filter(p => p.category === 'free').length;
    main.innerHTML = `<section class="page-heading"><p class="eyebrow">THE PLAYGROUND / AN ONGOING COLLECTION</p><h1>Experimen<em>tos.</em></h1><p>A place for the what-ifs. Little experiments in motion, interaction, and making things feel a little more alive.</p></section><div class="archive-tools"><div class="filter-tabs" role="group" aria-label="Filter experiments"><button data-filter="all">All <sup>${pad(nonCase.length)}</sup></button><button data-filter="pro">Pro <sup>${pad(proCount)}</sup></button><button data-filter="free">Free <sup>${pad(freeCount)}</sup></button></div><input class="search-field" type="search" placeholder="Search experiments..." aria-label="Search experiments"></div><p class="results-count" role="status" aria-live="polite"></p><section class="archive-grid" aria-label="Experiments"></section>${contactMarkup()}${footerMarkup()}`;
    updateArchive();
  }

  function updateArchive() {
    const projects = config.projects.filter(p => p.category !== 'case' && (archiveFilter === 'all' || p.category === archiveFilter) && `${p.title} ${p.meta}`.toLowerCase().includes(archiveQuery.toLowerCase()));
    $('.archive-grid').innerHTML = projects.length ? projects.map(p => cardMarkup(p)).join('') : '<p class="empty-state">No frames found. Try another word or a different filter.</p>';
    $('.results-count').textContent = `${pad(projects.length)} FRAMES IN VIEW`;
    $$('[data-filter]').forEach(button => {
      const active = button.dataset.filter === archiveFilter;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    bindCardEffects();
  }

  function renderAbout() {
    main.innerHTML = `<div class="about-page"><section class="about-ticket" aria-label="About ${escapeHTML(config.name)}"><div class="ticket-top"><div class="ticket-barcode" aria-hidden="true"></div><span>IDEAS / DESIGN / ENGINEERING / EXPLORATION</span></div><div class="ticket-wireframe" aria-hidden="true"></div><h1 class="ticket-title">${escapeHTML(config.name.toUpperCase())}</h1><div class="ticket-bottom"><span>✦ ALWAYS A WORK IN PROGRESS</span><span>${escapeHTML(config.role)} ✦</span></div></section><section class="about-intro"><div class="portrait-frame reveal"><img src="assets/frame-07.jpg" alt="Placeholder photograph for the about page" width="1200" height="800"><span class="eyebrow">A LITTLE OUTSIDE THE FRAME / 001</span></div><div class="about-copy reveal"><p class="eyebrow">THE PERSON BEHIND THE PIXELS</p><h2>Curiosity is the thread.<br>Making is the practice.</h2><p>I’m ${escapeHTML(config.name)}, an engineer with a designer’s eye. I enjoy the space where thoughtful interfaces and intelligent systems meet.</p><p>Some days that means bringing order to a complex product. Other days, it’s spending a little too long getting a tiny interaction to feel just right.</p><p>I believe the best things are useful, honest, and have a little bit of soul. That’s what I’m here to make.</p><div class="skill-tags">${['Product design', 'Creative development', 'Applied AI', 'TypeScript', 'Python', 'Motion & interaction'].map(t => `<span>${t}</span>`).join('')}</div></div></section><section class="about-experience"><h2>The journey<br>so far.</h2>${experience()}</section></div>${contactMarkup()}${footerMarkup()}`;
  }

  function renderProject(id) {
    const project = config.projects.find(p => p.id === id && p.category === 'case');
    if (project && project.appUrl) {
      window.location.href = project.appUrl;
      return;
    }
    if (!project) {
      main.innerHTML = '<section class="page-heading"><p class="eyebrow">404 / FRAME NOT FOUND</p><h1>Out of <em>frame.</em></h1><p>This page doesn’t exist. <a class="live-link" href="#/">Return to the work →</a></p></section>';
      return;
    }
    const cases = config.projects.filter(p => p.category === 'case');
    const next = cases[(cases.indexOf(project) + 1) % cases.length];
    const e = escapeHTML;
    main.innerHTML = `<article class="detail-page"><a class="back-link" href="#/">← BACK TO SELECTED WORK</a><header class="detail-heading"><p class="eyebrow">CASE STUDY ${pad(cases.indexOf(project) + 1)} / ${e(project.meta)}</p><h1>${e(project.title)}</h1></header><div class="detail-lead"><p>${e(project.description)}</p><div class="detail-meta"><div><span>DISCIPLINES</span>${project.tags.map(e).join('<br>')}</div><div><span>YEAR</span>2025<br><br><span>STATUS</span>Concept showcase</div></div></div><img class="detail-hero" src="${e(project.image)}" alt="${e(project.title)} — placeholder project image" width="1200" height="800"><section class="detail-section reveal"><h2>The challenge.</h2><p>${e(project.challenge)}</p></section><section class="detail-section reveal"><h2>The approach.</h2><p>${e(project.solution)}</p></section><p class="detail-notice">DEMO CASE STUDY / Placeholder text and photography. Replace with your own project story in config.js.</p><a class="next-project" href="#/project/${e(next.id)}"><div><p class="eyebrow">NEXT FRAME</p><h3>${e(next.title)}</h3></div><span class="next-arrow">↗</span></a></article>${contactMarkup()}${footerMarkup()}`;
  }

  function route() {
    const hash = location.hash.replace(/^#/, '') || '/';
    if (hash === 'main') { main.focus(); return; }
    const [pathname, query = ''] = hash.split('?');
    if (dialog.open) closePreview();
    closeMenu(false);
    observer?.disconnect();
    effectObserver?.disconnect();
    window.HomeInteractive?.unmount();
    film = null;
    cursor.classList.remove('visible');
    if (pathname === '/fun') {
      currentPage = 'fun';
      archiveFilter = new URLSearchParams(query).get('show') || 'all';
      if (!['all', 'pro', 'free'].includes(archiveFilter)) archiveFilter = 'all';
      archiveQuery = '';
      window.ZenyattaGlyphHero?.unmount();
      renderArchive();
    } else if (pathname === '/about') {
      currentPage = 'about';
      window.ZenyattaGlyphHero?.unmount();
      renderAbout();
    } else if (pathname.startsWith('/project/')) {
      currentPage = 'project';
      window.ZenyattaGlyphHero?.unmount();
      renderProject(pathname.slice(9));
    } else {
      currentPage = 'work';
      renderHome();
      window.ZenyattaGlyphHero?.mount($('#zenGlyphCanvas'));
    }
    document.title = currentPage === 'work' ? config.name : `${currentPage === 'fun' ? 'Experimentos' : currentPage === 'about' ? 'About' : 'Selected work'} — ${config.name}`;
    $$('[data-nav]').forEach(link => {
      const active = link.dataset.nav === (currentPage === 'project' ? 'work' : currentPage);
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.body.classList.toggle('on-zen-hero', currentPage === 'work');
    bindReveals();
    bindCardEffects();
    window.HomeInteractive?.mount();
    if (currentPage === 'work') setupFilm();
    main.focus({ preventScroll: true });
    scheduleUpdate();
    if (pathname === '/contact') requestAnimationFrame(() => $('#contact')?.scrollIntoView({ behavior: 'instant' }));
  }

  function bindReveals() {
    observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } });
    }, { threshold: .1 });
    $$('.reveal').forEach(el => observer.observe(el));
  }

  function bindCardEffects() {
    effectObserver?.disconnect();
    effectObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        entry.target.dataset.inView = String(entry.isIntersecting);
        if (!entry.isIntersecting) entry.target.classList.remove('playing');
      });
    }, { rootMargin: '120px' });
    $$('.project-card').forEach(card => {
      effectObserver.observe(card);
      const preview = $('[data-preview].project-image', card);
      if (!preview) return;
      card.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch' || reducedMotion.matches) return;
        const project = config.projects.find(p => p.id === card.dataset.project);
        if (!$('.inline-effect', preview)) preview.insertAdjacentHTML('beforeend', effectMarkup(project, true));
        card.classList.add('playing');
      });
      card.addEventListener('pointerleave', () => card.classList.remove('playing'));
      preview.addEventListener('focus', () => {
        if (reducedMotion.matches) return;
        const project = config.projects.find(p => p.id === card.dataset.project);
        if (!$('.inline-effect', preview)) preview.insertAdjacentHTML('beforeend', effectMarkup(project, true));
        card.classList.add('playing');
      });
      preview.addEventListener('blur', () => card.classList.remove('playing'));
    });
  }

  function setupFilm() {
    const section = $('.film-section');
    if (!section) return;
    const track = $('.film-track', section);
    const cards = $$('.project-card', track);
    const projects = cards.map(card => config.projects.find(p => p.id === card.dataset.project)).filter(Boolean);
    if (projects[0]) {
      section.style.setProperty('--film-accent', projects[0].color || '#38e8ff');
    }
    if (mobile.matches || reducedMotion.matches) {
      section.style.height = '';
      track.style.transform = '';
      cards.forEach(card => card.classList.add('is-active'));
      film = null;
      return;
    }
    const distance = Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
    // A 1:1 mapping keeps the film firmly connected to the physical scroll.
    section.style.height = `${distance + window.innerHeight}px`;
    film = {
      section,
      track,
      distance,
      cards,
      projects,
      counter: $('.film-counter'),
      progress: $('.film-progress i'),
      current: 0,
      offset: section.offsetTop
    };
    scheduleUpdate();
  }

  function scheduleUpdate() {
    if (!framePending) { framePending = true; requestAnimationFrame(updateScroll); }
  }

  function updateScroll() {
    framePending = false;
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    $('.page-progress').style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    document.body.classList.toggle('on-zen-hero', currentPage === 'work' && y < window.innerHeight * 0.55);
    if (currentPage === 'work') {
      const heroEl = $('#zenHero');
      const heroH = heroEl ? heroEl.offsetHeight : window.innerHeight;
      const heroProgress = Math.max(0, Math.min(1, y / Math.max(1, heroH * 0.92)));
      window.ZenyattaGlyphHero?.setScrollProgress?.(heroProgress);
      const cue = $('#zenScrollCue');
      if (cue) {
        const cueFade = Math.max(0, 1 - heroProgress * 3.4);
        cue.style.opacity = cueFade > 0.01 ? '' : '0';
        cue.style.setProperty('--cue-fade', cueFade.toFixed(3));
        cue.style.pointerEvents = cueFade > 0.05 ? 'auto' : 'none';
      }
    }
    if (film && film.cards.length) {
      const distance = Math.max(0, Math.min(film.distance, y - film.offset));
      film.track.style.transform = `translate3d(${-distance}px,0,0)`;
      film.progress.style.width = `${film.distance ? distance / film.distance * 100 : 0}%`;
      let nearest = 0;
      let smallest = Infinity;
      const focusX = distance + window.innerWidth * .42;
      film.cards.forEach((card, i) => {
        const delta = Math.abs(card.offsetLeft + card.offsetWidth * .4 - focusX);
        if (delta < smallest) { smallest = delta; nearest = i; }
      });
      film.current = nearest;
      film.cards.forEach((card, i) => card.classList.toggle('is-active', i === nearest));
      const total = film.cards.length;
      const activeProject = film.projects[nearest] || film.projects[0];
      if (activeProject) {
        film.section.style.setProperty('--film-accent', activeProject.color || '#38e8ff');
        film.counter.textContent = `FRAME ${pad(nearest + 1)} / ${pad(total)} / ${activeProject.title.toUpperCase()}`;
      } else {
        film.counter.textContent = `FRAME ${pad(nearest + 1)} / ${pad(total)} / SELECTED WORKS`;
      }
      $('[data-film-step="-1"]').disabled = nearest === 0 && distance < 10;
      $('[data-film-step="1"]').disabled = nearest === total - 1 && distance >= film.distance - 10;
    }
    const footer = $('.footer');
    if (footer && !reducedMotion.matches) {
      const rect = footer.getBoundingClientRect();
      if (rect.top < innerHeight && rect.bottom > 0) {
        const progress = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height - innerHeight)));
        $('.footer-word', footer).style.transform = `translateY(${20 - progress * 20}px) scale(${.9 + progress * .12})`;
      }
    }
  }

  function goToFrame(index) {
    if (!film) return;
    const card = film.cards[Math.max(0, Math.min(film.cards.length - 1, index))];
    const target = film.offset + Math.min(film.distance, Math.max(0, card.offsetLeft - (innerWidth - card.offsetWidth) / 2));
    window.scrollTo({ top: target, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }

  function openPreview(id) {
    const project = config.projects.find(p => p.id === id);
    if (!project || project.category === 'case') return;
    activePreview = project;
    $('#preview-label').textContent = `${project.title} / LIVE EXPERIMENT`;
    $('#preview-content').innerHTML = effectMarkup(project);
    cursor.classList.remove('visible');
    document.body.classList.add('locked');
    dialog.showModal();
    $('.close-preview').focus();
  }

  function closePreview() {
    if (dialog.open) dialog.close();
    activePreview = null;
    $('#preview-content').innerHTML = '';
    if (!$('.mobile-nav').classList.contains('open')) document.body.classList.remove('locked');
  }

  function closeMenu(restoreFocus = true) {
    const wasOpen = $('.mobile-nav').classList.contains('open');
    $('.mobile-nav').classList.remove('open');
    $('.mobile-nav').inert = true;
    $('.menu-toggle').setAttribute('aria-expanded', 'false');
    $('.menu-toggle').setAttribute('aria-label', 'Open navigation');
    main.inert = false;
    if (!dialog.open) document.body.classList.remove('locked');
    if (restoreFocus && wasOpen) $('.menu-toggle').focus();
  }

  function toggleMenu() {
    if ($('.mobile-nav').classList.contains('open')) { closeMenu(); return; }
    $('.mobile-nav').classList.add('open');
    $('.mobile-nav').inert = false;
    $('.menu-toggle').setAttribute('aria-expanded', 'true');
    $('.menu-toggle').setAttribute('aria-label', 'Close navigation');
    document.body.classList.add('locked');
    main.inert = true;
    $('.mobile-nav a').focus();
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    $('.toast').textContent = message;
    $('.toast').classList.add('show');
    toastTimer = setTimeout(() => $('.toast').classList.remove('show'), 2600);
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(config.email);
      $$('.copy-email').forEach(button => button.innerHTML = '<span>✓</span> Copied');
      showToast('Email copied. Let’s make something good.');
      setTimeout(() => $$('.copy-email').forEach(button => button.innerHTML = '<span>▢</span> Copy'), 2500);
    } catch {
      // Keep the contact address selectable if the browser denies clipboard access.
      const email = $('.contact-email>a');
      const selection = getSelection();
      const range = document.createRange();
      range.selectNodeContents(email); selection.removeAllRanges(); selection.addRange(range);
      showToast('Email selected. Press Ctrl/Cmd+C to copy.');
    }
  }

  document.addEventListener('click', event => {
    const target = event.target.closest('button,a');
    if (!target) return;
    if (target.matches('[data-preview]')) openPreview(target.dataset.preview);
    else if (target.matches('#zenScrollCue')) {
      const works = $('#works') || $('.marquee');
      if (works) works.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    }
    else if (target.matches('.menu-toggle')) toggleMenu();
    else if (target.matches('.copy-email')) copyEmail();
    else if (target.matches('[data-top]')) window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    else if (target.matches('[data-film-step]') && film) goToFrame(film.current + Number(target.dataset.filmStep));
    else if (target.matches('.close-preview')) closePreview();
    else if (target.matches('.preview-restart') && activePreview) $('#preview-content').innerHTML = effectMarkup(activePreview);
    else if (target.matches('[data-filter]')) {
      archiveFilter = target.dataset.filter;
      history.replaceState(null, '', `#/fun${archiveFilter !== 'all' ? `?show=${archiveFilter}` : ''}`);
      updateArchive();
    }
    if (target.closest('.mobile-nav') && target.tagName === 'A') closeMenu(false);
    if (target.matches('a[href^="#/"]') && target.hash === location.hash && currentPage !== 'project') window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.addEventListener('input', event => {
    if (event.target.matches('.search-field')) { archiveQuery = event.target.value; updateArchive(); }
  });

  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const hoverTarget = event.target.closest('[data-cursor]');
    const show = hoverTarget && !dialog.open && !mobile.matches && !reducedMotion.matches;
    cursor.classList.toggle('visible', Boolean(show));
    if (show) {
      cursor.style.left = `${event.clientX}px`;
      cursor.style.top = `${event.clientY}px`;
      cursor.firstElementChild.textContent = hoverTarget.dataset.cursor;
    }
    const stage = event.target.closest('.effect-stage') || (hoverTarget && $('.effect-stage', hoverTarget));
    if (stage && !reducedMotion.matches) {
      const rect = stage.getBoundingClientRect();
      stage.style.setProperty('--mx', (event.clientX - rect.left) / rect.width * 2 - 1);
      stage.style.setProperty('--my', (event.clientY - rect.top) / rect.height * 2 - 1);
    }
  }, { passive: true });
  document.addEventListener('pointerout', event => { if (!event.relatedTarget) cursor.classList.remove('visible'); });

  document.addEventListener('focusin', event => {
    const card = event.target.closest('.film-track .project-card');
    if (!card || !film) return;
    const rect = card.getBoundingClientRect();
    if (rect.left < 0 || rect.right > innerWidth) goToFrame(film.cards.indexOf(card));
  });

  document.addEventListener('keydown', event => {
    if ($('.mobile-nav').classList.contains('open')) {
      if (event.key === 'Escape') { closeMenu(); return; }
      if (event.key === 'Tab') {
        const nodes = [$('.menu-toggle'), ...$$('.mobile-nav a')];
        const current = nodes.indexOf(document.activeElement);
        const next = event.shiftKey ? (current - 1 + nodes.length) % nodes.length : (current + 1) % nodes.length;
        event.preventDefault(); nodes[next].focus();
      }
      return;
    }
    if (dialog.open || event.target.matches('input,textarea')) return;
    if (film && scrollY >= film.offset - 30 && scrollY <= film.offset + film.distance && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault(); goToFrame(film.current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });

  dialog.addEventListener('cancel', event => { event.preventDefault(); closePreview(); });
  dialog.addEventListener('click', event => { if (event.target === dialog) {
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closePreview();
  } });
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('hashchange', route);
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (!mobile.matches) closeMenu(false); if (currentPage === 'work') setupFilm(); scheduleUpdate(); }, 120);
  });
  reducedMotion.addEventListener('change', () => { if (currentPage === 'work') setupFilm(); });
  document.fonts.ready.then(() => { if (currentPage === 'work') setupFilm(); });

  route();
})();
