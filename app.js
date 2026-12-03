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
  const intro = $('#intro');
  const cursor = $('.view-cursor');
  let currentPage = '';
  let film = null;
  let framePending = false;
  let resizeTimer;
  let toastTimer;
  let introFrame;
  let introClosing = false;
  let activePreview = null;
  let focusBeforeIntro = null;
  let observer;
  let effectObserver;
  let archiveFilter = 'all';
  let archiveQuery = '';

  $('#brand-name').textContent = config.name.toUpperCase();
  $('#brand-role').textContent = config.role;
  $('.identity').setAttribute('aria-label', `${config.name} home`);
  $('.intro-signature').textContent = config.fullName;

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

  function cardMarkup(project) {
    const index = config.projects.indexOf(project) + 1;
    const isCase = project.category === 'case';
    const e = escapeHTML;
    const targetHref = project.appUrl ? e(project.appUrl) : `#/project/${e(project.id)}`;
    const cursorLabel = isCase ? (project.appUrl ? e(project.cursorLabel || 'OPEN ↗') : 'VIEW ↗') : 'PLAY ↗';
    const actionText = isCase ? e(project.actionLabel || 'CASE STUDY') : '';
    const open = isCase ? `<a href="${targetHref}"` : `<button type="button" data-preview="${e(project.id)}"`;
    const close = isCase ? '</a>' : '</button>';
    return `<article class="project-card" data-project="${e(project.id)}" data-number="${index}" style="--accent:${e(project.color)}">
      ${open} class="project-image" data-cursor="${cursorLabel}" aria-label="${isCase ? (project.appUrl ? 'Open interactive project' : 'View case study') : 'Play preview'}: ${e(project.title)}">
        <img src="${e(project.image)}" alt="${e(project.title)} — preview frame" loading="lazy" width="1200" height="800" draggable="false">
        ${!isCase ? `<span class="image-label">${project.category.toUpperCase()}</span>` : ''}
        <span class="image-action"><span class="action-text${isCase ? ' case-action' : ''}">${actionText}</span><span class="circle">↗</span></span>
      ${close}
      <div class="project-meta"><span><span class="frame-number">${pad(index)}</span> ▸ ${e(project.meta)}</span><span>${isCase ? '' : project.category === 'pro' ? 'V 1.0.0' : `↗ ${e(project.saves)}`}</span></div>
      <h3>${isCase ? `<a href="${targetHref}">${e(project.title)}</a>` : `<button data-preview="${e(project.id)}">${e(project.title)}</button>`}</h3>
      ${isCase ? `<p class="project-subtitle">${e(project.subtitle)}</p>` : `<button class="live-link" data-preview="${e(project.id)}">Open live demo ↗</button>`}
    </article>`;
  }

  function filmIntro(letter, title, description, count, extra = '') {
    return `<div class="film-intro"><p class="eyebrow">${letter} · ${count}</p><h2>${title}</h2><p>${description}</p>${extra}<span class="section-index" aria-hidden="true">${letter}.</span></div>`;
  }

  function contactMarkup() {
    return `<section class="contact" id="contact"><div class="contact-frame reveal" aria-hidden="true"><span>F·</span><span>18</span></div><div class="contact-body reveal"><h2>Frame 18 is <em>still unexposed.</em></h2><p>Tell me what it should feel like. I’ll build it.</p><div class="contact-email"><a href="mailto:${escapeHTML(config.email)}?subject=Frame%2018">${escapeHTML(config.email)}</a><button class="copy-email" aria-label="Copy email address"><span>▢</span> Copy</button></div></div></section>`;
  }

  function footerMarkup() {
    return `<footer class="footer"><div class="footer-pin"><div class="footer-top"><span>Independent mind.<br>Endless possibilities.</span><button data-top aria-label="Back to top">↑</button></div><div class="footer-word" aria-hidden="true">${escapeHTML(config.name.toUpperCase())}</div><div class="footer-bottom"><span>Design with intent. Engineer with care.</span><span>© ${new Date().getFullYear()} ${escapeHTML(config.name)}</span><button class="replay-button" data-replay aria-label="Replay opening animation">సంచారి?</button></div></div></footer>`;
  }

  function renderHome() {
    const words = ['I’m', `<span class="name">${escapeHTML(config.name)}</span>,`, ...escapeHTML(config.headline).split(' '), `<em>${escapeHTML(config.headlineEnd)}.</em>`];
    const marquee = '<span>Data Products</span><b>·</b><span>UI/UX</span><b>·</b><span>Experimental</span><b>·</b><span>Applied AI</span><b>·</b>';
    main.innerHTML = `<section class="hero"><div class="hero-layout"><h1 aria-label="I’m ${escapeHTML(config.name)}, ${escapeHTML(config.headline)} ${escapeHTML(config.headlineEnd)}.">${words.map((word, i) => `<span class="hero-word" style="--i:${i}" aria-hidden="true">${word}</span>`).join(' ')}</h1>${experience()}</div><div class="hero-bottom"><span>DESIGN MEETS ENGINEERING</span><span>SCROLL TO EXPLORE <span class="arrow">↓</span></span></div></section>
      <div class="marquee" aria-label="Data Products, UI/UX, Experimental, Applied AI"><div class="marquee-track" aria-hidden="true">${Array.from({ length: 4 }, () => `<div class="marquee-segment">${marquee}</div>`).join('')}</div></div>
      <section class="film-section" aria-label="Selected work — a film in 17 frames"><div class="film-pin"><div class="film-track">
        ${filmIntro('A', 'Case studies', 'Products I designed and built end to end. Open one for the whole story.', '03 FRAMES')}
        ${config.projects.filter(p => p.category === 'case').map(cardMarkup).join('')}
        ${filmIntro('B', 'Pro', 'On the bench for the store. Every piece runs live on the showcase.', '08 FRAMES', '<a href="#/fun?show=pro">ALL EXPERIMENTS →</a>')}
        ${config.projects.filter(p => p.category === 'pro').map(cardMarkup).join('')}
        ${filmIntro('C', 'Free,<br>for everyone.', 'Small explorations. Big possibilities. Pick a frame and it comes to life.', '06 FRAMES', '<a href="#/fun?show=free">EXPLORE THE ARCHIVE →</a>')}
        ${config.projects.filter(p => p.category === 'free').map(cardMarkup).join('')}
      </div><div class="film-hud"><div class="film-hud-left"><span class="film-counter">FRAME 01 / 17 · CASE STUDIES</span><div class="film-progress"><i></i></div></div><div class="film-controls"><span>SCROLL TO ADVANCE</span><button data-film-step="-1" aria-label="Previous frame">←</button><button data-film-step="1" aria-label="Next frame">→</button></div></div></div></section>
      ${contactMarkup()}${footerMarkup()}`;
  }

  function renderArchive() {
    main.innerHTML = `<section class="page-heading"><p class="eyebrow">THE PLAYGROUND / AN ONGOING COLLECTION</p><h1>Experimen<em>tos.</em></h1><p>A place for the what-ifs. Little experiments in motion, interaction, and making things feel a little more alive.</p></section><div class="archive-tools"><div class="filter-tabs" role="group" aria-label="Filter experiments"><button data-filter="all">All <sup>14</sup></button><button data-filter="pro">Pro <sup>08</sup></button><button data-filter="free">Free <sup>06</sup></button></div><input class="search-field" type="search" placeholder="Search experiments..." aria-label="Search experiments"></div><p class="results-count" role="status" aria-live="polite"></p><section class="archive-grid" aria-label="Experiments"></section>${contactMarkup()}${footerMarkup()}`;
    updateArchive();
  }

  function updateArchive() {
    const projects = config.projects.filter(p => p.category !== 'case' && (archiveFilter === 'all' || p.category === archiveFilter) && `${p.title} ${p.meta}`.toLowerCase().includes(archiveQuery.toLowerCase()));
    $('.archive-grid').innerHTML = projects.length ? projects.map(cardMarkup).join('') : '<p class="empty-state">No frames found. Try another word or a different filter.</p>';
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
    film = null;
    cursor.classList.remove('visible');
    if (pathname === '/fun') {
      currentPage = 'fun';
      archiveFilter = new URLSearchParams(query).get('show') || 'all';
      if (!['all', 'pro', 'free'].includes(archiveFilter)) archiveFilter = 'all';
      archiveQuery = '';
      renderArchive();
    } else if (pathname === '/about') {
      currentPage = 'about'; renderAbout();
    } else if (pathname.startsWith('/project/')) {
      currentPage = 'project'; renderProject(pathname.slice(9));
    } else {
      currentPage = 'work'; renderHome();
    }
    document.title = `${currentPage === 'fun' ? 'Experimentos' : currentPage === 'about' ? 'About' : currentPage === 'project' ? 'Selected work' : 'Design & Engineering'} — ${config.name}`;
    $$('[data-nav]').forEach(link => {
      const active = link.dataset.nav === (currentPage === 'project' ? 'work' : currentPage);
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
    bindReveals();
    bindCardEffects();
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
    if (mobile.matches || reducedMotion.matches) {
      section.style.height = '';
      track.style.transform = '';
      film = null;
      return;
    }
    const distance = Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
    // A 1:1 mapping keeps the film firmly connected to the physical scroll.
    section.style.height = `${distance + window.innerHeight}px`;
    film = { section, track, distance, cards: $$('.project-card', track), counter: $('.film-counter'), progress: $('.film-progress i'), current: 0, offset: section.offsetTop };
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
    if (film) {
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
      const category = config.projects[nearest].category;
      const label = category === 'case' ? 'CASE STUDIES' : category.toUpperCase();
      film.counter.textContent = `FRAME ${pad(nearest + 1)} / 17 · ${label}`;
      $('[data-film-step="-1"]').disabled = nearest === 0 && distance < 10;
      $('[data-film-step="1"]').disabled = nearest === 16 && distance >= film.distance - 10;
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
    if (intro.hidden && !$('.mobile-nav').classList.contains('open')) document.body.classList.remove('locked');
  }

  function closeMenu(restoreFocus = true) {
    const wasOpen = $('.mobile-nav').classList.contains('open');
    $('.mobile-nav').classList.remove('open');
    $('.mobile-nav').inert = true;
    $('.menu-toggle').setAttribute('aria-expanded', 'false');
    $('.menu-toggle').setAttribute('aria-label', 'Open navigation');
    main.inert = false;
    if (intro.hidden && !dialog.open) document.body.classList.remove('locked');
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

  const chapters = [
    ['VALUE', 'It started with', 'curiosity.'],
    ['QUESTION', 'What if things', 'felt different?'],
    ['EXPLORE', 'A little further.', 'A little deeper.'],
    ['CONNECT', 'Between design', 'and engineering.'],
    ['MAKE', 'Turn a thought', 'into a feeling.'],
    ['REFINE', 'Every little detail', 'has a purpose.'],
    ['BECOME', 'Still learning.', 'Always making.'],
    ['BEGIN', 'Welcome to', 'my little corner.']
  ];

  function playIntro() {
    if (!intro.hidden || introClosing) return;
    closeMenu(false);
    focusBeforeIntro = document.activeElement;
    intro.hidden = false;
    intro.classList.remove('leaving');
    document.body.classList.add('locked');
    main.inert = true;
    $('#header').inert = true;
    $('.skip-intro').focus();
    const duration = reducedMotion.matches ? 900 : 7600;
    const start = performance.now();
    let previous = -1;
    function tick(now) {
      const progress = Math.min(1, (now - start) / duration);
      const chapter = Math.min(7, Math.floor(progress * 8));
      if (chapter !== previous) {
        const [word, first, second] = chapters[chapter];
        $('.intro-count').textContent = `${pad(chapter + 1)} / 08`;
        $('.intro-chapter').textContent = `N° ${pad(chapter + 1)} — ${word}`;
        $('.intro-copy h2').innerHTML = `${first} <em>${second}</em>`;
        $('.intro-word').textContent = word;
        $('.globe-text').textContent = `${word} `.repeat(220);
        $('.intro-copy').classList.remove('changing');
        void $('.intro-copy').offsetWidth;
        $('.intro-copy').classList.add('changing');
        previous = chapter;
      }
      $('.intro-track i').style.transform = `scaleX(${progress})`;
      if (progress < 1) introFrame = requestAnimationFrame(tick); else finishIntro();
    }
    introFrame = requestAnimationFrame(tick);
  }

  function finishIntro() {
    if (intro.hidden || introClosing) return;
    introClosing = true;
    cancelAnimationFrame(introFrame);
    intro.classList.add('leaving');
    try { sessionStorage.setItem('portfolio-intro-seen', '1'); } catch {}
    setTimeout(() => {
      intro.hidden = true;
      intro.classList.remove('leaving');
      introClosing = false;
      document.body.classList.remove('locked');
      main.inert = false;
      $('#header').inert = false;
      if (focusBeforeIntro?.isConnected) focusBeforeIntro.focus({ preventScroll: true });
      else main.focus({ preventScroll: true });
      // Restart the short word reveal when the curtain rises.
      $$('.hero-word').forEach(word => { word.style.animation = 'none'; void word.offsetWidth; word.style.animation = ''; });
    }, reducedMotion.matches ? 20 : 850);
  }

  document.addEventListener('click', event => {
    const target = event.target.closest('button,a');
    if (!target) return;
    if (target.matches('[data-preview]')) openPreview(target.dataset.preview);
    else if (target.matches('[data-replay]')) playIntro();
    else if (target.matches('.skip-intro')) finishIntro();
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
    const show = hoverTarget && !dialog.open && intro.hidden && !mobile.matches && !reducedMotion.matches;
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
    if (!card || !film || intro.hidden === false) return;
    const rect = card.getBoundingClientRect();
    if (rect.left < 0 || rect.right > innerWidth) goToFrame(film.cards.indexOf(card));
  });

  document.addEventListener('keydown', event => {
    if (!intro.hidden) {
      if (event.key === 'Escape') finishIntro();
      if (event.key === 'Tab') { event.preventDefault(); $('.skip-intro').focus(); }
      return;
    }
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
  let seen = false;
  try { seen = sessionStorage.getItem('portfolio-intro-seen') === '1'; } catch {}
  if (!seen && currentPage === 'work' && !reducedMotion.matches && location.hash !== '#/contact') playIntro();
})();
