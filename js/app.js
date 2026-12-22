/* =========================================================
   FaunaLog — Controlador Principal da Aplicação
   ========================================================= */

(function () {
  const { DB, Meta, Map: MapCtrl, Species } = window.FaunaLog;

  const state = {
    view: 'sightings',
    layout: 'grid',
    sightings: [],
    trips: [],
    filters: {
      search: '',
      category: 'all',
      context: 'all',
      tripId: 'all',
      rarity: 'all',
      favoritesOnly: false,
      sort: 'date-desc'
    },
    mapFilters: {
      tripId: 'all',
      category: 'all'
    },
    formPhotos: [],
    bulk: {
      sightingsMode: false,
      selectedSightings: new Set(),
      tripsMode: false,
      selectedTrips: new Set()
    },
    unseenMedals: new Set(),
    recentMedals: new Set()
  };

  /* ==================== UTILITÁRIOS ==================== */

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function escapeHTML(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDateBR(dateStr) {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function getTripById(id) {
    return state.trips.find((t) => t.id === id) || null;
  }

  function normalizeSpeciesKey(s) {
    const base = (s.scientificName && s.scientificName.trim()) || s.name || '';
    return base.trim().toLowerCase();
  }

  function showToast(message, type = 'default') {
    const container = $('#toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'success' ? 'toast-success' : ''}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      toast.style.transition = 'opacity 200ms, transform 200ms';
      setTimeout(() => toast.remove(), 220);
    }, 2900);
  }

  /* ==================== CELEBRAÇÃO DE CONQUISTAS ==================== */

  let celebrationQueue = [];
  let celebrationIndex = 0;
  let celebrationStats = { unlocked: 0, total: 10 };
  let confettiAnimId = null;

  function playMedalFanfare() {
    try {
      if (navigator.vibrate) {
        navigator.vibrate([60, 40, 120]);
      }
    } catch {
      // Ignora em dispositivos sem vibração
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99, 1046.5]; // Dó5, Mi5, Sol5, Dó6
      const now = ctx.currentTime;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.095);
        gain.gain.setValueAtTime(0.0001, now + i * 0.095);
        gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.095 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.095 + (i === notes.length - 1 ? 0.55 : 0.28));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.095);
        osc.stop(now + i * 0.095 + 0.6);
      });
      setTimeout(() => {
        try { ctx.close(); } catch { /* noop */ }
      }, 1200);
    } catch {
      // Ignora se áudio estiver bloqueado
    }
  }

  function stopMedalConfetti() {
    if (confettiAnimId) {
      cancelAnimationFrame(confettiAnimId);
      confettiAnimId = null;
    }
    const canvas = $('#medal-confetti-canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function startMedalConfetti() {
    stopMedalConfetti();
    const canvas = $('#medal-confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#f59e0b', '#fbbf24', '#10b981', '#34d399', '#f97316', '#38bdf8', '#ec4899', '#fde047'];
    const particles = Array.from({ length: 80 }, () => {
      const angle = (Math.random() * Math.PI * 1.4) - Math.PI * 1.2;
      const speed = 3.5 + Math.random() * 7.5;
      return {
        x: w * (0.2 + Math.random() * 0.6),
        y: h * (0.18 + Math.random() * 0.25),
        vx: Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1),
        vy: -3 - Math.random() * 7,
        size: 6 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        alpha: 1,
        shape: Math.random() < 0.35 ? 'circle' : 'rect'
      };
    });

    const startTime = performance.now();
    function tick(now) {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22;
        p.vx *= 0.992;
        p.rot += p.vrot;
        if (elapsed > 2200) {
          p.alpha = Math.max(0, p.alpha - 0.025);
        }
        if (p.alpha > 0 && p.y < h + 30) {
          alive++;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          if (p.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
          }
          ctx.restore();
        }
      }
      if (alive > 0 && elapsed < 4200) {
        confettiAnimId = requestAnimationFrame(tick);
      } else {
        stopMedalConfetti();
      }
    }
    confettiAnimId = requestAnimationFrame(tick);
  }

  function updateMedalNavBadges() {
    const count = state.unseenMedals.size;
    $$('[data-medal-badge]').forEach((el) => {
      if (count > 0) {
        el.textContent = count > 9 ? '9+' : String(count);
        el.classList.remove('hidden');
      } else {
        el.textContent = '';
        el.classList.add('hidden');
      }
    });
  }

  function renderCelebrationStep() {
    const item = celebrationQueue[celebrationIndex];
    if (!item) return;

    const emojiEl = $('#medal-celebration-emoji');
    const titleEl = $('#medal-celebration-title');
    const descEl = $('#medal-celebration-desc');
    const queueEl = $('#medal-celebration-queue');
    const progTextEl = $('#medal-celebration-progress-text');
    const progFillEl = $('#medal-celebration-fill');
    const primaryBtn = $('#btn-medal-primary');

    if (emojiEl) {
      emojiEl.style.animation = 'none';
      void emojiEl.offsetWidth;
      emojiEl.style.animation = '';
      emojiEl.textContent = item.emoji;
    }
    if (titleEl) titleEl.textContent = item.title;
    if (descEl) descEl.textContent = item.desc;

    if (queueEl) {
      if (celebrationQueue.length > 1) {
        queueEl.textContent = `${celebrationIndex + 1} de ${celebrationQueue.length}`;
        queueEl.classList.remove('hidden');
      } else {
        queueEl.classList.add('hidden');
      }
    }

    const pct = Math.round((celebrationStats.unlocked / Math.max(1, celebrationStats.total)) * 100);
    if (progTextEl) {
      progTextEl.textContent = `Você desbloqueou ${celebrationStats.unlocked} de ${celebrationStats.total} conquistas!`;
    }
    if (progFillEl) {
      progFillEl.style.width = `${pct}%`;
    }

    if (primaryBtn) {
      const hasMore = celebrationIndex < celebrationQueue.length - 1;
      primaryBtn.textContent = hasMore
        ? `Próxima conquista (${celebrationIndex + 2}/${celebrationQueue.length}) →`
        : '🏆 Ver conquistas';
    }
  }

  function triggerMedalCelebration(newlyUnlocked, allItems) {
    if (!newlyUnlocked || !newlyUnlocked.length) return;
    newlyUnlocked.forEach((m) => {
      state.unseenMedals.add(m.id);
      state.recentMedals.add(m.id);
    });
    updateMedalNavBadges();

    celebrationQueue = newlyUnlocked;
    celebrationIndex = 0;
    celebrationStats = {
      unlocked: allItems.filter((a) => a.unlocked).length,
      total: allItems.length
    };

    renderCelebrationStep();
    openModal('modal-medal-celebration');
    playMedalFanfare();
    startMedalConfetti();
  }

  async function exportFile(content, filename, mimeType, label = 'Backup FaunaLog') {
    const plugins = window.Capacitor && window.Capacitor.Plugins;

    // 1. Android / iOS nativo via Capacitor (Filesystem + Share -> permite salvar local ou no Google Drive!)
    if (isNativeCapacitor() && plugins && plugins.Filesystem) {
      try {
        await plugins.Filesystem.writeFile({
          path: filename,
          data: content,
          directory: 'CACHE',
          encoding: 'utf8'
        });
        const uriResult = await plugins.Filesystem.getUri({
          path: filename,
          directory: 'CACHE'
        });

        if (plugins.Share && typeof plugins.Share.share === 'function') {
          await plugins.Share.share({
            title: label,
            text: `Arquivo de backup do FaunaLog (${filename})`,
            url: uriResult.uri,
            dialogTitle: 'Salvar ou enviar backup (Drive, Arquivos, WhatsApp...)'
          });
          return 'shared';
        }
      } catch (err) {
        // Se usuário cancelar o compartilhamento, não é erro; caso falhe, tenta salvar em Documents
        if (err && /cancel/i.test(String(err.message || err))) {
          return 'cancelled';
        }
        try {
          await plugins.Filesystem.writeFile({
            path: `FaunaLog/${filename}`,
            data: content,
            directory: 'DOCUMENTS',
            encoding: 'utf8',
            recursive: true
          });
          return 'documents';
        } catch (err2) {
          console.error('Erro ao salvar via Capacitor Filesystem:', err2);
        }
      }
    }

    // 2. Navegador Web / PWA (iPhone/iPad usa folha nativa de compartilhamento quando disponível!)
    const blob = new Blob([content], { type: mimeType });
    try {
      if (typeof File === 'function' && navigator.share && navigator.canShare) {
        const shareFile = new File([blob], filename, { type: mimeType });
        if (navigator.canShare({ files: [shareFile] })) {
          await navigator.share({
            title: label,
            text: `Arquivo de backup do FaunaLog (${filename})`,
            files: [shareFile]
          });
          return 'shared';
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  }

  /* ==================== TEMA & NAVEGAÇÃO ==================== */

  const THEME_META_COLORS = {
    light: '#1b5e43',
    safari: '#c45d2c',
    botanical: '#0d7a5f',
    dark: '#0b120f'
  };

  function applyTheme(themeName) {
    const valid = ['light', 'safari', 'botanical', 'dark'];
    const theme = valid.includes(themeName) ? themeName : 'light';

    if (theme === 'light') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
    localStorage.setItem('faunalog_theme', theme);

    $$('.theme-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeValue === theme);
    });

    const color = THEME_META_COLORS[theme] || '#1b5e43';
    $$('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', color));
  }

  function closeThemeMenu() {
    const menu = $('#theme-menu');
    const btn = $('#btn-theme');
    if (menu) menu.classList.add('hidden');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function initTheme() {
    const saved = localStorage.getItem('faunalog_theme') || 'light';
    applyTheme(saved);

    const btn = $('#btn-theme');
    const menu = $('#theme-menu');

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = menu.classList.contains('hidden');
      menu.classList.toggle('hidden', !willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
    });

    $$('.theme-option').forEach((opt) => {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        applyTheme(opt.dataset.themeValue);
        closeThemeMenu();
      });
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#theme-picker-wrap')) {
        closeThemeMenu();
      }
    });
  }

  function isNativeCapacitor() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  }

  const viewHistory = ['sightings'];
  const openModalStack = [];
  let suppressNextPopState = false;
  let lastBackExitTime = 0;

  function pushBrowserBackState() {
    if (isNativeCapacitor()) return;
    try {
      window.history.pushState({ faunalog: true, ts: Date.now() }, '');
    } catch {
      // Ignora em contextos restritos
    }
  }

  function popBrowserBackStateSilently() {
    if (isNativeCapacitor()) return;
    try {
      if (window.history.state && window.history.state.faunalog && !window.history.state.root) {
        suppressNextPopState = true;
        window.history.back();
      }
    } catch {
      suppressNextPopState = false;
    }
  }

  function switchView(viewName, options = {}) {
    if (state.bulk.sightingsMode || state.bulk.tripsMode) {
      exitBulkModes(false);
    }
    const prevView = state.view;
    state.view = viewName;
    $$('.nav-btn, .mobile-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    $$('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });

    if (!options.fromBack && !options.initial && viewName !== prevView) {
      viewHistory.push(viewName);
      if (viewHistory.length > 30) viewHistory.shift();
      pushBrowserBackState();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (viewName === 'sightings') renderSightingsView();
    if (viewName === 'trips') renderTripsView();
    if (viewName === 'map') renderMapView();
    if (viewName === 'stats') {
      if (state.unseenMedals.size > 0) {
        state.unseenMedals.clear();
        updateMedalNavBadges();
      }
      renderStatsView();
    } else if (prevView === 'stats' && state.recentMedals.size > 0) {
      state.recentMedals.clear();
    }
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const wasHidden = el.classList.contains('hidden');
    el.classList.remove('hidden');
    if (wasHidden) {
      const idx = openModalStack.indexOf(id);
      if (idx !== -1) openModalStack.splice(idx, 1);
      openModalStack.push(id);
      pushBrowserBackState();
    }
  }

  function closeModal(id, fromBack = false) {
    const el = document.getElementById(id);
    if (!el || el.classList.contains('hidden')) return;
    el.classList.add('hidden');
    if (id === 'modal-medal-celebration') {
      stopMedalConfetti();
    }
    const idx = openModalStack.indexOf(id);
    if (idx !== -1) openModalStack.splice(idx, 1);
    if (!fromBack) {
      popBrowserBackStateSilently();
    }
  }

  function closeLightbox(fromBack = false) {
    const lb = $('#photo-lightbox');
    if (!lb || lb.classList.contains('hidden')) return;
    lb.classList.add('hidden');
    if (!fromBack) {
      popBrowserBackStateSilently();
    }
  }

  function closeAllModals() {
    while (openModalStack.length > 0) {
      const id = openModalStack.pop();
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    }
    $$('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
    $('#photo-lightbox').classList.add('hidden');
  }

  function handleBackAction() {
    // 0. Fecha menu de temas, se aberto
    const themeMenu = $('#theme-menu');
    if (themeMenu && !themeMenu.classList.contains('hidden')) {
      closeThemeMenu();
      return true;
    }

    // 1. Fecha foto ampliada (lightbox)
    const lb = $('#photo-lightbox');
    if (lb && !lb.classList.contains('hidden')) {
      closeLightbox(true);
      return true;
    }

    // 2. Fecha modal mais recente
    if (openModalStack.length > 0) {
      const topId = openModalStack[openModalStack.length - 1];
      closeModal(topId, true);
      return true;
    }
    const visibleModal = $$('.modal-backdrop:not(.hidden)').pop();
    if (visibleModal) {
      visibleModal.classList.add('hidden');
      return true;
    }

    // 3. Recolhe painel de filtros mobile, se estiver aberto
    const filtersPanel = $('#toolbar-filters-panel');
    const toggleFiltersBtn = $('#btn-toggle-filters');
    if (filtersPanel && filtersPanel.classList.contains('open')) {
      filtersPanel.classList.remove('open');
      if (toggleFiltersBtn) {
        toggleFiltersBtn.classList.remove('open');
        toggleFiltersBtn.setAttribute('aria-expanded', 'false');
      }
      return true;
    }

    // 3.5. Sai do modo de seleção múltipla, se estiver ativo
    if (state.bulk.sightingsMode || state.bulk.tripsMode) {
      exitBulkModes(true);
      return true;
    }

    // 4. Volta para a aba/página anterior visitada
    if (viewHistory.length > 1) {
      viewHistory.pop();
      const prevView = viewHistory[viewHistory.length - 1];
      switchView(prevView, { fromBack: true });
      return true;
    }

    // 5. Se estiver fora da aba inicial, volta para ela
    if (state.view !== 'sightings') {
      viewHistory[0] = 'sightings';
      switchView('sightings', { fromBack: true });
      return true;
    }

    return false;
  }

  function initBackNavigation() {
    // Histórico do navegador (Windows: botão Voltar, Alt+Seta Esquerda, botão lateral do mouse; PWA Android: gesto voltar)
    if (!isNativeCapacitor()) {
      try {
        window.history.replaceState({ faunalog: true, root: true }, '');
      } catch {
        // Ignora em contextos restritos
      }

      window.addEventListener('popstate', () => {
        if (suppressNextPopState) {
          suppressNextPopState = false;
          return;
        }
        handleBackAction();
      });
    }

    // Suporte ao botão/gesto Voltar nativo no Android (Capacitor @capacitor/app)
    const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (capApp && typeof capApp.addListener === 'function') {
      capApp.addListener('backButton', () => {
        const handled = handleBackAction();
        if (!handled) {
          const now = Date.now();
          if (now - lastBackExitTime < 2000) {
            capApp.exitApp();
          } else {
            lastBackExitTime = now;
            showToast('Toque em voltar novamente para sair');
          }
        }
      });
    }
  }

  /* ==================== CARREGAMENTO DE DADOS ==================== */

  async function reloadData() {
    const [sightings, trips] = await Promise.all([
      DB.getAllSightings(),
      DB.getAllTrips()
    ]);
    state.sightings = sightings;
    state.trips = trips.sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));

    populateDynamicSelects();
    renderKPIs();

    if (state.view === 'sightings') renderSightingsView();
    if (state.view === 'trips') renderTripsView();
    if (state.view === 'map') renderMapView();
    if (state.view === 'stats') renderStatsView();
  }

  function populateDynamicSelects() {
    // Filtro de viagens na galeria & mapa & formulário
    const tripOpts = state.trips
      .map((t) => `<option value="${escapeHTML(t.id)}">${escapeHTML(t.name)}</option>`)
      .join('');

    const filterTrip = $('#filter-trip');
    const prevTrip = filterTrip.value;
    filterTrip.innerHTML = `<option value="all">Todos os álbuns</option>${tripOpts}`;
    if (state.trips.some((t) => t.id === prevTrip)) filterTrip.value = prevTrip;
    else filterTrip.value = state.filters.tripId || 'all';

    const mapTrip = $('#map-filter-trip');
    const prevMapTrip = mapTrip.value;
    mapTrip.innerHTML = `<option value="all">Todos os álbuns</option>${tripOpts}`;
    if (state.trips.some((t) => t.id === prevMapTrip)) mapTrip.value = prevMapTrip;

    const fieldTrip = $('#field-trip');
    fieldTrip.innerHTML = `<option value="">Sem álbum (só contexto)</option>${tripOpts}`;

    // Categorias no mapa & formulário
    const catOpts = Meta.categories
      .map((c) => `<option value="${c.id}">${c.emoji} ${c.label}</option>`)
      .join('');

    const mapCat = $('#map-filter-category');
    const prevMapCat = mapCat.value;
    mapCat.innerHTML = `<option value="all">Todas as categorias</option>${catOpts}`;
    if (prevMapCat) mapCat.value = prevMapCat;

    const fieldCat = $('#field-category');
    if (!fieldCat.options.length) {
      fieldCat.innerHTML = catOpts;
    }
  }

  function renderKPIs() {
    const uniqueSpecies = new Set(state.sightings.map(normalizeSpeciesKey)).size;
    const rareCount = state.sightings.filter(
      (s) => s.rarity === 'raro' || s.rarity === 'epico'
    ).length;

    $('#kpi-total').textContent = state.sightings.length;
    $('#kpi-species').textContent = uniqueSpecies;
    $('#kpi-trips').textContent = state.trips.length;
    $('#kpi-rare').textContent = rareCount;
  }

  /* ==================== VIEW: AVISTAMENTOS ==================== */

  function getFilteredSightings() {
    const f = state.filters;
    const q = f.search.trim().toLowerCase();

    let list = state.sightings.filter((s) => {
      const ctx = s.context || (s.tripId ? 'viagem' : 'outro');
      if (f.category !== 'all' && s.category !== f.category) return false;
      if (f.context !== 'all' && ctx !== f.context) return false;
      if (f.tripId !== 'all' && s.tripId !== f.tripId) return false;
      if (f.rarity !== 'all' && s.rarity !== f.rarity) return false;
      if (f.favoritesOnly && !s.favorite) return false;

      if (q) {
        const tripName = getTripById(s.tripId)?.name || '';
        const ctxLabel = Meta.getContext(ctx).label;
        const haystack = [
          s.name,
          s.scientificName,
          s.location,
          s.country,
          s.habitat,
          s.behavior,
          s.notes,
          tripName,
          ctxLabel
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (f.sort === 'date-desc') return (b.date || '').localeCompare(a.date || '');
      if (f.sort === 'date-asc') return (a.date || '').localeCompare(b.date || '');
      if (f.sort === 'name-asc') return (a.name || '').localeCompare(b.name || '', 'pt-BR');
      if (f.sort === 'rarity-desc') {
        const ra = Meta.rarities[a.rarity]?.rank || 0;
        const rb = Meta.rarities[b.rarity]?.rank || 0;
        return rb - ra || (b.date || '').localeCompare(a.date || '');
      }
      return 0;
    });

    return list;
  }

  function hasActiveFilters() {
    const f = state.filters;
    return (
      f.search.trim() !== '' ||
      f.category !== 'all' ||
      f.context !== 'all' ||
      f.tripId !== 'all' ||
      f.rarity !== 'all' ||
      f.favoritesOnly
    );
  }

  function renderCategoryChips() {
    const container = $('#category-chips');
    const counts = {};
    state.sightings.forEach((s) => {
      counts[s.category] = (counts[s.category] || 0) + 1;
    });

    const allActive = state.filters.category === 'all' ? 'active' : '';
    let html = `
      <button class="cat-chip ${allActive}" data-category="all">
        🌍 Todos <span class="chip-count">${state.sightings.length}</span>
      </button>
    `;

    Meta.categories.forEach((c) => {
      const active = state.filters.category === c.id ? 'active' : '';
      html += `
        <button class="cat-chip ${active}" data-category="${c.id}">
          ${c.emoji} ${c.label} <span class="chip-count">${counts[c.id] || 0}</span>
        </button>
      `;
    });

    container.innerHTML = html;
    container.querySelectorAll('.cat-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filters.category = btn.dataset.category;
        renderSightingsView();
      });
    });
  }

  function updateFilterToggleBadge() {
    const f = state.filters;
    let activeCount = 0;
    if (f.context !== 'all') activeCount++;
    if (f.tripId !== 'all') activeCount++;
    if (f.rarity !== 'all') activeCount++;
    if (f.favoritesOnly) activeCount++;
    if (f.sort !== 'date-desc') activeCount++;

    const btn = $('#btn-toggle-filters');
    const badge = $('#filter-active-count');
    if (btn && badge) {
      btn.classList.toggle('has-active', activeCount > 0);
      badge.textContent = activeCount;
      badge.classList.toggle('hidden', activeCount === 0);
    }
  }

  function renderSightingsView() {
    renderCategoryChips();
    updateFilterToggleBadge();

    const filtered = getFilteredSightings();
    const activeFilter = hasActiveFilters();

    $('#results-count').textContent =
      filtered.length === 1
        ? 'Mostrando 1 avistamento'
        : `Mostrando ${filtered.length} avistamentos`;
    $('#btn-clear-filters').classList.toggle('hidden', !activeFilter);

    const container = $('#sightings-container');
    container.className = state.layout === 'list' ? 'sightings-list' : 'sightings-grid';

    const empty = $('#empty-state');
    const selectBtn = $('#btn-select-sightings');
    if (selectBtn) {
      selectBtn.classList.toggle('hidden', filtered.length === 0 || state.bulk.sightingsMode);
    }
    updateBulkSightingsBar(filtered);

    if (filtered.length === 0) {
      container.innerHTML = '';
      empty.classList.remove('hidden');
      $('#btn-empty-clear').classList.toggle('hidden', !activeFilter);
      $('#empty-state-msg').textContent = activeFilter
        ? 'Nenhum registro corresponde aos filtros atuais. Tente limpar ou ajustar sua busca.'
        : 'Seu diário de fauna ainda está vazio. Registre o primeiro animal visto no seu dia a dia ou em viagem!';
      return;
    }

    empty.classList.add('hidden');

    container.innerHTML = filtered
      .map((s) => {
        const cat = Meta.getCategory(s.category);
        const rarity = Meta.rarities[s.rarity] || Meta.rarities.comum;
        const trip = getTripById(s.tripId);
        const ctx = Meta.getContext(s.context || (trip ? 'viagem' : 'outro'));
        const albumType = trip ? Meta.getAlbumType(trip.type || 'viagem') : null;
        const photo = s.photos && s.photos.length > 0 ? s.photos[0] : null;
        const iucn = s.conservation || 'NE';
        const inSelect = state.bulk.sightingsMode;
        const isSel = inSelect && state.bulk.selectedSightings.has(s.id);

        return `
          <article class="sighting-card ${photo ? 'has-photo' : ''} ${inSelect ? 'select-mode' : ''} ${isSel ? 'is-selected' : ''}" data-id="${escapeHTML(s.id)}">
            <div class="card-media">
              ${inSelect ? `<div class="select-check-badge">${isSel ? '✓' : ''}</div>` : ''}
              ${
                photo
                  ? `<img src="${photo}" alt="${escapeHTML(s.name)}" loading="lazy" />`
                  : `<div class="card-placeholder">
                       <div class="placeholder-emoji">${cat.emoji}</div>
                       <span>Sem foto anexada</span>
                     </div>`
              }
              <div class="card-badges-top">
                <div class="badge-group">
                  <span class="pill pill-category">${cat.emoji} ${cat.label}</span>
                  <span class="pill pill-rarity-${escapeHTML(s.rarity || 'comum')}">${rarity.label}</span>
                </div>
                <button class="fav-btn ${s.favorite ? 'active' : ''}" data-fav-id="${escapeHTML(s.id)}" title="${s.favorite ? 'Remover dos favoritos' : 'Favoritar'}">
                  ${s.favorite ? '♥' : '♡'}
                </button>
              </div>
              ${
                photo
                  ? `<div class="card-photo-overlay">
                       <div>
                         <h3 class="card-title">${escapeHTML(s.name)}</h3>
                         ${s.scientificName ? `<p class="card-scientific">${escapeHTML(s.scientificName)}</p>` : ''}
                       </div>
                       ${
                         iucn !== 'NE'
                           ? `<span class="pill-iucn iucn-${escapeHTML(iucn)}" title="${escapeHTML(Meta.conservation[iucn] || iucn)}">${escapeHTML(iucn)}</span>`
                           : ''
                       }
                     </div>`
                  : ''
              }
              ${
                s.photos && s.photos.length > 1
                  ? `<span class="photo-count-badge">📷 ${s.photos.length}</span>`
                  : ''
              }
            </div>

            <div class="card-body">
              <div class="card-title-row card-title-row-body">
                <div>
                  <h3 class="card-title">${escapeHTML(s.name)}</h3>
                  ${
                    s.scientificName
                      ? `<p class="card-scientific">${escapeHTML(s.scientificName)}</p>`
                      : ''
                  }
                </div>
                ${
                  iucn !== 'NE'
                    ? `<span class="pill-iucn iucn-${escapeHTML(iucn)}" title="${escapeHTML(Meta.conservation[iucn] || iucn)}">${escapeHTML(iucn)}</span>`
                    : ''
                }
              </div>

              <div class="card-meta">
                <div class="card-meta-row">
                  <span>📍</span>
                  <span class="truncate">${escapeHTML(s.location)}${s.country ? ` · ${escapeHTML(s.country)}` : ''}</span>
                </div>
                ${
                  s.habitat
                    ? `<div class="card-meta-row"><span>🌿</span><span class="truncate">${escapeHTML(s.habitat)}${s.count > 1 ? ` · ${s.count} indivíduos` : ''}</span></div>`
                    : ''
                }
              </div>

              ${s.notes ? `<p class="card-notes-preview">${escapeHTML(s.notes)}</p>` : ''}

              <div class="card-footer">
                ${
                  trip
                    ? `<span class="trip-tag">${albumType.emoji} ${escapeHTML(trip.name)}</span>`
                    : `<span class="trip-tag context-tag">${ctx.emoji} ${escapeHTML(ctx.short)}</span>`
                }
                <span class="card-date">${formatDateBR(s.date)}</span>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    // Eventos dos cards
    container.querySelectorAll('.sighting-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (state.bulk.sightingsMode) {
          e.preventDefault();
          e.stopPropagation();
          const id = card.dataset.id;
          if (state.bulk.selectedSightings.has(id)) state.bulk.selectedSightings.delete(id);
          else state.bulk.selectedSightings.add(id);
          renderSightingsView();
          return;
        }
        const favBtn = e.target.closest('.fav-btn');
        if (favBtn) {
          e.stopPropagation();
          toggleFavorite(favBtn.dataset.favId);
          return;
        }
        openDetailModal(card.dataset.id);
      });
    });
  }

  async function toggleFavorite(id) {
    const item = state.sightings.find((s) => s.id === id);
    if (!item) return;
    item.favorite = !item.favorite;
    await DB.saveSighting(item);
    renderSightingsView();
    showToast(item.favorite ? 'Adicionado aos favoritos ♥' : 'Removido dos favoritos');
  }

  function clearFilters() {
    state.filters = {
      search: '',
      category: 'all',
      context: 'all',
      tripId: 'all',
      rarity: 'all',
      favoritesOnly: false,
      sort: 'date-desc'
    };
    $('#search-input').value = '';
    $('#filter-context').value = 'all';
    $('#filter-trip').value = 'all';
    $('#filter-rarity').value = 'all';
    $('#sort-select').value = 'date-desc';
    $('#filter-favorites').classList.remove('active');
    renderSightingsView();
  }

  /* ==================== MODAL: DETALHES ==================== */

  function openDetailModal(id) {
    const s = state.sightings.find((x) => x.id === id);
    if (!s) return;

    const cat = Meta.getCategory(s.category);
    const rarity = Meta.rarities[s.rarity] || Meta.rarities.comum;
    const trip = getTripById(s.tripId);
    const ctx = Meta.getContext(s.context || (trip ? 'viagem' : 'outro'));
    const photos = s.photos && s.photos.length ? s.photos : [];
    const hasCoords = typeof s.lat === 'number' && !isNaN(s.lat) && typeof s.lng === 'number' && !isNaN(s.lng);

    const content = $('#detail-content');
    content.innerHTML = `
      <div class="detail-scroll">
        ${
          photos.length
            ? `<div class="detail-hero">
                 <img id="detail-main-photo" src="${photos[0]}" alt="${escapeHTML(s.name)}" title="Clique para ampliar" />
               </div>
               ${
                 photos.length > 1
                   ? `<div class="detail-thumbs">
                        ${photos
                          .map(
                            (p, idx) =>
                              `<img class="detail-thumb ${idx === 0 ? 'active' : ''}" src="${p}" data-idx="${idx}" alt="Foto ${idx + 1}" />`
                          )
                          .join('')}
                      </div>`
                   : ''
               }`
            : ''
        }

        <div class="detail-body">
          <div class="detail-top">
            <div>
              <h2 class="detail-title" id="detail-title">${escapeHTML(s.name)}</h2>
              ${s.scientificName ? `<div class="detail-sci">${escapeHTML(s.scientificName)}</div>` : ''}
            </div>
            <button class="btn btn-secondary btn-sm" id="detail-fav-btn">
              ${s.favorite ? '♥ Favorito' : '♡ Favoritar'}
            </button>
          </div>

          <div class="detail-badges">
            <span class="pill pill-category">${cat.emoji} ${cat.label}</span>
            <span class="pill pill-rarity-${escapeHTML(s.rarity || 'comum')}">Raridade: ${rarity.label}</span>
            <span class="pill-iucn iucn-${escapeHTML(s.conservation || 'NE')}">${escapeHTML(Meta.conservation[s.conservation || 'NE'] || s.conservation)}</span>
          </div>

          <div class="detail-specs">
            <div class="spec-item">
              <span class="spec-label">Data &amp; Horário</span>
              <span class="spec-value">${formatDateBR(s.date)}${s.time ? ` às ${escapeHTML(s.time)}` : ''}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Local</span>
              <span class="spec-value">${escapeHTML(s.location)}${s.country ? ` (${escapeHTML(s.country)})` : ''}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Contexto</span>
              <span class="spec-value">${ctx.emoji} ${escapeHTML(ctx.label)}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Álbum</span>
              <span class="spec-value">${trip ? escapeHTML(trip.name) : 'Sem álbum'}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Indivíduos</span>
              <span class="spec-value">${s.count || 1}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Habitat</span>
              <span class="spec-value">${escapeHTML(s.habitat || 'Não informado')}</span>
            </div>
            <div class="spec-item">
              <span class="spec-label">Comportamento</span>
              <span class="spec-value">${escapeHTML(s.behavior || 'Não informado')}</span>
            </div>
            ${
              hasCoords
                ? `<div class="spec-item">
                     <span class="spec-label">Coordenadas GPS</span>
                     <span class="spec-value" style="font-family:var(--font-mono);font-size:0.82rem">${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}</span>
                   </div>`
                : ''
            }
          </div>

          ${
            s.notes
              ? `<div class="detail-notes">${escapeHTML(s.notes)}</div>`
              : ''
          }

          <div id="detail-wiki-box" class="wiki-summary-box hidden"></div>

          <div class="detail-actions">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-secondary btn-sm" id="detail-wiki-btn">📖 Saiba mais</button>
              ${
                hasCoords
                  ? `<button class="btn btn-secondary btn-sm" id="detail-goto-map">🗺️ Ver no Mapa</button>`
                  : ''
              }
              <button class="btn btn-primary btn-sm" id="detail-edit-btn">✏️ Editar</button>
            </div>
            <button class="btn btn-danger-outline btn-sm" id="detail-delete-btn">Excluir</button>
          </div>
        </div>
      </div>
    `;

    // Miniaturas & Lightbox
    const mainPhoto = $('#detail-main-photo');
    if (mainPhoto) {
      mainPhoto.addEventListener('click', () => {
        openLightbox(mainPhoto.src, `${s.name} — ${s.location} (${formatDateBR(s.date)})`);
      });
    }
    content.querySelectorAll('.detail-thumb').forEach((thumb) => {
      thumb.addEventListener('click', () => {
        const idx = Number(thumb.dataset.idx);
        if (mainPhoto && photos[idx]) mainPhoto.src = photos[idx];
        content.querySelectorAll('.detail-thumb').forEach((t) => t.classList.remove('active'));
        thumb.classList.add('active');
      });
    });

    $('#detail-fav-btn').addEventListener('click', async () => {
      await toggleFavorite(s.id);
      openDetailModal(s.id);
    });

    const wikiBtn = $('#detail-wiki-btn');
    const wikiBox = $('#detail-wiki-box');
    if (wikiBtn && wikiBox && Species) {
      wikiBtn.addEventListener('click', async () => {
        if (!wikiBox.classList.contains('hidden') && wikiBox.dataset.loaded === '1') {
          wikiBox.classList.add('hidden');
          return;
        }
        if (!navigator.onLine) {
          showToast('Conecte-se à internet para ler o resumo da Wikipédia.');
          return;
        }
        wikiBox.classList.remove('hidden');
        wikiBox.innerHTML = `<p style="margin:0;color:var(--text-muted)">🔎 Buscando ficha educativa na Wikipédia...</p>`;
        const info = await Species.getWikiSummary(s.scientificName, s.name);
        if (info) {
          wikiBox.dataset.loaded = '1';
          wikiBox.innerHTML = `
            <h4>📖 ${escapeHTML(info.title)}</h4>
            <p>${escapeHTML(info.extract)}</p>
            <a href="${escapeHTML(info.url)}" target="_blank" rel="noopener noreferrer">Ler artigo completo na Wikipédia ↗</a>
          `;
        } else {
          wikiBox.innerHTML = `<p style="margin:0;color:var(--text-muted)">Não encontramos um artigo em português para esta espécie na Wikipédia. Tente conferir o nome científico!</p>`;
        }
      });
    }

    const gotoMap = $('#detail-goto-map');
    if (gotoMap) {
      gotoMap.addEventListener('click', () => {
        closeModal('modal-detail');
        state.mapFilters = { tripId: 'all', category: 'all' };
        $('#map-filter-trip').value = 'all';
        $('#map-filter-category').value = 'all';
        switchView('map');
        setTimeout(() => MapCtrl.focusSighting(s.id), 220);
      });
    }

    $('#detail-edit-btn').addEventListener('click', () => {
      closeModal('modal-detail');
      openSightingForm(s);
    });

    $('#detail-delete-btn').addEventListener('click', async () => {
      if (confirm(`Deseja realmente excluir o avistamento de "${s.name}"?`)) {
        await DB.deleteSighting(s.id);
        closeModal('modal-detail');
        await reloadData();
        showToast('Avistamento excluído.');
      }
    });

    openModal('modal-detail');
  }

  function openLightbox(src, caption) {
    const lb = $('#photo-lightbox');
    const wasHidden = lb.classList.contains('hidden');
    $('#lightbox-img').src = src;
    $('#lightbox-caption').textContent = caption || '';
    lb.classList.remove('hidden');
    if (wasHidden) {
      pushBrowserBackState();
    }
  }

  /* ==================== MODAL: FORMULÁRIO DE AVISTAMENTO ==================== */

  function renderFormPhotoPreviews() {
    const strip = $('#photo-preview-strip');
    strip.innerHTML = state.formPhotos
      .map(
        (src, i) => `
          <div class="preview-item">
            <img src="${src}" alt="Prévia ${i + 1}" />
            <button type="button" class="preview-remove" data-remove-idx="${i}" title="Remover foto">&times;</button>
          </div>
        `
      )
      .join('');

    strip.querySelectorAll('.preview-remove').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.removeIdx);
        state.formPhotos.splice(idx, 1);
        renderFormPhotoPreviews();
      });
    });

    syncPhotoAIPanel();
  }

  function syncPhotoAIPanel() {
    const panel = $('#photo-ai-panel');
    const results = $('#photo-ai-results');
    if (!panel) return;
    const hasPhotos = state.formPhotos.length > 0;
    panel.classList.toggle('hidden', !hasPhotos);
    if (!hasPhotos && results) {
      results.classList.add('hidden');
      results.innerHTML = '';
    }
  }

  async function handlePhotoFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;

    const hadPhotos = state.formPhotos.length > 0;
    for (const file of files) {
      try {
        const compressed = await DB.compressImage(file);
        state.formPhotos.push(compressed);
      } catch (err) {
        console.error(err);
        showToast('Não foi possível processar uma das imagens.');
      }
    }
    renderFormPhotoPreviews();

    if (!hadPhotos && state.formPhotos.length > 0 && Species && Species.isPhotoAIReady()) {
      const cfg = Species.getAIConfig();
      if (cfg.autoIdentify && !$('#field-name').value.trim()) {
        runPhotoIdentification();
      }
    }
  }

  function setFormContext(contextId) {
    const val = contextId || 'casa';
    $('#field-context').value = val;
    $$('#context-selector .context-pill').forEach((btn) => {
      const active = btn.dataset.context === val;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }

  function openSightingForm(existing = null, prefillTripId = null) {
    $('#sighting-form').reset();
    populateDynamicSelects();

    const today = new Date().toISOString().slice(0, 10);

    if (existing) {
      $('#form-modal-title').textContent = 'Editar Avistamento';
      $('#field-id').value = existing.id;
      $('#field-name').value = existing.name || '';
      $('#field-scientific').value = existing.scientificName || '';
      $('#field-category').value = existing.category || 'mamifero';
      $('#field-rarity').value = existing.rarity || 'comum';
      $('#field-conservation').value = existing.conservation || 'NE';
      $('#field-trip').value = existing.tripId || '';
      $('#field-date').value = existing.date || today;
      $('#field-time').value = existing.time || '';
      $('#field-location').value = existing.location || '';
      $('#field-country').value = existing.country || '';
      $('#field-lat').value = existing.lat ?? '';
      $('#field-lng').value = existing.lng ?? '';
      $('#field-count').value = existing.count || 1;
      $('#field-habitat').value = existing.habitat || '';
      $('#field-behavior').value = existing.behavior || '';
      $('#field-notes').value = existing.notes || '';
      $('#field-favorite').checked = !!existing.favorite;
      setFormContext(existing.context || (existing.tripId ? 'viagem' : 'casa'));
      state.formPhotos = Array.isArray(existing.photos) ? [...existing.photos] : [];
    } else {
      $('#form-modal-title').textContent = 'Novo Avistamento';
      $('#field-id').value = '';
      $('#field-date').value = today;
      $('#field-country').value = 'Brasil';
      $('#field-count').value = 1;
      $('#field-trip').value = prefillTripId || '';
      const prefillAlbum = prefillTripId ? getTripById(prefillTripId) : null;
      const typeToCtx = { cotidiano: 'casa', parque: 'parque', trilha: 'trilha', viagem: 'viagem', tema: 'outro' };
      setFormContext(prefillAlbum ? (typeToCtx[prefillAlbum.type] || 'viagem') : 'casa');
      state.formPhotos = [];
    }

    renderFormPhotoPreviews();
    const aiRes = $('#photo-ai-results');
    if (aiRes) {
      aiRes.classList.add('hidden');
      aiRes.innerHTML = '';
    }
    openModal('modal-sighting-form');

    const initLat = parseFloat($('#field-lat').value);
    const initLng = parseFloat($('#field-lng').value);
    const pickerEl = $('#picker-map-container');
    setTimeout(() => {
      MapCtrl.initPicker(pickerEl, initLat, initLng, (lat, lng) => {
        $('#field-lat').value = lat;
        $('#field-lng').value = lng;
      });
    }, 60);
  }

  async function saveSightingFromForm(e) {
    e.preventDefault();

    const id = $('#field-id').value.trim();
    const existing = id ? state.sightings.find((s) => s.id === id) : null;

    const latVal = parseFloat($('#field-lat').value);
    const lngVal = parseFloat($('#field-lng').value);
    const prevUnlockedIds = new Set(
      Meta.evaluateAchievements(state.sightings, state.trips)
        .filter((a) => a.unlocked)
        .map((a) => a.id)
    );

    const payload = {
      ...(existing || {}),
      id: id || undefined,
      name: $('#field-name').value.trim(),
      scientificName: $('#field-scientific').value.trim(),
      category: $('#field-category').value,
      context: $('#field-context').value || 'casa',
      rarity: $('#field-rarity').value,
      conservation: $('#field-conservation').value,
      tripId: $('#field-trip').value || '',
      date: $('#field-date').value,
      time: $('#field-time').value,
      location: $('#field-location').value.trim(),
      country: $('#field-country').value.trim(),
      lat: !isNaN(latVal) ? latVal : null,
      lng: !isNaN(lngVal) ? lngVal : null,
      count: Math.max(1, parseInt($('#field-count').value, 10) || 1),
      habitat: $('#field-habitat').value.trim(),
      behavior: $('#field-behavior').value.trim(),
      notes: $('#field-notes').value.trim(),
      favorite: $('#field-favorite').checked,
      photos: [...state.formPhotos]
    };

    await DB.saveSighting(payload);
    closeModal('modal-sighting-form');
    await reloadData();
    const allAchievements = Meta.evaluateAchievements(state.sightings, state.trips);
    const newlyUnlocked = allAchievements.filter((a) => a.unlocked && !prevUnlockedIds.has(a.id));
    if (newlyUnlocked.length > 0) {
      setTimeout(() => triggerMedalCelebration(newlyUnlocked, allAchievements), 160);
    } else {
      showToast(id ? 'Avistamento atualizado!' : 'Avistamento registrado com sucesso!', 'success');
    }
  }

  /* ==================== VIEW: ÁLBUNS & COLEÇÕES ==================== */

  function renderTripsView() {
    const grid = $('#trips-grid');
    const selectTripsBtn = $('#btn-select-trips');
    if (selectTripsBtn) {
      selectTripsBtn.classList.toggle('hidden', state.trips.length === 0 || state.bulk.tripsMode);
    }
    updateBulkTripsBar();

    if (!state.trips.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <div class="empty-illustration">📚</div>
          <h3>Nenhum álbum criado</h3>
          <p>Crie álbuns para organizar seus encontros — pode ser o quintal de casa, um parque, trilhas ou uma viagem.</p>
          <button class="btn btn-primary" id="btn-empty-new-trip">+ Criar Primeiro Álbum</button>
        </div>
      `;
      $('#btn-empty-new-trip').addEventListener('click', () => openTripForm());
      return;
    }

    grid.innerHTML = state.trips
      .map((trip) => {
        const tripSightings = state.sightings.filter((s) => s.tripId === trip.id);
        const speciesCount = new Set(tripSightings.map(normalizeSpeciesKey)).size;
        const albumType = Meta.getAlbumType(trip.type || 'viagem');
        const photos = tripSightings
          .flatMap((s) => s.photos || [])
          .slice(0, 3);

        const mosaicClass =
          photos.length === 1 ? 'mosaic-1' : photos.length === 2 ? 'mosaic-2' : '';

        const dateRange =
          trip.startDate || trip.endDate
            ? `${formatDateBR(trip.startDate)} – ${formatDateBR(trip.endDate)}`
            : 'Álbum contínuo';

        const inSelect = state.bulk.tripsMode;
        const isSel = inSelect && state.bulk.selectedTrips.has(trip.id);

        return `
          <article class="trip-card ${inSelect ? 'select-mode' : ''} ${isSel ? 'is-selected' : ''}" data-trip-card-id="${escapeHTML(trip.id)}">
            <div class="trip-mosaic ${mosaicClass}">
              ${inSelect ? `<div class="select-check-badge">${isSel ? '✓' : ''}</div>` : ''}
              ${
                photos.length
                  ? photos.map((p) => `<img src="${p}" alt="${escapeHTML(trip.name)}" loading="lazy" />`).join('')
                  : `<div class="trip-mosaic-empty"><span>${albumType.emoji}</span><span>Sem fotos neste álbum</span></div>`
              }
              <span class="trip-biome-pill">${albumType.emoji} ${escapeHTML(trip.biome || albumType.label)}</span>
            </div>

            <div class="trip-card-body">
              <h3 class="trip-card-title">${escapeHTML(trip.name)}</h3>
              <div class="trip-card-sub">
                ${trip.destination ? `<span>📍 ${escapeHTML(trip.destination)}</span>` : ''}
                <span>📅 ${dateRange}</span>
              </div>
              ${trip.description ? `<p class="trip-desc">${escapeHTML(trip.description)}</p>` : ''}

              <div class="trip-stats-row">
                <span>🐾 ${tripSightings.length} avistamento(s)</span>
                <span>🧬 ${speciesCount} espécie(s)</span>
              </div>

              <div class="trip-actions">
                <div>
                  <button class="btn btn-primary btn-xs" data-trip-view="${escapeHTML(trip.id)}">🐾 Ver animais</button>
                  <button class="btn btn-secondary btn-xs" data-trip-add="${escapeHTML(trip.id)}">+ Registrar</button>
                </div>
                <div>
                  <button class="btn btn-ghost btn-xs" data-trip-edit="${escapeHTML(trip.id)}">✏️ Editar</button>
                  <button class="btn btn-ghost btn-xs" data-trip-delete="${escapeHTML(trip.id)}" style="color:var(--danger)">🗑️ Excluir</button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    if (state.bulk.tripsMode) {
      grid.querySelectorAll('.trip-card').forEach((card) => {
        card.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const id = card.dataset.tripCardId;
          if (state.bulk.selectedTrips.has(id)) state.bulk.selectedTrips.delete(id);
          else state.bulk.selectedTrips.add(id);
          renderTripsView();
        });
      });
      return;
    }

    grid.querySelectorAll('[data-trip-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filters.tripId = btn.dataset.tripView;
        $('#filter-trip').value = btn.dataset.tripView;
        switchView('sightings');
      });
    });

    grid.querySelectorAll('[data-trip-add]').forEach((btn) => {
      btn.addEventListener('click', () => openSightingForm(null, btn.dataset.tripAdd));
    });

    grid.querySelectorAll('[data-trip-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const trip = getTripById(btn.dataset.tripEdit);
        if (trip) openTripForm(trip);
      });
    });

    grid.querySelectorAll('[data-trip-delete]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const trip = getTripById(btn.dataset.tripDelete);
        if (!trip) return;
        if (confirm(`Excluir o álbum "${trip.name}"? (Os avistamentos vinculados serão mantidos normalmente.)`)) {
          for (const s of state.sightings) {
            if (s.tripId === trip.id) {
              s.tripId = '';
              await DB.saveSighting(s);
            }
          }
          await DB.deleteTrip(trip.id);
          await reloadData();
          showToast('Álbum excluído.');
        }
      });
    });
  }

  function openTripForm(existing = null) {
    $('#trip-form').reset();
    if (existing) {
      $('#trip-modal-title').textContent = 'Editar Álbum';
      $('#trip-id').value = existing.id;
      $('#trip-name').value = existing.name || '';
      $('#trip-type').value = existing.type || 'viagem';
      $('#trip-destination').value = existing.destination || '';
      $('#trip-biome').value = existing.biome || '';
      $('#trip-start').value = existing.startDate || '';
      $('#trip-end').value = existing.endDate || '';
      $('#trip-description').value = existing.description || '';
    } else {
      $('#trip-modal-title').textContent = 'Novo Álbum';
      $('#trip-id').value = '';
      $('#trip-type').value = 'cotidiano';
    }
    openModal('modal-trip-form');
  }

  async function saveTripFromForm(e) {
    e.preventDefault();
    const id = $('#trip-id').value.trim();
    const prevUnlockedIds = new Set(
      Meta.evaluateAchievements(state.sightings, state.trips)
        .filter((a) => a.unlocked)
        .map((a) => a.id)
    );
    const payload = {
      id: id || undefined,
      name: $('#trip-name').value.trim(),
      type: $('#trip-type').value || 'cotidiano',
      destination: $('#trip-destination').value.trim(),
      biome: $('#trip-biome').value.trim(),
      startDate: $('#trip-start').value,
      endDate: $('#trip-end').value,
      description: $('#trip-description').value.trim()
    };
    await DB.saveTrip(payload);
    closeModal('modal-trip-form');
    await reloadData();
    const allAchievements = Meta.evaluateAchievements(state.sightings, state.trips);
    const newlyUnlocked = allAchievements.filter((a) => a.unlocked && !prevUnlockedIds.has(a.id));
    if (newlyUnlocked.length > 0) {
      setTimeout(() => triggerMedalCelebration(newlyUnlocked, allAchievements), 160);
    } else {
      showToast(id ? 'Álbum atualizado!' : 'Álbum criado com sucesso!', 'success');
    }
  }

  /* ==================== VIEW: MAPA ==================== */

  function renderMapView() {
    const tf = state.mapFilters.tripId;
    const cf = state.mapFilters.category;

    const located = state.sightings.filter((s) => {
      const hasCoords = typeof s.lat === 'number' && !isNaN(s.lat) && typeof s.lng === 'number' && !isNaN(s.lng);
      if (!hasCoords) return false;
      if (tf !== 'all' && s.tripId !== tf) return false;
      if (cf !== 'all' && s.category !== cf) return false;
      return true;
    });

    $('#map-pin-count').textContent = located.length;
    $('#map-subtitle').textContent = `${located.length} avistamento(s) com coordenadas GPS exibidos no mapa.`;

    MapCtrl.renderMainMap($('#main-map-container'), located, (id) => openDetailModal(id));

    const listEl = $('#map-pin-list');
    if (!located.length) {
      listEl.innerHTML = `<p style="padding:16px;font-size:0.85rem;color:var(--text-muted);text-align:center">Nenhum avistamento com coordenadas para este filtro. Adicione latitude/longitude ao editar ou criar um registro.</p>`;
      return;
    }

    listEl.innerHTML = located
      .map((s) => {
        const cat = Meta.getCategory(s.category);
        const photo = s.photos && s.photos.length ? s.photos[0] : null;
        return `
          <button class="map-pin-item" data-focus-id="${escapeHTML(s.id)}">
            ${
              photo
                ? `<img class="map-pin-thumb" src="${photo}" alt="${escapeHTML(s.name)}" />`
                : `<div class="map-pin-thumb">${cat.emoji}</div>`
            }
            <div class="map-pin-info">
              <div class="map-pin-name">${escapeHTML(s.name)}</div>
              <div class="map-pin-loc">${escapeHTML(s.location)} · ${formatDateBR(s.date)}</div>
            </div>
          </button>
        `;
      })
      .join('');

    listEl.querySelectorAll('.map-pin-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.focusId;
        MapCtrl.focusSighting(id);
      });
    });
  }

  /* ==================== VIEW: ESTATÍSTICAS ==================== */

  function renderStatsView() {
    const dash = $('#stats-dashboard');
    const total = state.sightings.length;
    const achievements = Meta.evaluateAchievements(state.sightings, state.trips);
    const unlockedCount = achievements.filter((a) => a.unlocked).length;

    const achievementsHTML = `
      <div class="stats-card col-12">
        <h3>🏆 Conquistas de Explorador (${unlockedCount} de ${achievements.length} desbloqueadas)</h3>
        <div class="medals-grid">
          ${achievements
            .map(
              (a) => {
                const isNew = a.unlocked && state.recentMedals.has(a.id);
                return `
                <div class="medal-card ${a.unlocked ? 'unlocked' : 'locked'}${isNew ? ' medal-card-new' : ''}">
                  ${isNew ? '<span class="medal-new-pill">✨ Nova!</span>' : ''}
                  <div class="medal-head">
                    <div class="medal-emoji">${a.emoji}</div>
                    <div>
                      <div class="medal-title">${escapeHTML(a.title)}</div>
                      <div class="medal-status">${a.unlocked ? '✓ Desbloqueada!' : `${a.current} / ${a.target}`}</div>
                    </div>
                  </div>
                  <p class="medal-desc">${escapeHTML(a.desc)}</p>
                  <div class="bar-track">
                    <div class="bar-fill" style="width:${a.pct}%"></div>
                  </div>
                </div>
              `;
              }
            )
            .join('')}
        </div>
      </div>
    `;

    if (!total) {
      dash.innerHTML = achievementsHTML;
      return;
    }

    const totalIndividuals = state.sightings.reduce((acc, s) => acc + (Number(s.count) || 1), 0);
    const totalPhotos = state.sightings.reduce((acc, s) => acc + ((s.photos && s.photos.length) || 0), 0);
    const threatened = state.sightings.filter((s) => ['VU', 'EN', 'CR'].includes(s.conservation)).length;

    // Distribuição por categoria
    const catBars = Meta.categories
      .map((c) => {
        const count = state.sightings.filter((s) => s.category === c.id).length;
        const pct = Math.round((count / total) * 100);
        return `
          <div>
            <div class="bar-row-head">
              <span>${c.emoji} ${c.label}</span>
              <span>${count} (${pct}%)</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct}%;background:${c.color}"></div>
            </div>
          </div>
        `;
      })
      .join('');

    // Distribuição por raridade
    const rarityOrder = ['epico', 'raro', 'incomum', 'comum'];
    const rarityColors = { epico: '#be185d', raro: '#b45309', incomum: '#0e7490', comum: '#64748b' };
    const rarityBars = rarityOrder
      .map((r) => {
        const count = state.sightings.filter((s) => (s.rarity || 'comum') === r).length;
        const pct = Math.round((count / total) * 100);
        return `
          <div>
            <div class="bar-row-head">
              <span>${Meta.rarities[r].label}</span>
              <span>${count} (${pct}%)</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct}%;background:${rarityColors[r]}"></div>
            </div>
          </div>
        `;
      })
      .join('');

    // Lista de Vida (espécies únicas)
    const speciesMap = new Map();
    state.sightings.forEach((s) => {
      const key = normalizeSpeciesKey(s);
      if (!speciesMap.has(key)) {
        speciesMap.set(key, {
          name: s.name,
          scientificName: s.scientificName || '',
          category: s.category,
          conservation: s.conservation || 'NE',
          sightings: 0,
          individuals: 0,
          lastDate: s.date || '',
          sampleId: s.id
        });
      }
      const entry = speciesMap.get(key);
      entry.sightings++;
      entry.individuals += Number(s.count) || 1;
      if ((s.date || '') > entry.lastDate) {
        entry.lastDate = s.date || '';
        entry.sampleId = s.id;
      }
    });

    const lifeList = Array.from(speciesMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'pt-BR')
    );

    dash.innerHTML = `
      ${achievementsHTML}

      <div class="stats-card col-4">
        <h3>Resumo Geral</h3>
        <div class="bar-list">
          <div class="bar-row-head"><span>Espécies na Lista de Vida</span><span>${lifeList.length}</span></div>
          <div class="bar-row-head"><span>Total de indivíduos vistos</span><span>${totalIndividuals}</span></div>
          <div class="bar-row-head"><span>Fotografias salvas</span><span>${totalPhotos}</span></div>
          <div class="bar-row-head"><span>Espécies ameaçadas (VU/EN/CR)</span><span>${threatened}</span></div>
          <div class="bar-row-head"><span>Favoritos marcados</span><span>${state.sightings.filter((s) => s.favorite).length}</span></div>
        </div>
      </div>

      <div class="stats-card col-4">
        <h3>Por Grupo Taxonômico</h3>
        <div class="bar-list">${catBars}</div>
      </div>

      <div class="stats-card col-4">
        <h3>Por Raridade</h3>
        <div class="bar-list">${rarityBars}</div>
      </div>

      <div class="stats-card col-12">
        <h3>Lista de Vida — Espécies Únicas (${lifeList.length})</h3>
        <div class="life-table-wrap">
          <table class="life-table">
            <thead>
              <tr>
                <th>Espécie</th>
                <th>Grupo</th>
                <th>IUCN</th>
                <th>Encontros</th>
                <th>Indivíduos</th>
                <th>Último registro</th>
              </tr>
            </thead>
            <tbody>
              ${lifeList
                .map((sp) => {
                  const cat = Meta.getCategory(sp.category);
                  return `
                    <tr data-life-id="${escapeHTML(sp.sampleId)}" style="cursor:pointer">
                      <td>
                        <strong>${escapeHTML(sp.name)}</strong>
                        ${sp.scientificName ? `<div style="font-style:italic;font-size:0.79rem;color:var(--text-muted)">${escapeHTML(sp.scientificName)}</div>` : ''}
                      </td>
                      <td>${cat.emoji} ${cat.label}</td>
                      <td><span class="pill-iucn iucn-${escapeHTML(sp.conservation)}">${escapeHTML(sp.conservation)}</span></td>
                      <td>${sp.sightings}</td>
                      <td>${sp.individuals}</td>
                      <td style="font-family:var(--font-mono);font-size:0.8rem">${formatDateBR(sp.lastDate)}</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    dash.querySelectorAll('[data-life-id]').forEach((row) => {
      row.addEventListener('click', () => openDetailModal(row.dataset.lifeId));
    });
  }

  /* ==================== BACKUP & EXPORTAÇÃO ==================== */

  function bindBackupEvents() {
    $('#btn-backup').addEventListener('click', () => {
      $('#storage-engine-badge').textContent = DB.getEngineName();
      openModal('modal-backup');
    });

    $('#btn-export-json').addEventListener('click', async () => {
      const json = await DB.exportJSON();
      const stamp = new Date().toISOString().slice(0, 10);
      const res = await exportFile(json, `faunalog-backup-${stamp}.json`, 'application/json', 'Backup FaunaLog (JSON)');
      if (res === 'documents') {
        showToast('Backup salvo em Documentos/FaunaLog!', 'success');
      } else if (res !== 'cancelled') {
        showToast('Backup JSON pronto!', 'success');
      }
    });

    $('#btn-export-csv').addEventListener('click', async () => {
      const csv = await DB.exportCSV();
      const stamp = new Date().toISOString().slice(0, 10);
      const res = await exportFile(csv, `faunalog-avistamentos-${stamp}.csv`, 'text/csv;charset=utf-8', 'Planilha FaunaLog (CSV)');
      if (res === 'documents') {
        showToast('Planilha salva em Documentos/FaunaLog!', 'success');
      } else if (res !== 'cancelled') {
        showToast('Planilha CSV pronta!', 'success');
      }
    });

    $('#input-import-json').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const res = await DB.importJSON(text);
        await reloadData();
        closeModal('modal-backup');
        showToast(`Importados ${res.addedSightings} avistamento(s) e ${res.addedTrips} viagem(ns)!`, 'success');
      } catch (err) {
        alert('Erro ao importar arquivo JSON: ' + err.message);
      } finally {
        e.target.value = '';
      }
    });

    $('#btn-restore-samples').addEventListener('click', async () => {
      if (confirm('Adicionar/restaurar os registros e viagens de exemplo?')) {
        await DB.seedSamples();
        await reloadData();
        closeModal('modal-backup');
        showToast('Dados de exemplo restaurados!', 'success');
      }
    });

    $('#btn-clear-all').addEventListener('click', async () => {
      if (confirm('ATENÇÃO: Isso apagará todas as viagens, avistamentos e fotos salvas neste navegador. Deseja continuar?')) {
        await DB.clearAll();
        await reloadData();
        closeModal('modal-backup');
        showToast('Todos os dados foram apagados.');
      }
    });
  }

  /* ==================== BIND DE EVENTOS GERAIS ==================== */

  function bindEvents() {
    // Navegação (Desktop + Barra Inferior Android)
    $$('.nav-btn, .mobile-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    $('#brand-home').addEventListener('click', () => switchView('sightings'));

    // Botões de ação
    $('#btn-new-sighting').addEventListener('click', () => openSightingForm());
    $('#btn-fab-new').addEventListener('click', () => openSightingForm());
    $('#btn-empty-add').addEventListener('click', () => openSightingForm());
    $('#btn-new-trip').addEventListener('click', () => openTripForm());
    $('#btn-about').addEventListener('click', () => openModal('modal-about'));
    $('#footer-about-link').addEventListener('click', () => openModal('modal-about'));
    $('#btn-open-tutorial').addEventListener('click', () => {
      closeModal('modal-about');
      openTutorial(0);
    });
    $('#btn-open-ai-config').addEventListener('click', () => {
      closeModal('modal-about');
      openAIConfigModal();
    });
    $('#btn-photo-ai-settings').addEventListener('click', openAIConfigModal);
    $('#btn-identify-photo').addEventListener('click', runPhotoIdentification);
    $('#ai-config-form').addEventListener('submit', saveAIConfigFromForm);
    $('#btn-copy-pix').addEventListener('click', async () => {
      const key = ($('#pix-key-text').textContent || '').trim();
      let ok = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(key);
          ok = true;
        }
      } catch {
        ok = false;
      }
      if (!ok) {
        try {
          const ta = document.createElement('textarea');
          ta.value = key;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          ok = document.execCommand('copy');
          ta.remove();
        } catch {
          ok = false;
        }
      }
      const btn = $('#btn-copy-pix');
      if (ok) {
        btn.textContent = '✓ Chave Pix Copiada!';
        showToast('Chave Pix copiada! Muito obrigado pelo apoio 💚', 'success');
        setTimeout(() => {
          btn.textContent = '📋 Copiar Chave Pix';
        }, 2500);
      } else {
        showToast('Selecione e copie a chave acima para fazer o Pix.');
      }
    });

    // Filtros da galeria (com painel retrátil no celular)
    const toggleFiltersBtn = $('#btn-toggle-filters');
    const filtersPanel = $('#toolbar-filters-panel');
    if (toggleFiltersBtn && filtersPanel) {
      toggleFiltersBtn.addEventListener('click', () => {
        const isOpen = filtersPanel.classList.toggle('open');
        toggleFiltersBtn.classList.toggle('open', isOpen);
        toggleFiltersBtn.setAttribute('aria-expanded', String(isOpen));
        if (isOpen) pushBrowserBackState();
        else popBrowserBackStateSilently();
      });
    }

    $('#search-input').addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      renderSightingsView();
    });

    $('#filter-context').addEventListener('change', (e) => {
      state.filters.context = e.target.value;
      renderSightingsView();
    });

    $('#filter-trip').addEventListener('change', (e) => {
      state.filters.tripId = e.target.value;
      renderSightingsView();
    });

    // Seletor de contexto (1 toque) no formulário de avistamento
    $$('#context-selector .context-pill').forEach((btn) => {
      btn.addEventListener('click', () => setFormContext(btn.dataset.context));
    });

    $('#filter-rarity').addEventListener('change', (e) => {
      state.filters.rarity = e.target.value;
      renderSightingsView();
    });

    $('#sort-select').addEventListener('change', (e) => {
      state.filters.sort = e.target.value;
      renderSightingsView();
    });

    $('#filter-favorites').addEventListener('click', (e) => {
      state.filters.favoritesOnly = !state.filters.favoritesOnly;
      e.currentTarget.classList.toggle('active', state.filters.favoritesOnly);
      renderSightingsView();
    });

    $('#btn-clear-filters').addEventListener('click', clearFilters);
    $('#btn-empty-clear').addEventListener('click', clearFilters);

    // Toggle Grid / List
    $$('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.layout = btn.dataset.layout;
        $$('.mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderSightingsView();
      });
    });

    // Filtros do mapa
    $('#map-filter-trip').addEventListener('change', (e) => {
      state.mapFilters.tripId = e.target.value;
      renderMapView();
    });

    $('#map-filter-category').addEventListener('change', (e) => {
      state.mapFilters.category = e.target.value;
      renderMapView();
    });

    $('#btn-map-fit').addEventListener('click', () => MapCtrl.fitAll());

    // Formulário de avistamento & upload de fotos
    $('#sighting-form').addEventListener('submit', saveSightingFromForm);
    bindSpeciesHelperEvents();

    const dropzone = $('#photo-dropzone');
    const photoInput = $('#field-photos');
    const cameraInput = $('#field-camera');

    $('#btn-camera-capture').addEventListener('click', () => cameraInput.click());
    $('#btn-gallery-pick').addEventListener('click', () => photoInput.click());

    cameraInput.addEventListener('change', (e) => {
      handlePhotoFiles(e.target.files);
      e.target.value = '';
    });

    dropzone.addEventListener('click', (e) => {
      if (e.target.closest('.preview-remove')) return;
      photoInput.click();
    });

    photoInput.addEventListener('change', (e) => {
      handlePhotoFiles(e.target.files);
      e.target.value = '';
    });

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });

    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));

    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      handlePhotoFiles(e.dataTransfer.files);
    });

    // GPS e sincronização manual de lat/lng com picker map
    const syncCoordsToPicker = () => {
      const lat = parseFloat($('#field-lat').value);
      const lng = parseFloat($('#field-lng').value);
      MapCtrl.setPickerCoords($('#picker-map-container'), lat, lng);
    };
    $('#field-lat').addEventListener('change', syncCoordsToPicker);
    $('#field-lng').addEventListener('change', syncCoordsToPicker);

    $('#btn-clear-coords').addEventListener('click', () => {
      $('#field-lat').value = '';
      $('#field-lng').value = '';
      MapCtrl.setPickerCoords($('#picker-map-container'), NaN, NaN);
    });

    $('#btn-get-gps').addEventListener('click', () => {
      if (!navigator.geolocation) {
        showToast('Geolocalização não suportada neste navegador.');
        return;
      }
      showToast('Obtendo sua localização GPS...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          $('#field-lat').value = lat;
          $('#field-lng').value = lng;
          MapCtrl.setPickerCoords($('#picker-map-container'), lat, lng);
          showToast('Localização GPS preenchida!', 'success');
        },
        () => showToast('Não foi possível obter a localização GPS.'),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

    // Formulário de viagem
    $('#trip-form').addEventListener('submit', saveTripFromForm);

    // Fechar modais
    $$('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    $$('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    $('#lightbox-close').addEventListener('click', () => closeLightbox());
    $('#photo-lightbox').addEventListener('click', (e) => {
      if (e.target === $('#photo-lightbox')) closeLightbox();
    });

    // Celebração de conquistas
    const btnMedalDismiss = $('#btn-medal-dismiss');
    const btnMedalPrimary = $('#btn-medal-primary');
    if (btnMedalDismiss) {
      btnMedalDismiss.addEventListener('click', () => closeModal('modal-medal-celebration'));
    }
    if (btnMedalPrimary) {
      btnMedalPrimary.addEventListener('click', () => {
        if (celebrationIndex < celebrationQueue.length - 1) {
          celebrationIndex++;
          renderCelebrationStep();
          playMedalFanfare();
          startMedalConfetti();
        } else {
          closeModal('modal-medal-celebration');
          switchView('stats');
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        handleBackAction();
      } else if (e.key === 'BrowserBack') {
        e.preventDefault();
        handleBackAction();
      }
    });

    bindBackupEvents();
    bindTutorialEvents();
    bindBulkSelectionEvents();
  }

  /* ==================== SELEÇÃO MÚLTIPLA & EXCLUSÃO EM LOTE ==================== */

  function exitBulkModes(reRender = true) {
    state.bulk.sightingsMode = false;
    state.bulk.selectedSightings.clear();
    state.bulk.tripsMode = false;
    state.bulk.selectedTrips.clear();
    if (reRender) {
      if (state.view === 'sightings') renderSightingsView();
      if (state.view === 'trips') renderTripsView();
    } else {
      const b1 = $('#bulk-bar-sightings');
      const b2 = $('#bulk-bar-trips');
      if (b1) b1.classList.add('hidden');
      if (b2) b2.classList.add('hidden');
    }
  }

  function updateBulkSightingsBar(visibleList) {
    const bar = $('#bulk-bar-sightings');
    if (!bar) return;
    if (!state.bulk.sightingsMode) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    const count = state.bulk.selectedSightings.size;
    $('#bulk-count-sightings').textContent =
      count === 1 ? '1 avistamento selecionado' : `${count} avistamentos selecionados`;

    const delBtn = $('#btn-bulk-delete-sightings');
    delBtn.disabled = count === 0;
    delBtn.textContent = count > 0 ? `🗑️ Excluir (${count})` : '🗑️ Excluir';

    const allSelected =
      visibleList.length > 0 && visibleList.every((s) => state.bulk.selectedSightings.has(s.id));
    $('#btn-bulk-all-sightings').textContent = allSelected ? 'Desmarcar todos' : 'Selecionar todos';
  }

  function updateBulkTripsBar() {
    const bar = $('#bulk-bar-trips');
    if (!bar) return;
    if (!state.bulk.tripsMode) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    const count = state.bulk.selectedTrips.size;
    $('#bulk-count-trips').textContent =
      count === 1 ? '1 álbum selecionado' : `${count} álbuns selecionados`;

    const delBtn = $('#btn-bulk-delete-trips');
    delBtn.disabled = count === 0;
    delBtn.textContent = count > 0 ? `🗑️ Excluir (${count})` : '🗑️ Excluir';

    const allSelected =
      state.trips.length > 0 && state.trips.every((t) => state.bulk.selectedTrips.has(t.id));
    $('#btn-bulk-all-trips').textContent = allSelected ? 'Desmarcar todos' : 'Selecionar todos';
  }

  function bindBulkSelectionEvents() {
    // Avistamentos
    $('#btn-select-sightings').addEventListener('click', () => {
      state.bulk.sightingsMode = true;
      state.bulk.selectedSightings.clear();
      pushBrowserBackState();
      renderSightingsView();
    });

    $('#btn-bulk-cancel-sightings').addEventListener('click', () => exitBulkModes(true));

    $('#btn-bulk-all-sightings').addEventListener('click', () => {
      const visible = getFilteredSightings();
      const allSelected =
        visible.length > 0 && visible.every((s) => state.bulk.selectedSightings.has(s.id));
      if (allSelected) {
        visible.forEach((s) => state.bulk.selectedSightings.delete(s.id));
      } else {
        visible.forEach((s) => state.bulk.selectedSightings.add(s.id));
      }
      renderSightingsView();
    });

    $('#btn-bulk-delete-sightings').addEventListener('click', async () => {
      const ids = Array.from(state.bulk.selectedSightings);
      if (!ids.length) return;
      const msg =
        ids.length === 1
          ? 'Deseja realmente excluir o avistamento selecionado?'
          : `Deseja realmente excluir os ${ids.length} avistamentos selecionados? Esta ação não pode ser desfeita.`;
      if (!confirm(msg)) return;

      for (const id of ids) {
        await DB.deleteSighting(id);
      }
      exitBulkModes(false);
      await reloadData();
      showToast(
        ids.length === 1 ? '1 avistamento excluído.' : `${ids.length} avistamentos excluídos.`
      );
    });

    // Álbuns
    $('#btn-select-trips').addEventListener('click', () => {
      state.bulk.tripsMode = true;
      state.bulk.selectedTrips.clear();
      pushBrowserBackState();
      renderTripsView();
    });

    $('#btn-bulk-cancel-trips').addEventListener('click', () => exitBulkModes(true));

    $('#btn-bulk-all-trips').addEventListener('click', () => {
      const allSelected =
        state.trips.length > 0 && state.trips.every((t) => state.bulk.selectedTrips.has(t.id));
      if (allSelected) {
        state.bulk.selectedTrips.clear();
      } else {
        state.trips.forEach((t) => state.bulk.selectedTrips.add(t.id));
      }
      renderTripsView();
    });

    $('#btn-bulk-delete-trips').addEventListener('click', async () => {
      const ids = Array.from(state.bulk.selectedTrips);
      if (!ids.length) return;
      const msg =
        ids.length === 1
          ? 'Deseja excluir o álbum selecionado? (Os avistamentos vinculados serão mantidos normalmente.)'
          : `Deseja excluir os ${ids.length} álbuns selecionados? (Os avistamentos vinculados serão mantidos normalmente.)`;
      if (!confirm(msg)) return;

      const idSet = new Set(ids);
      for (const s of state.sightings) {
        if (s.tripId && idSet.has(s.tripId)) {
          s.tripId = '';
          await DB.saveSighting(s);
        }
      }
      for (const id of ids) {
        await DB.deleteTrip(id);
      }
      exitBulkModes(false);
      await reloadData();
      showToast(ids.length === 1 ? '1 álbum excluído.' : `${ids.length} álbuns excluídos.`);
    });
  }

  /* ==================== TUTORIAL INTERATIVO (4 PASSOS) ==================== */

  const TUTORIAL_SEEN_KEY = 'faunalog_tour_seen_v1';
  const TUTORIAL_STEPS = [
    {
      emoji: '🐾',
      title: 'Bem-vindo ao FaunaLog!',
      desc: 'Seu diário pessoal de avistamentos de fauna — para registrar animais no quintal, parques, trilhas ou viagens.',
      tips: [
        '📱 Funciona 100% offline: suas fotos e anotações ficam salvas direto no aparelho.',
        '🎨 Toque no ícone de paleta no topo para escolher entre 4 temas (incluindo Selva Noturna).'
      ]
    },
    {
      emoji: '📷',
      title: 'Registre em segundos com foto e GPS',
      desc: 'Toque no botão verde "+" no centro da barra inferior para salvar um novo avistamento.',
      tips: [
        '📸 Use "Tirar Foto" para fotografar na hora ou adicione várias fotos da galeria.',
        '🏡 Escolha o contexto em 1 toque (Em casa, Parque, Trilha ou Viagem).',
        '📍 Marque o ponto no mapa clicando nele ou usando o botão "Usar meu GPS".'
      ]
    },
    {
      emoji: '🔍',
      title: 'Guia Visual de Espécies + Wikipédia',
      desc: 'Não reconheceu o animal? Deixe o FaunaLog sugerir as espécies mais prováveis para você.',
      tips: [
        '🖼️ Toque em "Sugerir espécies" no cadastro para ver fotos reais de animais vistos na sua região.',
        '⌨️ Ao digitar o nome popular, o app já sugere o nome científico e o status de conservação (IUCN).',
        '📖 Nos detalhes do animal, toque em "Saiba mais" para ler um resumo na Wikipédia.'
      ]
    },
    {
      emoji: '🗺️',
      title: 'Álbuns, Mapa, Lista de Vida e Backup',
      desc: 'Explore sua coleção como um verdadeiro caderno de campo naturalista.',
      tips: [
        '📚 Agrupe registros em Álbuns (como "Quintal de Casa" ou "Pantanal 2026").',
        '📊 Acompanhe sua Lista de Vida completa na aba "Resumo" e visualize seus pins no "Mapa".',
        '☁️ Toque em "⬇️ → Exportar JSON" para salvar seu backup no Google Drive ou transferir de celular!'
      ]
    }
  ];

  let tutorialIndex = 0;

  function renderTutorialStep() {
    const step = TUTORIAL_STEPS[tutorialIndex];
    $('#tutorial-step-badge').textContent = `Passo ${tutorialIndex + 1} de ${TUTORIAL_STEPS.length}`;
    $('#tutorial-stage').innerHTML = `
      <div class="tutorial-visual">${step.emoji}</div>
      <h3 id="tutorial-title">${escapeHTML(step.title)}</h3>
      <p>${escapeHTML(step.desc)}</p>
      <ul class="tutorial-tips">
        ${step.tips.map((t) => `<li><span>${escapeHTML(t)}</span></li>`).join('')}
      </ul>
    `;

    $('#tutorial-dots').innerHTML = TUTORIAL_STEPS.map(
      (_, i) => `<span class="tutorial-dot ${i === tutorialIndex ? 'active' : ''}"></span>`
    ).join('');

    $('#btn-tutorial-prev').style.visibility = tutorialIndex === 0 ? 'hidden' : 'visible';
    $('#btn-tutorial-next').textContent =
      tutorialIndex === TUTORIAL_STEPS.length - 1 ? 'Começar! ✓' : 'Próximo →';
  }

  function openTutorial(startAt = 0) {
    tutorialIndex = startAt;
    renderTutorialStep();
    openModal('modal-tutorial');
  }

  function finishTutorial() {
    try {
      localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
    } catch {
      // Ignora
    }
    closeModal('modal-tutorial');
  }

  function bindTutorialEvents() {
    $('#btn-tutorial-prev').addEventListener('click', () => {
      if (tutorialIndex > 0) {
        tutorialIndex--;
        renderTutorialStep();
      }
    });
    $('#btn-tutorial-next').addEventListener('click', () => {
      if (tutorialIndex < TUTORIAL_STEPS.length - 1) {
        tutorialIndex++;
        renderTutorialStep();
      } else {
        finishTutorial();
      }
    });
    $('#btn-tutorial-skip').addEventListener('click', finishTutorial);
  }

  function maybeShowFirstRunTutorial() {
    try {
      if (!localStorage.getItem(TUTORIAL_SEEN_KEY)) {
        openTutorial(0);
      }
    } catch {
      // Ignora
    }
  }

  /* ==================== GUIA VISUAL & AUTOCOMPLETAR DE ESPÉCIES ==================== */

  let acTimer = null;
  let acSeq = 0;
  let guideState = {
    category: 'ave',
    lat: null,
    lng: null,
    query: ''
  };
  let guideTimer = null;
  let guideSeq = 0;

  function applySpeciesSuggestion(item) {
    if (!item) return;
    $('#field-name').value = item.name || '';
    if (item.scientificName) $('#field-scientific').value = item.scientificName;
    if (item.category && Meta.categories.some((c) => c.id === item.category)) {
      $('#field-category').value = item.category;
    }
    if (item.conservation && item.conservation !== 'NE') {
      $('#field-conservation').value = item.conservation;
    }
    if (item.habitat && !$('#field-habitat').value.trim()) {
      $('#field-habitat').value = item.habitat;
    }
    hideAutocomplete();
    closeModal('modal-species-guide');
    showToast(`Espécie preenchida: ${item.name}!`, 'success');
  }

  function openAIConfigModal() {
    if (!Species) return;
    const cfg = Species.getAIConfig();
    $('#ai-proxy-url').value = cfg.proxyUrl || '';
    $('#ai-api-key').value = cfg.apiKey || '';
    $('#ai-auto-identify').checked = cfg.autoIdentify !== false;
    openModal('modal-ai-config');
  }

  function saveAIConfigFromForm(e) {
    e.preventDefault();
    if (!Species) return;
    Species.saveAIConfig({
      proxyUrl: $('#ai-proxy-url').value,
      apiKey: $('#ai-api-key').value,
      autoIdentify: $('#ai-auto-identify').checked
    });
    closeModal('modal-ai-config');
    showToast('Configuração de IA por foto salva! ✨', 'success');
    if (state.formPhotos.length > 0 && Species.isPhotoAIReady()) {
      runPhotoIdentification();
    }
  }

  async function runPhotoIdentification() {
    const resultsEl = $('#photo-ai-results');
    if (!resultsEl || !Species || !state.formPhotos.length) return;

    resultsEl.classList.remove('hidden');

    if (!navigator.onLine) {
      resultsEl.innerHTML = `<div class="ai-status-msg">📡 Sem internet no momento — você pode salvar a foto agora e identificar depois!</div>`;
      return;
    }

    if (!Species.isPhotoAIReady()) {
      resultsEl.innerHTML = `
        <div class="ai-status-msg">
          Para analisar a foto automaticamente com IA gratuita, configure o <strong>Cloudflare Worker</strong> ou uma <strong>chave Gemini</strong> em <strong>⚙️ Configurar IA</strong> (ou use o botão <em>🔍 Sugerir espécies</em> abaixo).
        </div>
      `;
      return;
    }

    const btn = $('#btn-identify-photo');
    if (btn) btn.disabled = true;
    resultsEl.innerHTML = `<div class="ai-status-msg">✨ Analisando a foto com IA... aguarde alguns segundos.</div>`;

    try {
      const locHint = [$('#field-location').value.trim(), $('#field-country').value.trim()].filter(Boolean).join(', ') || 'Brasil';
      const res = await Species.identifyFromPhoto(state.formPhotos[0], locHint);
      const list = res.suggestions || [];

      if (!list.length) {
        resultsEl.innerHTML = `<div class="ai-status-msg">${escapeHTML(res.note || 'Não foi possível identificar um animal claramente nesta foto. Tente outra foto ou use o Guia Visual.')}</div>`;
        return;
      }

      const confLabels = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };
      resultsEl.innerHTML = `
        ${res.note ? `<div class="ai-status-msg">${escapeHTML(res.note)}</div>` : ''}
        ${list
          .map((sp, idx) => {
            const cat = Meta.getCategory(sp.category);
            return `
              <button type="button" class="ai-suggestion-card" data-ai-idx="${idx}">
                <div class="ai-sug-info">
                  <div class="ai-sug-head">
                    <span class="ai-sug-name">${cat.emoji} ${escapeHTML(sp.name)}</span>
                    <span class="ai-conf ai-conf-${escapeHTML(sp.confidence)}">${confLabels[sp.confidence] || 'Média'}</span>
                  </div>
                  ${sp.scientificName ? `<div class="ai-sug-sci">${escapeHTML(sp.scientificName)} · IUCN: ${escapeHTML(sp.conservation)}</div>` : ''}
                  ${sp.reason ? `<div class="ai-sug-reason">${escapeHTML(sp.reason)}</div>` : ''}
                </div>
                <span class="btn btn-primary btn-xs">✓ Usar</span>
              </button>
            `;
          })
          .join('')}
      `;

      resultsEl.querySelectorAll('.ai-suggestion-card').forEach((card) => {
        card.addEventListener('click', () => {
          applySpeciesSuggestion(list[Number(card.dataset.aiIdx)]);
        });
      });
    } catch (err) {
      console.warn('Erro na identificação por foto:', err);
      resultsEl.innerHTML = `<div class="ai-status-msg">Não foi possível analisar a foto agora (${escapeHTML(err.message || 'erro de rede')}). Confira a configuração em ⚙️ Configurar IA.</div>`;
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function hideAutocomplete() {
    const dd = $('#species-autocomplete');
    if (dd) {
      dd.classList.add('hidden');
      dd.innerHTML = '';
    }
  }

  function renderGuideCategories() {
    const container = $('#guide-category-tabs');
    if (!container) return;
    container.innerHTML = Meta.categories
      .map(
        (c) => `
          <button type="button" class="cat-chip ${guideState.category === c.id ? 'active' : ''}" data-guide-cat="${c.id}">
            ${c.emoji} ${c.label}
          </button>
        `
      )
      .join('');

    container.querySelectorAll('.cat-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        guideState.category = btn.dataset.guideCat;
        guideState.query = '';
        $('#guide-search-input').value = '';
        renderGuideCategories();
        loadGuideSpecies();
      });
    });
  }

  async function loadGuideSpecies() {
    const grid = $('#guide-species-grid');
    const statusEl = $('#guide-location-status');
    if (!grid || !Species) return;

    const mySeq = ++guideSeq;

    if (!navigator.onLine) {
      grid.innerHTML = `
        <div class="guide-state-msg">
          <div style="font-size:2rem;margin-bottom:6px">📡</div>
          <strong>Você está sem internet no momento.</strong><br/>
          A busca de sugestões precisa de conexão, mas você pode salvar seu avistamento agora e identificar depois!
        </div>
      `;
      return;
    }

    const q = guideState.query.trim();
    const hasCoords =
      typeof guideState.lat === 'number' && !isNaN(guideState.lat) &&
      typeof guideState.lng === 'number' && !isNaN(guideState.lng);

    if (statusEl) {
      if (q.length >= 2) {
        statusEl.textContent = `Buscando espécies com "${q}" no iNaturalist...`;
      } else if (hasCoords) {
        statusEl.textContent = `📍 Espécies reais observadas perto de você (raio de 40 km)`;
      } else {
        statusEl.textContent = `🇧🇷 Espécies mais observadas no Brasil — toque em "Perto de mim" para filtrar pelo seu GPS`;
      }
    }

    grid.innerHTML = `<div class="guide-state-msg">🔎 Carregando fotos de espécies...</div>`;

    try {
      const items =
        q.length >= 2
          ? await Species.searchTaxa(q)
          : await Species.getSuggestedSpecies({
              lat: hasCoords ? guideState.lat : null,
              lng: hasCoords ? guideState.lng : null,
              category: guideState.category
            });

      if (mySeq !== guideSeq) return;

      if (!items.length) {
        grid.innerHTML = `
          <div class="guide-state-msg">
            Nenhuma espécie encontrada para este filtro. Tente trocar o grupo acima ou buscar outro nome.
          </div>
        `;
        return;
      }

      grid.innerHTML = items
        .map((sp, idx) => {
          const cat = Meta.getCategory(sp.category);
          return `
            <button type="button" class="guide-card" data-guide-idx="${idx}">
              ${
                sp.photo
                  ? `<img src="${escapeHTML(sp.photo)}" alt="${escapeHTML(sp.name)}" loading="lazy" />`
                  : `<div class="guide-card-fallback">${cat.emoji}</div>`
              }
              <div class="guide-card-body">
                <div class="guide-card-name">${escapeHTML(sp.name)}</div>
                <div class="guide-card-sci">${escapeHTML(sp.scientificName)}</div>
                <div class="guide-card-pick">✓ É este!</div>
              </div>
            </button>
          `;
        })
        .join('');

      grid.querySelectorAll('.guide-card').forEach((card) => {
        card.addEventListener('click', () => {
          const picked = items[Number(card.dataset.guideIdx)];
          applySpeciesSuggestion(picked);
        });
      });
    } catch (err) {
      if (mySeq !== guideSeq) return;
      console.warn('Erro ao consultar iNaturalist:', err);
      grid.innerHTML = `
        <div class="guide-state-msg">
          Não foi possível carregar as sugestões agora. Verifique sua conexão e tente novamente.
        </div>
      `;
    }
  }

  function bindSpeciesHelperEvents() {
    if (!Species) return;

    const nameInput = $('#field-name');
    const dropdown = $('#species-autocomplete');

    // Autocompletar inteligente ao digitar o nome do animal
    nameInput.addEventListener('input', () => {
      clearTimeout(acTimer);
      const q = nameInput.value.trim();
      if (q.length < 2 || !navigator.onLine) {
        hideAutocomplete();
        return;
      }

      acTimer = setTimeout(async () => {
        const mySeq = ++acSeq;
        dropdown.classList.remove('hidden');
        dropdown.innerHTML = `<div class="ac-status">🔎 Buscando espécies...</div>`;
        try {
          const items = await Species.searchTaxa(q);
          if (mySeq !== acSeq) return;
          if (!items.length) {
            hideAutocomplete();
            return;
          }
          dropdown.innerHTML = items
            .map((sp, idx) => {
              const cat = Meta.getCategory(sp.category);
              return `
                <button type="button" class="ac-item" data-ac-idx="${idx}">
                  ${
                    sp.photo
                      ? `<img class="ac-thumb" src="${escapeHTML(sp.photo)}" alt="${escapeHTML(sp.name)}" />`
                      : `<div class="ac-thumb">${cat.emoji}</div>`
                  }
                  <div class="ac-info">
                    <div class="ac-name">${escapeHTML(sp.name)}</div>
                    <div class="ac-sci">${escapeHTML(sp.scientificName)} · ${cat.emoji} ${cat.label}</div>
                  </div>
                </button>
              `;
            })
            .join('');

          dropdown.querySelectorAll('.ac-item').forEach((btn) => {
            btn.addEventListener('click', () => {
              applySpeciesSuggestion(items[Number(btn.dataset.acIdx)]);
            });
          });
        } catch {
          if (mySeq === acSeq) hideAutocomplete();
        }
      }, 360);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.autocomplete-wrap')) {
        hideAutocomplete();
      }
    });

    // Botão "Sugerir espécies" -> abre o Guia Visual com Fotos
    $('#btn-open-species-guide').addEventListener('click', () => {
      const formCat = $('#field-category').value;
      const lat = parseFloat($('#field-lat').value);
      const lng = parseFloat($('#field-lng').value);

      guideState.category = Meta.categories.some((c) => c.id === formCat) ? formCat : 'ave';
      guideState.lat = !isNaN(lat) ? lat : null;
      guideState.lng = !isNaN(lng) ? lng : null;
      guideState.query = '';
      $('#guide-search-input').value = '';

      renderGuideCategories();
      openModal('modal-species-guide');
      loadGuideSpecies();
    });

    // Busca textual dentro do Guia Visual
    $('#guide-search-input').addEventListener('input', (e) => {
      clearTimeout(guideTimer);
      guideState.query = e.target.value;
      guideTimer = setTimeout(() => loadGuideSpecies(), 400);
    });

    // Botão "Perto de mim" dentro do Guia Visual (usa GPS e já preenche no formulário também!)
    $('#btn-guide-gps').addEventListener('click', () => {
      if (!navigator.geolocation) {
        showToast('GPS não disponível neste dispositivo.');
        return;
      }
      showToast('Obtendo localização GPS para sugerir animais da sua região...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          guideState.lat = lat;
          guideState.lng = lng;
          $('#field-lat').value = lat;
          $('#field-lng').value = lng;
          MapCtrl.setPickerCoords($('#picker-map-container'), lat, lng);
          loadGuideSpecies();
          showToast('Mostrando espécies vistas perto de você!', 'success');
        },
        () => showToast('Não foi possível obter o GPS. Mostrando espécies comuns no Brasil.'),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  }

  /* ==================== PWA (INSTALAÇÃO ANDROID & OFFLINE) ==================== */

  let deferredInstallPrompt = null;

  function initPWA() {
    // Registra Service Worker apenas no navegador web (pula dentro do app nativo Capacitor)
    if (!isNativeCapacitor() && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service Worker não registrado:', err);
      });
    }

    // Prompt nativo de instalação (Android Chrome + guia iOS Safari)
    const installBtn = $('#btn-install-app');
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const isIOSSafari = isIOS && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Instagram|FBAN|FBAV/i.test(ua);

    if (isIOS && !isStandalone && !isNativeCapacitor() && installBtn) {
      installBtn.classList.remove('hidden');
      const labelSpan = installBtn.querySelector('span:last-child');
      if (labelSpan) labelSpan.textContent = 'Instalar iOS';
      installBtn.title = 'Instalar FaunaLog na Tela de Início do iPhone/iPad';
      const safariWarn = $('#ios-safari-warning');
      if (safariWarn) safariWarn.classList.toggle('hidden', isIOSSafari);
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      installBtn.classList.remove('hidden');
    });

    installBtn.addEventListener('click', async () => {
      if (isIOS && !deferredInstallPrompt) {
        openModal('modal-ios-install');
        return;
      }
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
      if (outcome === 'accepted') {
        showToast('FaunaLog instalado no seu dispositivo! 🎉', 'success');
      }
    });

    window.addEventListener('appinstalled', () => {
      installBtn.classList.add('hidden');
      deferredInstallPrompt = null;
    });

    // Indicador de conectividade offline
    const offlineBadge = $('#offline-badge');
    const syncOnlineStatus = (notify = false) => {
      const offline = !navigator.onLine;
      offlineBadge.classList.toggle('hidden', !offline);
      if (notify) {
        showToast(
          offline
            ? 'Sem internet — modo offline ativo, seus dados continuam salvos.'
            : 'Conexão restabelecida!',
          offline ? 'default' : 'success'
        );
      }
    };
    syncOnlineStatus(false);
    window.addEventListener('online', () => syncOnlineStatus(true));
    window.addEventListener('offline', () => syncOnlineStatus(true));
  }

  function handleLaunchShortcuts() {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const actionParam = params.get('action');
    if (viewParam && ['sightings', 'trips', 'map', 'stats'].includes(viewParam)) {
      switchView(viewParam);
    }
    if (actionParam === 'new') {
      openSightingForm();
    }
  }

  function initSplashScreen(onFinished) {
    const splash = $('#splash-screen');
    if (!splash) {
      if (onFinished) onFinished();
      return;
    }
    let closed = false;
    const dismiss = () => {
      if (closed) return;
      closed = true;
      splash.classList.add('fade-out');
      setTimeout(() => {
        splash.remove();
        if (onFinished) onFinished();
      }, 420);
    };
    const timer = setTimeout(dismiss, 3000);
    splash.addEventListener('click', () => {
      clearTimeout(timer);
      dismiss();
    });
  }

  /* ==================== BOOTSTRAP ==================== */

  async function init() {
    initTheme();
    bindEvents();
    initBackNavigation();
    initPWA();
    await DB.init();
    await reloadData();
    handleLaunchShortcuts();
    initSplashScreen(() => maybeShowFirstRunTutorial());
  }

  document.addEventListener('DOMContentLoaded', init);
})();
