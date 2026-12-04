(() => {
  'use strict';

  const cleanups = [];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  function fmtChatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const now = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) {
      return `${hh}:${mm}`;
    }
    return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${hh}:${mm}`;
  }

  function fmtBytes(n) {
    if (!n) return '0 KB';
    if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  /* =========================================================================
     1. Smooth Hover-Deceleration Marquee (缓速不停止)
     ========================================================================= */
  function mountSmoothMarquee() {
    const marquee = document.querySelector('.marquee');
    const track = document.querySelector('.marquee-track');
    if (!marquee || !track || reducedMotion.matches) return;

    let currentRate = 1.0;
    let targetRate = 1.0;
    let rafId = 0;

    function applyRate(rate) {
      if (typeof track.getAnimations !== 'function') return;
      const anims = track.getAnimations();
      for (let i = 0; i < anims.length; i += 1) {
        anims[i].playbackRate = rate;
      }
    }

    function step() {
      currentRate += (targetRate - currentRate) * 0.085;
      if (Math.abs(targetRate - currentRate) < 0.004) {
        currentRate = targetRate;
        applyRate(currentRate);
        rafId = 0;
        return;
      }
      applyRate(currentRate);
      rafId = requestAnimationFrame(step);
    }

    function kick() {
      if (!rafId) rafId = requestAnimationFrame(step);
    }

    const onEnter = () => {
      targetRate = 0.2;
      marquee.classList.add('is-slow');
      kick();
    };
    const onLeave = () => {
      targetRate = 1.0;
      marquee.classList.remove('is-slow');
      kick();
    };

    marquee.addEventListener('pointerenter', onEnter);
    marquee.addEventListener('pointerleave', onLeave);

    cleanups.push(() => {
      marquee.removeEventListener('pointerenter', onEnter);
      marquee.removeEventListener('pointerleave', onLeave);
      if (rafId) cancelAnimationFrame(rafId);
      applyRate(1.0);
    });
  }

  /* =========================================================================
     2. Contact PNG Avatar Subtle 3D Mouse Tilt
     ========================================================================= */
  function mountAvatarParallax() {
    const stage = document.getElementById('contactAvatarStage');
    const img = stage && stage.querySelector('.contact-avatar-png');
    if (!stage || !img || reducedMotion.matches) return;

    const onMove = (e) => {
      if (e.pointerType === 'touch') return;
      const rect = stage.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      stage.style.setProperty('--ax', nx.toFixed(3));
      stage.style.setProperty('--ay', ny.toFixed(3));
    };
    const onLeave = () => {
      stage.style.setProperty('--ax', '0');
      stage.style.setProperty('--ay', '0');
    };

    stage.addEventListener('pointermove', onMove, { passive: true });
    stage.addEventListener('pointerleave', onLeave);
    cleanups.push(() => {
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
    });
  }

  /* =========================================================================
     3. Black Mouse-Interactive Dynamic Code Footer Canvas
     ========================================================================= */
  function mountFooterCodeCanvas() {
    const stage = document.getElementById('footerCodeStage');
    const canvas = document.getElementById('footerCodeCanvas');
    const word = document.getElementById('footerWord');
    if (!stage || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const TOKENS = [
      '0x0F', '=>', 'fn()', '::', 'const', 'vec2', 'glsl', '{}', '[]', '//',
      '01', '10', 'sync', 'mesh', 'map', 'let', 'void', '0xA4', 'qilulu',
      '++', '&&', '!=', '0x7F', 'raf', 'gpu', 'rgb', 'hex', '>>', '<<',
      'exp', 'sin', 'cos', 'tx', 'rx', 'io', 'op', '2d', '3d', 'px'
    ];
    const SCRAMBLE = '0123456789ABCDEFabcdef<>/{}[]=:+-*#@';

    let w = 0;
    let h = 0;
    let dpr = 1;
    let cells = [];
    let ripples = [];
    let rafId = 0;
    let visible = true;
    let disposed = false;

    const pointer = {
      x: -9999,
      y: -9999,
      tx: -9999,
      ty: -9999,
      active: false,
      energy: 0
    };

    function buildGrid() {
      const cellW = w < 640 ? 44 : 52;
      const cellH = w < 640 ? 28 : 30;
      const cols = Math.ceil(w / cellW) + 1;
      const rows = Math.ceil(h / cellH) + 1;
      cells = [];
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const seed = (r * 73 + c * 31 + r * c * 7) % TOKENS.length;
          cells.push({
            bx: c * cellW + (r % 2 === 0 ? 12 : 34),
            by: r * cellH + 18,
            ox: 0,
            oy: 0,
            vx: 0,
            vy: 0,
            token: TOKENS[seed],
            alt: TOKENS[(seed + 11) % TOKENS.length],
            phase: (c * 0.37 + r * 0.53) % (Math.PI * 2),
            heat: 0,
            flipTick: 0
          });
        }
      }
    }

    function resize() {
      const rect = stage.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildGrid();
    }

    function onMove(e) {
      const rect = stage.getBoundingClientRect();
      pointer.tx = e.clientX - rect.left;
      pointer.ty = e.clientY - rect.top;
      pointer.active = true;
      if (word) {
        const wr = word.getBoundingClientRect();
        word.style.setProperty('--fx', `${((e.clientX - wr.left) / Math.max(1, wr.width) * 100).toFixed(2)}%`);
        word.style.setProperty('--fy', `${((e.clientY - wr.top) / Math.max(1, wr.height) * 100).toFixed(2)}%`);
      }
    }

    function onLeave() {
      pointer.active = false;
    }

    function onDown(e) {
      if (e.target && e.target.closest('button, a')) return;
      const rect = stage.getBoundingClientRect();
      ripples.push({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        r: 10,
        alpha: 1.0
      });
      if (ripples.length > 5) ripples.shift();
    }

    function render(now) {
      if (disposed) return;
      if (!visible) {
        rafId = 0;
        return;
      }

      const t = now * 0.001;
      if (pointer.active) {
        if (pointer.x < -1000) {
          pointer.x = pointer.tx;
          pointer.y = pointer.ty;
        } else {
          pointer.x += (pointer.tx - pointer.x) * 0.22;
          pointer.y += (pointer.ty - pointer.y) * 0.22;
        }
        pointer.energy += (1 - pointer.energy) * 0.12;
      } else {
        pointer.energy *= 0.92;
      }

      ctx.clearRect(0, 0, w, h);

      // Subtle atmospheric dark radial glow following pointer
      if (pointer.energy > 0.02) {
        const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 260);
        g.addColorStop(0, `rgba(184, 255, 66, ${(0.11 * pointer.energy).toFixed(3)})`);
        g.addColorStop(0.45, `rgba(76, 232, 255, ${(0.05 * pointer.energy).toFixed(3)})`);
        g.addColorStop(1, 'rgba(6, 8, 11, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      // Advance click shockwaves
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        rp.r += 11.5;
        rp.alpha *= 0.962;
        if (rp.alpha < 0.02 || rp.r > Math.max(w, h) * 1.15) {
          ripples.splice(i, 1);
        } else {
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(184, 255, 66, ${(rp.alpha * 0.22).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      const hotNodes = [];
      const radius = w < 640 ? 150 : 215;
      const radiusSq = radius * radius;
      ctx.font = w < 640 ? '500 10px ui-monospace, "JetBrains Mono", Consolas, monospace' : '500 11px ui-monospace, "JetBrains Mono", Consolas, monospace';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < cells.length; i += 1) {
        const c = cells[i];
        let targetHeat = 0;
        let pushX = 0;
        let pushY = 0;

        if (pointer.energy > 0.02) {
          const dx = c.bx - pointer.x;
          const dy = c.by - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < radiusSq) {
            const dist = Math.sqrt(d2) || 1;
            const norm = 1 - dist / radius;
            const ease = norm * norm;
            targetHeat = Math.max(targetHeat, ease * pointer.energy);
            const force = ease * 15 * pointer.energy;
            pushX += (dx / dist) * force;
            pushY += (dy / dist) * force;
          }
        }

        for (let r = 0; r < ripples.length; r += 1) {
          const rp = ripples[r];
          const dx = c.bx - rp.x;
          const dy = c.by - rp.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const band = Math.abs(dist - rp.r);
          if (band < 46) {
            const boost = (1 - band / 46) * rp.alpha;
            targetHeat = Math.max(targetHeat, boost * 0.95);
            if (dist > 1) {
              pushX += (dx / dist) * boost * 8;
              pushY += (dy / dist) * boost * 8;
            }
          }
        }

        // Spring smoothing on position & heat
        c.vx = (c.vx + (pushX - c.ox) * 0.16) * 0.72;
        c.vy = (c.vy + (pushY - c.oy) * 0.16) * 0.72;
        c.ox += c.vx;
        c.oy += c.vy;
        c.heat += (targetHeat - c.heat) * 0.16;

        const wave = Math.sin(t * 1.15 + c.phase + c.bx * 0.004) * 0.5 + 0.5;
        const px = c.bx + c.ox + Math.sin(t * 0.65 + c.phase) * 2.2;
        const py = c.by + c.oy;

        let label = c.token;
        if (c.heat > 0.28) {
          c.flipTick += 1;
          if (c.flipTick % 5 === 0) {
            const idx = Math.floor(Math.random() * SCRAMBLE.length);
            label = c.heat > 0.66
              ? `0x${SCRAMBLE[idx]}${SCRAMBLE[(idx + 7) % SCRAMBLE.length]}`
              : c.alt;
            c._live = label;
          } else if (c._live) {
            label = c._live;
          }
        } else {
          c._live = '';
          if (wave > 0.94 && ((i + Math.floor(t)) % 7 === 0)) {
            label = c.alt;
          }
        }

        if (c.heat > 0.44 && hotNodes.length < 28) {
          hotNodes.push({ x: px + 10, y: py, h: c.heat });
        }

        if (c.heat > 0.08) {
          const isLime = c.heat > 0.45;
          const alpha = Math.min(0.95, 0.14 + c.heat * 0.82);
          ctx.fillStyle = isLime
            ? `rgba(184, 255, 66, ${alpha.toFixed(3)})`
            : `rgba(110, 231, 255, ${alpha.toFixed(3)})`;
        } else {
          const baseAlpha = 0.075 + wave * 0.085;
          ctx.fillStyle = `rgba(164, 184, 206, ${baseAlpha.toFixed(3)})`;
        }

        ctx.fillText(label, px, py);
      }

      // Thin syntax lattice links among nearest awakened nodes
      if (hotNodes.length > 1) {
        ctx.lineWidth = 0.65;
        for (let i = 0; i < hotNodes.length; i += 1) {
          const a = hotNodes[i];
          for (let j = i + 1; j < hotNodes.length; j += 1) {
            const b = hotNodes[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 8600) {
              const lineAlpha = (1 - Math.sqrt(d2) / 93) * Math.min(a.h, b.h) * 0.34;
              ctx.strokeStyle = `rgba(184, 255, 66, ${lineAlpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      rafId = requestAnimationFrame(render);
    }

    function start() {
      if (!rafId && !disposed && !reducedMotion.matches) {
        rafId = requestAnimationFrame(render);
      }
    }

    resize();
    if (reducedMotion.matches) {
      // Render a single calm static code frame for reduced motion
      render(0);
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else {
      start();
    }

    const io = new IntersectionObserver((entries) => {
      visible = Boolean(entries[0] && entries[0].isIntersecting);
      if (visible) start();
    }, { rootMargin: '120px' });
    io.observe(stage);

    const onResize = () => resize();
    window.addEventListener('resize', onResize, { passive: true });
    stage.addEventListener('pointermove', onMove, { passive: true });
    stage.addEventListener('pointerleave', onLeave);
    stage.addEventListener('pointerdown', onDown);

    cleanups.push(() => {
      disposed = true;
      io.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
      stage.removeEventListener('pointerdown', onDown);
    });
  }

  /* =========================================================================
     4. Client-side WebP Image Compression (<= 1 MB) for Feedback Screenshots
     ========================================================================= */
  function compressFeedbackImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = async () => {
        URL.revokeObjectURL(url);
        try {
          const maxEdge = 1600;
          let tw = img.naturalWidth || img.width;
          let th = img.naturalHeight || img.height;
          if (tw > maxEdge || th > maxEdge) {
            const scale = maxEdge / Math.max(tw, th);
            tw = Math.max(1, Math.round(tw * scale));
            th = Math.max(1, Math.round(th * scale));
          }
          const c = document.createElement('canvas');
          c.width = tw;
          c.height = th;
          const g = c.getContext('2d');
          g.drawImage(img, 0, 0, tw, th);

          const qualities = [0.86, 0.76, 0.66, 0.54, 0.44];
          for (let i = 0; i < qualities.length; i += 1) {
            const blob = await new Promise((res) => c.toBlob(res, 'image/webp', qualities[i]));
            if (blob && blob.size <= 1024 * 1024) {
              resolve(blob);
              return;
            }
          }
          const fallback = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.72));
          if (fallback && fallback.size <= 1024 * 1024) {
            resolve(fallback);
            return;
          }
          reject(new Error('图片体积过大，请选择更小尺寸的图片'));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('无法读取该图片文件'));
      };
      img.src = url;
    });
  }

  /* =========================================================================
     5. Minecraft-Style Feedback Chat Box (意见收集系统, Shared Auth)
     ========================================================================= */
  function mountMinecraftFeedback() {
    const host = document.getElementById('mcFeedbackHost');
    if (!host) return;

    const state = {
      user: null,
      ipDisplay: '',
      messages: [],
      sysNotices: [],
      pendingBlob: null,
      pendingPreviewUrl: '',
      pendingName: '',
      sending: false,
      authMode: 'login',
      authOpen: false
    };

    host.innerHTML = `
      <div class="mc-chat" id="mcChatBox" aria-label="意见收集聊天框">
        <div class="mc-chat-head">
          <div class="mc-chat-title">
            <span class="mc-px-dot" aria-hidden="true"></span>
            <span>FEEDBACK / 意见收集</span>
          </div>
          <div class="mc-chat-auth" id="mcAuthStatus"></div>
        </div>

        <div class="mc-chat-log" id="mcChatLog" role="log" aria-live="polite"></div>

        <div class="mc-attach-strip" id="mcAttachStrip" hidden>
          <img class="mc-attach-thumb" id="mcAttachThumb" alt="待发送截图" />
          <div class="mc-attach-meta">
            <span id="mcAttachName"></span>
            <small id="mcAttachSize"></small>
          </div>
          <button type="button" class="mc-attach-clear" id="mcAttachClear" aria-label="移除附图">×</button>
        </div>

        <form class="mc-chat-form" id="mcChatForm" autocomplete="off">
          <span class="mc-prompt" aria-hidden="true">&gt;</span>
          <input
            type="text"
            class="mc-input"
            id="mcChatInput"
            maxlength="500"
            placeholder="输入意见按 Enter 发送 (游客限 2 条/分)..."
            aria-label="输入修改意见"
          />
          <input type="file" id="mcFileInput" accept="image/png,image/jpeg,image/webp" hidden />
          <button type="button" class="mc-icon-btn" id="mcPhotoBtn" title="登录后可附带修改截图" aria-label="附带截图">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" stroke-linejoin="miter">
              <rect x="3" y="5" width="18" height="14"></rect>
              <circle cx="8.5" cy="10" r="1.5"></circle>
              <path d="M21 15l-5-5-6 6-2.5-2.5L3 18"></path>
            </svg>
          </button>
          <button type="submit" class="mc-send-btn" id="mcSendBtn" aria-label="发送意见">↵</button>
        </form>

        <div class="mc-auth-sheet" id="mcAuthSheet" hidden>
          <div class="mc-auth-top">
            <div class="mc-auth-tabs" role="tablist">
              <button type="button" class="mc-auth-tab is-active" data-mc-mode="login">登录</button>
              <button type="button" class="mc-auth-tab" data-mc-mode="register">注册</button>
            </div>
            <button type="button" class="mc-auth-close" id="mcAuthClose" aria-label="关闭登录框">×</button>
          </div>
          <form class="mc-auth-form" id="mcAuthForm" autocomplete="off">
            <label class="mc-auth-field">
              <span>ID</span>
              <input type="text" id="mcAuthUser" minlength="2" maxlength="20" placeholder="用户名 (与地图账号互通)" required />
            </label>
            <label class="mc-auth-field">
              <span>KEY</span>
              <input type="password" id="mcAuthPass" minlength="6" maxlength="64" placeholder="密码 (至少 6 位)" required />
            </label>
            <div class="mc-auth-hint" id="mcAuthHint">登录后可附带修改截图 (单 IP 限注 2 个账号)</div>
            <div class="mc-auth-err" id="mcAuthErr" hidden></div>
            <div class="mc-auth-foot">
              <a href="map/index.html" class="mc-auth-link">前往地图 ↗</a>
              <button type="submit" class="mc-auth-submit" id="mcAuthSubmit">登录账号</button>
            </div>
          </form>
        </div>
      </div>

      <div class="mc-lightbox" id="mcLightbox" hidden>
        <div class="mc-lightbox-bg" id="mcLightboxBg"></div>
        <div class="mc-lightbox-inner">
          <img id="mcLightboxImg" alt="意见大图预览" />
          <div class="mc-lightbox-cap" id="mcLightboxCap"></div>
        </div>
      </div>
    `;

    const logEl = host.querySelector('#mcChatLog');
    const authStatusEl = host.querySelector('#mcAuthStatus');
    const inputEl = host.querySelector('#mcChatInput');
    const fileInput = host.querySelector('#mcFileInput');
    const photoBtn = host.querySelector('#mcPhotoBtn');
    const sendBtn = host.querySelector('#mcSendBtn');
    const formEl = host.querySelector('#mcChatForm');
    const attachStrip = host.querySelector('#mcAttachStrip');
    const attachThumb = host.querySelector('#mcAttachThumb');
    const attachName = host.querySelector('#mcAttachName');
    const attachSize = host.querySelector('#mcAttachSize');
    const attachClear = host.querySelector('#mcAttachClear');

    const authSheet = host.querySelector('#mcAuthSheet');
    const authForm = host.querySelector('#mcAuthForm');
    const authUser = host.querySelector('#mcAuthUser');
    const authPass = host.querySelector('#mcAuthPass');
    const authErr = host.querySelector('#mcAuthErr');
    const authSubmit = host.querySelector('#mcAuthSubmit');
    const authClose = host.querySelector('#mcAuthClose');
    const authHint = host.querySelector('#mcAuthHint');

    const lightbox = host.querySelector('#mcLightbox');
    const lightboxBg = host.querySelector('#mcLightboxBg');
    const lightboxImg = host.querySelector('#mcLightboxImg');
    const lightboxCap = host.querySelector('#mcLightboxCap');

    function pushSysNotice(text, tone = 'info') {
      state.sysNotices.push({ text, tone, ts: Date.now() });
      if (state.sysNotices.length > 6) state.sysNotices.shift();
      renderLog();
    }

    function clearAttachment() {
      if (state.pendingPreviewUrl) {
        URL.revokeObjectURL(state.pendingPreviewUrl);
      }
      state.pendingBlob = null;
      state.pendingPreviewUrl = '';
      state.pendingName = '';
      fileInput.value = '';
      attachStrip.hidden = true;
      photoBtn.classList.remove('has-file');
    }

    function renderAuthBar() {
      if (state.user) {
        authStatusEl.innerHTML = `
          <span class="mc-user-badge">&lt;@${esc(state.user.username)}&gt;</span>
          <button type="button" class="mc-head-btn" id="mcLogoutBtn">退出</button>
        `;
        photoBtn.title = '附带修改截图 (自动压缩 <= 1MB)';
        photoBtn.classList.remove('is-locked');
        inputEl.placeholder = '输入意见或点击右侧附带截图，Enter 发送...';
        const logoutBtn = authStatusEl.querySelector('#mcLogoutBtn');
        logoutBtn.addEventListener('click', async () => {
          await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
          state.user = null;
          clearAttachment();
          renderAuthBar();
          pushSysNotice('已退出账号，当前以游客 IP 身份留言', 'info');
        });
      } else {
        authStatusEl.innerHTML = `
          <span class="mc-guest-tag">${esc(state.ipDisplay || 'IP 游客')}</span>
          <button type="button" class="mc-head-btn is-accent" id="mcOpenAuthBtn">登录发图</button>
        `;
        photoBtn.title = '登录后可附带修改截图';
        photoBtn.classList.add('is-locked');
        inputEl.placeholder = '游客可直接提意见 (每分钟限 2 条)...';
        const openBtn = authStatusEl.querySelector('#mcOpenAuthBtn');
        openBtn.addEventListener('click', () => openAuth('login'));
      }
    }

    function openAuth(mode) {
      state.authMode = mode || 'login';
      state.authOpen = true;
      authSheet.hidden = false;
      authErr.hidden = true;
      updateAuthTabs();
      authUser.focus();
    }

    function closeAuth() {
      state.authOpen = false;
      authSheet.hidden = true;
      authErr.hidden = true;
    }

    function updateAuthTabs() {
      authSheet.querySelectorAll('.mc-auth-tab').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.mcMode === state.authMode);
      });
      if (state.authMode === 'register') {
        authSubmit.textContent = '注册并登录';
        authHint.textContent = '单 IP 限注册 2 个账号，与地图注册系统实时互通';
      } else {
        authSubmit.textContent = '登录账号';
        authHint.textContent = '与 TOPOGRAPHICA 地图账号通用，登录后可发图片意见';
      }
    }

    function renderLog() {
      const lines = [];
      lines.push(
        `<div class="mc-line is-sys"><span class="mc-sys-tag">[系统]</span> 欢迎留下网站修改意见，IP 免登录可发文字 (2 条/分)，登录后可附带截图。</div>`
      );

      for (let i = 0; i < state.messages.length; i += 1) {
        const m = state.messages[i];
        const sender = m.authorName
          ? `<span class="mc-name is-user">&lt;@${esc(m.authorName)}&gt;</span><span class="mc-ip-sub">[${esc(m.ipDisplay)}]</span>`
          : `<span class="mc-name is-guest">&lt;${esc(m.ipDisplay)}&gt;</span>`;
        const bodyHtml = m.body ? `<span class="mc-msg-text">${esc(m.body)}</span>` : '';
        const photoHtml = m.photoUrl
          ? `<div class="mc-msg-img-row"><img class="mc-msg-img" src="${esc(m.photoUrl)}" data-mc-preview="${esc(m.photoUrl)}" data-mc-cap="${esc((m.authorName ? '@' + m.authorName : m.ipDisplay) + ' / ' + fmtChatTime(m.createdAt))}" alt="意见附图" loading="lazy" /></div>`
          : '';
        lines.push(
          `<div class="mc-line">
            <div class="mc-line-main">${sender} ${bodyHtml}<span class="mc-time">${esc(fmtChatTime(m.createdAt))}</span></div>
            ${photoHtml}
          </div>`
        );
      }

      for (let i = 0; i < state.sysNotices.length; i += 1) {
        const n = state.sysNotices[i];
        lines.push(
          `<div class="mc-line is-sys is-${esc(n.tone)}"><span class="mc-sys-tag">[提示]</span> ${esc(n.text)}</div>`
        );
      }

      logEl.innerHTML = lines.join('');
      logEl.scrollTop = logEl.scrollHeight;

      logEl.querySelectorAll('[data-mc-preview]').forEach((img) => {
        img.addEventListener('click', () => {
          lightboxImg.src = img.getAttribute('data-mc-preview');
          lightboxCap.textContent = img.getAttribute('data-mc-cap') || '';
          lightbox.hidden = false;
        });
      });
    }

    async function loadMessages() {
      try {
        const res = await fetch('/api/feedback', { credentials: 'same-origin' });
        if (!res.ok) throw new Error('load');
        const data = await res.json();
        state.user = data.user || null;
        state.ipDisplay = data.ipDisplay || '';
        state.messages = Array.isArray(data.messages) ? data.messages : [];
        renderAuthBar();
        renderLog();
      } catch {
        renderAuthBar();
        renderLog();
        pushSysNotice('意见通道连接失败，请稍后刷新重试', 'err');
      }
    }

    photoBtn.addEventListener('click', () => {
      if (!state.user) {
        openAuth('login');
        return;
      }
      fileInput.click();
    });

    fileInput.addEventListener('change', async () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      try {
        const blob = await compressFeedbackImage(f);
        clearAttachment();
        state.pendingBlob = blob;
        state.pendingName = f.name || 'screenshot.webp';
        state.pendingPreviewUrl = URL.createObjectURL(blob);
        attachThumb.src = state.pendingPreviewUrl;
        attachName.textContent = state.pendingName;
        attachSize.textContent = `WebP / ${fmtBytes(blob.size)}`;
        attachStrip.hidden = false;
        photoBtn.classList.add('has-file');
        inputEl.focus();
      } catch (err) {
        pushSysNotice((err && err.message) || '图片处理失败', 'err');
        fileInput.value = '';
      }
    });

    attachClear.addEventListener('click', clearAttachment);

    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.sending) return;
      const bodyText = inputEl.value.trim();
      if (!bodyText && !state.pendingBlob) {
        inputEl.focus();
        return;
      }
      if (state.pendingBlob && !state.user) {
        openAuth('login');
        return;
      }

      state.sending = true;
      sendBtn.disabled = true;
      try {
        let res;
        if (state.pendingBlob) {
          const fd = new FormData();
          fd.append('body', bodyText);
          fd.append('photo', state.pendingBlob, 'feedback.webp');
          res = await fetch('/api/feedback', {
            method: 'POST',
            credentials: 'same-origin',
            body: fd
          });
        } else {
          res = await fetch('/api/feedback', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ body: bodyText })
          });
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          pushSysNotice(data.error || '发送失败，请稍后再试', 'err');
          if (res.status === 401) openAuth('login');
          return;
        }
        inputEl.value = '';
        clearAttachment();
        state.sysNotices = [];
        if (data.message) {
          state.messages.push(data.message);
          if (state.messages.length > 60) state.messages.shift();
        }
        renderLog();
      } catch {
        pushSysNotice('网络波动，意见发送失败', 'err');
      } finally {
        state.sending = false;
        sendBtn.disabled = false;
      }
    });

    authSheet.querySelectorAll('.mc-auth-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.authMode = btn.dataset.mcMode;
        authErr.hidden = true;
        updateAuthTabs();
      });
    });

    authClose.addEventListener('click', closeAuth);

    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      authErr.hidden = true;
      authSubmit.disabled = true;
      const endpoint = state.authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: authUser.value.trim(),
            password: authPass.value
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          authErr.textContent = data.error || '验证失败';
          authErr.hidden = false;
          return;
        }
        state.user = data.user || null;
        authPass.value = '';
        closeAuth();
        renderAuthBar();
        pushSysNotice(`欢迎回来 @${state.user ? state.user.username : ''}，现在可以附带修改截图发送意见`, 'ok');
      } catch {
        authErr.textContent = '网络请求失败';
        authErr.hidden = false;
      } finally {
        authSubmit.disabled = false;
      }
    });

    const closeLightbox = () => {
      lightbox.hidden = true;
      lightboxImg.src = '';
    };
    lightboxBg.addEventListener('click', closeLightbox);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (!lightbox.hidden) closeLightbox();
        else if (state.authOpen) closeAuth();
      }
    };
    document.addEventListener('keydown', onKey);

    loadMessages();

    cleanups.push(() => {
      clearAttachment();
      document.removeEventListener('keydown', onKey);
    });
  }

  function unmount() {
    while (cleanups.length) {
      const fn = cleanups.pop();
      try { fn(); } catch {}
    }
  }

  function mount() {
    unmount();
    mountSmoothMarquee();
    mountAvatarParallax();
    mountFooterCodeCanvas();
    mountMinecraftFeedback();
  }

  window.HomeInteractive = { mount, unmount };
})();
