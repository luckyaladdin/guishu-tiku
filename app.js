(function () {
  'use strict';

  const DATA = window.QUIZ_DATA;
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');

  if (!DATA || !Array.isArray(DATA.papers)) {
    app.innerHTML = '<main class="fatal"><h1>题库数据没有加载成功</h1><p>请确认 data.js 与 index.html 位于同一目录。</p></main>';
    return;
  }

  const PAPERS = DATA.papers;
  const PAPER_MAP = new Map(PAPERS.map(p => [p.id, p]));
  const QUESTION_LIST = [];
  const QUESTION_MAP = new Map();
  for (const paper of PAPERS) {
    if (!paper.questions) continue;
    for (const q of paper.questions) {
      q.paperId = paper.id;
      q.paperTitle = paper.title;
      q._haystack = (paper.title + ' ' + q.searchText + ' ' + (q.tags || []).join(' ')).toLowerCase();
      QUESTION_LIST.push(q);
      QUESTION_MAP.set(q.id, q);
    }
  }

  const ICONS = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    bookmark: '<path d="M6.5 4.2h11a1.3 1.3 0 0 1 1.3 1.3v15.1l-6.8-3.9-6.8 3.9V5.5a1.3 1.3 0 0 1 1.3-1.3Z"/>',
    flag: '<path d="M6 21V4.5m0 .5h10.5l-2 4h4.5l-2.2 4.2H6"/>',
    book: '<path d="M4.5 6A2.5 2.5 0 0 1 7 3.5h12.5v15H7A2.5 2.5 0 0 0 4.5 21V6Z"/><path d="M4.5 21A2.5 2.5 0 0 1 7 18.5h12.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.8 4.8l1.4 1.4M17.8 17.8l1.4 1.4M2.5 12h2M19.5 12h2M4.8 19.2l1.4-1.4M17.8 6.2l1.4-1.4"/>',
    moon: '<path d="M20 15.2A8.4 8.4 0 0 1 8.8 4a8.5 8.5 0 1 0 11.2 11.2Z"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    chevron: '<path d="m6.5 9 5.5 5.5L17.5 9"/>',
    arrowRight: '<path d="M4.5 12h15M13.5 6l6 6-6 6"/>',
    arrowLeft: '<path d="M19.5 12h-15M10.5 6l-6 6 6 6"/>',
    zoom: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5M10.5 7.5v6M7.5 10.5h6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.2"/>',
    check: '<path d="m4.5 12.5 4.7 4.7L19.5 7"/>',
    sparkle: '<path d="M12 3.5 14 9l5.5 2-5.5 2-2 5.5-2-5.5L4.5 11 10 9l2-5.5ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.8-4.2M4 4v4h4M4 13a8 8 0 0 0 14.8 4.2M20 20v-4h-4"/>',
    file: '<path d="M7 3.5h7l4 4v13H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Z"/><path d="M14 3.5v4h4M9 12h6M9 16h6"/>'
  };

  function icon(name, cls) {
    return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---------- storage ---------- */
  const STORAGE = {
    bookmarks: 'guishu:v1:bookmarks',
    mistakes: 'guishu:v1:mistakes',
    practice: 'guishu:v1:practice',
    theme: 'guishu:v1:theme'
  };

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* private browsing */ }
  }

  function validQuestionIds() {
    return new Set(QUESTION_LIST.map(q => q.id));
  }

  function loadPractice() {
    const raw = readJSON(STORAGE.practice, {});
    const clean = {};
    if (!raw || typeof raw !== 'object') return clean;
    for (const [qid, rec] of Object.entries(raw)) {
      const q = QUESTION_MAP.get(qid);
      if (!q || !Array.isArray(q.options) || !rec || typeof rec !== 'object') continue;
      const selected = Array.isArray(rec.selected)
        ? [...new Set(rec.selected.filter(label => /^[A-D]$/.test(label)))].sort()
        : [];
      const want = [...q.correctOptions].sort();
      const submitted = !!rec.submitted;
      const correct = submitted && selected.length === want.length && selected.every(function (label, i) { return label === want[i]; });
      if (!submitted && !selected.length) continue;
      clean[qid] = { selected, submitted, correct };
    }
    return clean;
  }

  const initialBookmarks = new Set((readJSON(STORAGE.bookmarks, []) || []).filter(id => PAPER_MAP.has(id)));
  const initialMistakes = new Set((readJSON(STORAGE.mistakes, []) || []).filter(id => validQuestionIds().has(id)));
  const initialPractice = loadPractice();
  let storedTheme = null;
  try { storedTheme = localStorage.getItem(STORAGE.theme); } catch (err) { /* ignore */ }
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = storedTheme === 'dark' || storedTheme === 'light' ? storedTheme : (prefersDark ? 'dark' : 'light');

  const state = {
    route: { name: 'home' },
    filter: 'all',
    year: 'all',
    search: '',
    searchLimit: 24,
    bookmarks: initialBookmarks,
    mistakes: initialMistakes,
    practice: initialPractice,
    theme: initialTheme,
    revealed: new Set(),
    imageTabs: new Map(),
    focusChoiceQid: null,
    jumpToResults: false
  };

  let lightbox = null;
  let lastFocused = null;
  let searchTimer = null;
  let toastTimer = null;

  /* ---------- markdown + math ---------- */
  const MATH_MACROS = {
    '\\R': '\\mathbf{R}', '\\N': '\\mathbf{N}', '\\Z': '\\mathbf{Z}', '\\Q': '\\mathbf{Q}'
  };

  function renderMarkdown(md) {
    if (!md) return '';
    const store = [];
    let text = String(md).replace(/\r\n/g, '\n');

    text = text.replace(/^.*\\Needspace\{[^\n]*\}.*$/gm, '');
    text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, function (_, alt, src) {
      const label = String(alt || '本题配图').replace(/\s+/g, ' ').trim();
      if (/^assets\/figures\/[\w./-]+\.png$/.test(src)) {
        return '\n\n<figure class="question-figure"><img src="' + escapeHtml(src) + '" alt="' + escapeHtml(label) + '" loading="lazy" decoding="async"></figure>\n\n';
      }
      return '\n\n> **本题有配图**：' + label + '。题图暂缺，建议对照原卷查看图形。\n\n';
    });
    text = text.replace(/\\(?:Needspace|newpage|clearpage|vspace|hspace)\b(?:\{[^}]*\})?/g, '');

    function put(tex, display) {
      const index = store.length;
      let html;
      try {
        html = window.katex.renderToString(tex, {
          throwOnError: false,
          strict: 'ignore',
          trust: false,
          displayMode: !!display,
          output: 'html',
          macros: MATH_MACROS
        });
      } catch (err) {
        html = '<code class="math-error">' + escapeHtml(tex) + '</code>';
      }
      store.push(html);
      return '@@MATH' + index + '@@';
    }

    text = text.replace(/\$\$([\s\S]*?)\$\$/g, function (_, tex) { return put(tex, true); });
    text = text.replace(/\\\[([\s\S]*?)\\\]/g, function (_, tex) { return put(tex, true); });
    text = text.replace(/\\\(([\s\S]*?)\\\)/g, function (_, tex) { return put(tex, false); });
    text = text.replace(/\$([^\n$]+?)\$/g, function (_, tex) { return put(tex, false); });

    let html = window.marked.parse(text);
    html = html.replace(/@@MATH(\d+)@@/g, function (_, index) { return store[Number(index)] || ''; });
    return html.trim();
  }

  function answerRowsHtml(q) {
    return (q.answer || []).map(function (line) {
      const text = String(line).trim();
      const match = text.match(/^答案\s*(（[^）]*）|\([^)]*\))?\s*[：:]\s*([\s\S]*)$/);
      if (!match) {
        return '<div class="answer-row"><div class="answer-value">' + renderMarkdown(text) + '</div></div>';
      }
      const label = '答案' + (match[1] || '');
      const value = (match[2] || '').trim();
      let valueHtml = value ? renderMarkdown(value) : '';
      // Answers are single-line values; keep them inline with the label chip.
      valueHtml = valueHtml.replace(/^<p>([\s\S]*)<\/p>$/, '$1');
      return '<div class="answer-row"><span class="answer-label">' + escapeHtml(label) + '</span><div class="answer-value">' + valueHtml + '</div></div>';
    }).join('');
  }

  function answerPanelInner(q) {
    const answerHtml = answerRowsHtml(q);
    return '' +
      '<div class="answer-head"><span class="answer-kicker">参考答案</span><span class="answer-note">开源作者推导 · 非官方答案</span></div>' +
      (answerHtml ? '<div class="answer-summary">' + answerHtml + '</div>' : '') +
      '<div class="solution">' + renderMarkdown(q.solutionMd) + '</div>';
  }

  /* ---------- data helpers ---------- */
  const TYPE_CLASS = { '单选': 'single', '多选': 'multi', '填空': 'fill', '解答': 'solve', '选做': 'optional' };
  const COVER_VARIANTS = {
    '全国卷': 'green',
    '北京': 'clay',
    '上海': 'blue',
    '天津': 'gold'
  };
  const GLYPHS = ['∑', '∫', 'π', '√', '∞', 'Δ', 'θ', 'λ'];

  function paperOrder(a, b) {
    const score = p => p.category === '高考真题' && p.guangxi ? 0 : (p.category === '高考真题' ? 1 : 2);
    return score(a) - score(b) || b.year - a.year || a.title.localeCompare(b.title, 'zh-Hans-CN');
  }

  const ORDERED_PAPERS = [...PAPERS].sort(paperOrder);
  const TEXT_ORDERED = ORDERED_PAPERS.filter(p => p.kind === 'text');

  function filterLabel(filter) {
    return { all: '全部', guangxi: '广西适用', 'new': '新高考', old: '旧高考', school: '学校模拟' }[filter] || '全部';
  }

  function paperMatches(p) {
    if (state.filter === 'guangxi' && !p.guangxi) return false;
    if (state.filter === 'new' && !(p.track || '').startsWith('新高考')) return false;
    if (state.filter === 'old' && !(p.track || '').includes('旧高考')) return false;
    if (state.filter === 'school' && p.category !== '学校模拟') return false;
    if (state.year !== 'all' && String(p.year) !== String(state.year)) return false;
    return true;
  }

  function filteredPapers() {
    return ORDERED_PAPERS.filter(paperMatches);
  }

  function coverVariant(p) {
    return COVER_VARIANTS[p.region] || 'green';
  }

  function glyphFor(p) {
    let hash = 0;
    for (let i = 0; i < p.id.length; i++) hash = (hash * 31 + p.id.charCodeAt(i)) >>> 0;
    return GLYPHS[hash % GLYPHS.length];
  }

  function coverHtml(p, cls) {
    if (p.kind === 'images') {
      return '<div class="paper-cover cover-image ' + (cls || '') + '">' +
        '<img src="' + escapeHtml(p.questionPages[0]) + '" alt="' + escapeHtml(p.title) + ' 第 1 页" loading="lazy" decoding="async">' +
        '<span class="cover-image-shade"></span>' +
        '<span class="image-badge">' + icon('file') + '图片版</span>' +
      '</div>';
    }
    return '<div class="paper-cover cover-' + coverVariant(p) + ' ' + (cls || '') + '">' +
      '<span class="cover-track">' + escapeHtml(p.track || '') + '</span>' +
      '<span class="cover-year">' + p.year + '</span>' +
      '<span class="cover-subject">数学</span>' +
      '<span class="cover-volume">' + escapeHtml(p.volume) + '</span>' +
      '<span class="cover-glyph" aria-hidden="true">' + glyphFor(p) + '</span>' +
    '</div>';
  }

  /* ---------- shell ---------- */
  function getRoute() {
    const raw = location.hash.replace(/^#\/?/, '');
    if (!raw) return { name: 'home' };
    if (raw.startsWith('paper/')) {
      let id = raw.slice(6);
      try { id = decodeURIComponent(id); } catch (err) { /* ignore */ }
      return { name: 'paper', id: id };
    }
    if (raw === 'mistakes') return { name: 'mistakes' };
    if (raw === 'bookmarks') return { name: 'bookmarks' };
    return { name: 'home' };
  }

  function themeButtonHtml() {
    const dark = state.theme === 'dark';
    return '<button type="button" class="icon-btn" data-action="theme" aria-label="' + (dark ? '切换到浅色模式' : '切换到深色模式') + '" title="' + (dark ? '浅色模式' : '深色模式') + '">' +
      icon(dark ? 'sun' : 'moon') +
      '</button>';
  }

  function headerHtml(route) {
    const isPaper = route.name === 'paper';
    const homeActive = route.name === 'home' || isPaper;
    return '<header class="site-header">' +
      '<div class="header-inner">' +
        '<a class="brand" href="#/" data-clear-search aria-label="桂数题库首页">' +
          '<span class="brand-seal" aria-hidden="true">桂</span>' +
          '<span class="brand-text"><strong>桂数题库</strong><small>GUANGXI MATH</small></span>' +
        '</a>' +
        (route.name === 'home' ? '' :
          '<form class="header-search" id="header-search-form" role="search">' +
            icon('search') +
            '<input id="header-search" type="search" name="q" autocomplete="off" placeholder="搜题：双曲线、导数、概率…" value="' + escapeHtml(state.search) + '" aria-label="搜索题目">' +
          '</form>') +
        '<nav class="main-nav" aria-label="主导航">' +
          '<a class="nav-link' + (homeActive ? ' is-active' : '') + '" href="#/" data-clear-search data-nav="library" aria-label="试卷库"' + (homeActive ? ' aria-current="page"' : '') + '>' + icon('book') + '<span class="nav-label">试卷库</span></a>' +
          '<a class="nav-link' + (route.name === 'mistakes' ? ' is-active' : '') + '" href="#/mistakes" data-nav="mistakes" aria-label="错题本"' + (route.name === 'mistakes' ? ' aria-current="page"' : '') + '>' + icon('flag') + '<span class="nav-label">错题本</span><span class="nav-count" id="header-mistake-count"></span></a>' +
          '<a class="nav-link' + (route.name === 'bookmarks' ? ' is-active' : '') + '" href="#/bookmarks" data-nav="bookmarks" aria-label="收藏"' + (route.name === 'bookmarks' ? ' aria-current="page"' : '') + '>' + icon('bookmark') + '<span class="nav-label">收藏</span><span class="nav-count" id="header-bookmark-count"></span></a>' +
        '</nav>' +
        '<div class="header-actions">' + themeButtonHtml() + '</div>' +
      '</div>' +
    '</header>';
  }

  function footerHtml() {
    return '<footer class="site-footer">' +
      '<div class="footer-main">' +
        '<div class="footer-brand">' +
          '<a class="brand brand-footer" href="#/" data-clear-search><span class="brand-seal" aria-hidden="true">桂</span><span class="brand-text"><strong>桂数题库</strong><small>广西高考数学真题库</small></span></a>' +
          '<p>把近年真题收进一个轻量的题库：先做题，再展开答案与解析。</p>' +
        '</div>' +
        '<div class="footer-col">' +
          '<h4>内容来源</h4>' +
          '<a href="https://github.com/LightYourJourney/gaokao-math-latex" target="_blank" rel="noopener noreferrer">gaokao-math-latex（CC BY 4.0）' + icon('arrowRight') + '</a>' +
          '<a href="https://github.com/deekur/gaokaomath" target="_blank" rel="noopener noreferrer">deekur/gaokaomath 原卷 PDF' + icon('arrowRight') + '</a>' +
          '<a href="http://www.diebian.net/gaokao/173110.html" target="_blank" rel="noopener noreferrer">2026 南宁二模 · 蝶变志愿' + icon('arrowRight') + '</a>' +
          '<a href="https://www.diebian.net/gaokao/173048.html" target="_blank" rel="noopener noreferrer">2026 广西跨市联考 · 蝶变志愿' + icon('arrowRight') + '</a>' +
          '<a href="http://www.diebian.net/gaokao/131996.html" target="_blank" rel="noopener noreferrer">2026 成都七中入学考 · 蝶变志愿' + icon('arrowRight') + '</a>' +
        '</div>' +
        '<div class="footer-col">' +
          '<h4>使用说明</h4>' +
          '<span>解析为开源作者独立推导，非官方标准答案。</span>' +
          '<span>试题版权归原作者及考试机构所有，仅供个人学习。</span>' +
          '<span>真题配图已按原卷尽量补齐，版权归原考试机构所有。</span>' +
        '</div>' +
      '</div>' +
      '<div class="footer-bottom"><span>收录 ' + DATA.meta.stats.papers + ' 套试卷 · ' + DATA.meta.stats.questions + ' 道真题 · 支持在线判分</span><span>桂数题库 · 为广西考生整理</span></div>' +
    '</footer>';
  }

  function updateHeaderCounts() {
    const mc = document.getElementById('header-mistake-count');
    const bc = document.getElementById('header-bookmark-count');
    if (mc) {
      mc.textContent = state.mistakes.size ? String(state.mistakes.size) : '';
      mc.hidden = state.mistakes.size === 0;
    }
    if (bc) {
      bc.textContent = state.bookmarks.size ? String(state.bookmarks.size) : '';
      bc.hidden = state.bookmarks.size === 0;
    }
  }

  function applyTheme(theme, save) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#111813' : '#f5f1e7');
    if (save) {
      try { localStorage.setItem(STORAGE.theme, theme); } catch (err) { /* ignore */ }
    }
    const btn = document.querySelector('.header-actions [data-action="theme"]');
    if (btn) {
      btn.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
      const label = theme === 'dark' ? '切换到浅色模式' : '切换到深色模式';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label.replace('切换到', ''));
    }
  }

  function emptyState(glyph, title, text, buttonHtml) {
    return '<div class="empty-state">' +
      '<div class="empty-glyph" aria-hidden="true">' + glyph + '</div>' +
      '<h3>' + title + '</h3>' +
      '<p>' + text + '</p>' +
      (buttonHtml || '') +
    '</div>';
  }

  /* ---------- home ---------- */
  function renderFilterChips() {
    const types = [['all', '全部'], ['guangxi', '广西适用'], ['new', '新高考'], ['old', '旧高考'], ['school', '学校模拟']];
    const years = ['all', ...DATA.meta.stats.years.slice().sort((a, b) => b - a)];
    return '<div class="filter-block">' +
      '<div class="filter-row" role="group" aria-label="按类型筛选">' +
        '<span class="filter-label">类型</span>' +
        '<div class="chip-scroll">' +
          types.map(function (item) {
            return '<button type="button" class="chip' + (state.filter === item[0] ? ' is-active' : '') + '" data-action="filter-type" data-filter="' + item[0] + '" aria-pressed="' + (state.filter === item[0]) + '">' + item[1] + '</button>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<div class="filter-row" role="group" aria-label="按年份筛选">' +
        '<span class="filter-label">年份</span>' +
        '<div class="chip-scroll">' +
          years.map(function (year) {
            const active = String(state.year) === String(year);
            return '<button type="button" class="chip chip-year' + (active ? ' is-active' : '') + '" data-action="filter-year" data-year="' + year + '" aria-pressed="' + active + '">' + (year === 'all' ? '全部' : year) + '</button>';
          }).join('') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function paperCardHtml(p) {
    const bookmarked = state.bookmarks.has(p.id);
    const metaLine = p.kind === 'images'
      ? (p.questionCount + ' 题 · ' + p.pageCount + ' 页图片')
      : (p.questionCount + ' 题 · 含答案解析');
    return '<article class="paper-card">' +
      '<a class="paper-card-link" href="#/paper/' + encodeURIComponent(p.id) + '" aria-label="打开 ' + escapeHtml(p.title) + '">' +
        coverHtml(p) +
        (p.guangxi ? '<span class="paper-ribbon">广西适用</span>' : '') +
        '<div class="paper-body">' +
          '<div class="paper-kicker">' + escapeHtml(p.province) + ' · ' + escapeHtml(p.track) + '</div>' +
          '<h3>' + escapeHtml(p.title) + '</h3>' +
          '<p class="paper-desc">' + escapeHtml(p.note) + '</p>' +
          '<div class="paper-foot"><span>' + metaLine + '</span><span class="paper-enter">进入试卷 ' + icon('arrowRight') + '</span></div>' +
        '</div>' +
      '</a>' +
      '<button type="button" class="card-bookmark bookmark-btn' + (bookmarked ? ' is-active' : '') + '" data-action="toggle-bookmark" data-paper-id="' + p.id + '" aria-pressed="' + bookmarked + '" aria-label="' + (bookmarked ? '取消收藏试卷' : '收藏试卷') + '">' + icon('bookmark') + '</button>' +
    '</article>';
  }

  function renderPaperGrid(papers) {
    if (!papers.length) {
      return emptyState('∅', '这个筛选下暂时没有试卷', '换一个类型或年份，或者看看全部试卷。', '<button type="button" class="btn btn-primary" data-action="clear-filters">清除筛选</button>');
    }
    return '<div class="paper-grid">' + papers.map(paperCardHtml).join('') + '</div>';
  }

  function matchedImagePapers(tokens) {
    return ORDERED_PAPERS.filter(function (p) {
      if (p.kind !== 'images' || !paperMatches(p)) return false;
      const hay = [p.title, p.volume, p.province, p.keywords, p.note].join(' ').toLowerCase();
      return tokens.every(function (token) { return hay.indexOf(token) !== -1; });
    });
  }

  function matchedQuestions(tokens) {
    const resumes = [];
    for (const paper of TEXT_ORDERED) {
      if (!paperMatches(paper)) continue;
      for (const q of paper.questions) {
        if (tokens.every(function (token) { return q._haystack.indexOf(token) !== -1; })) {
          resumes.push({ q: q, paper: paper });
        }
      }
    }
    return resumes;
  }

  function searchResultsHtml() {
    const query = state.search.trim();
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!tokens.length) return renderPaperGrid(filteredPapers());

    const imageHits = matchedImagePapers(tokens);
    const hits = matchedQuestions(tokens);
    const limited = hits.slice(0, state.searchLimit);
    const more = hits.length - limited.length;

    let html = '<div class="search-summary">' +
      '<div><span class="eyebrow">题目检索</span><h2>“' + escapeHtml(query) + '”</h2><p>找到 <strong>' + hits.length + '</strong> 道相关题目' + (imageHits.length ? '，另有 <strong>' + imageHits.length + '</strong> 套图片版试卷相关' : '') + '</p></div>' +
      '<button type="button" class="text-btn" data-action="clear-search">' + icon('close') + '清除搜索</button>' +
    '</div>';

    if (imageHits.length) {
      html += '<div class="search-section-title"><span>相关试卷</span><small>图片版，答案在试卷内</small></div>' + renderPaperGrid(imageHits);
    }

    if (!hits.length) {
      html += emptyState('⌕', '没有找到相关题目', '换个关键词试试，比如“双曲线”“导数”“数列”“概率”。', '<button type="button" class="btn btn-ghost" data-action="clear-search">清除搜索</button>');
      return html;
    }

    html += '<div class="search-section-title"><span>题目结果</span><small>' + (more ? '先显示 ' + limited.length + ' 道' : '共 ' + hits.length + ' 道') + '</small></div>';
    html += '<div class="question-list">' + limited.map(function (item) {
      return questionCardHtml(item.q, item.paper, { context: 'search', showPaper: true });
    }).join('') + '</div>';
    if (more) {
      html += '<div class="load-more-wrap"><button type="button" class="btn btn-outline" data-action="search-more">加载更多题目（还有 ' + more + ' 道）</button></div>';
    }
    return html;
  }

  function renderHomeResults() {
    const host = document.getElementById('library-results');
    if (!host) return;
    host.innerHTML = searchResultsHtml();
    paintSearchInputs();
  }

  function paintSearchInputs() {
    const hero = document.getElementById('hero-search');
    if (hero && hero.value !== state.search) hero.value = state.search;
    const header = document.getElementById('header-search');
    if (header && header.value !== state.search) header.value = state.search;
  }

  function heroSheetHtml(p, index) {
    const variant = ['green', 'gold', 'blue'][index % 3];
    return '<a class="hero-sheet hero-sheet-' + (index + 1) + ' cover-' + variant + '" href="#/paper/' + encodeURIComponent(p.id) + '">' +
      '<span class="hero-sheet-track">' + escapeHtml(p.track) + '</span>' +
      '<span class="hero-sheet-year">' + p.year + '</span>' +
      '<span class="hero-sheet-title">' + escapeHtml(p.volume) + '</span>' +
      '<span class="hero-sheet-sub">数学 · 含答案解析</span>' +
      '<span class="hero-sheet-glyph" aria-hidden="true">数</span>' +
    '</a>';
  }

  function renderHome() {
    state.route = { name: 'home' };
    document.title = DATA.meta.title;
    const stats = DATA.meta.stats;
    const heroPapers = ORDERED_PAPERS.filter(p => p.guangxi && p.category === '高考真题' && p.kind === 'text').slice(0, 3);
    const yearsLabel = stats.years.length ? stats.years[0] + '—' + stats.years[stats.years.length - 1] : '';
    const suggestions = ['双曲线', '导数', '数列', '概率', '立体几何'];
    const home = '<section class="hero">' +
      '<div class="hero-inner">' +
        '<div class="hero-copy">' +
          '<div class="eyebrow hero-eyebrow">' + icon('sparkle') + yearsLabel + ' · 广西考生数学题库</div>' +
          '<h1>广西高考数学，<br><em>真题</em>一库刷透。</h1>' +
          '<p class="hero-sub">广西适用卷、全国卷与名校模拟卷。选择题点选项作答，单题提交或统一判分，解析默认收起。</p>' +
          '<form class="hero-search" id="hero-search-form" role="search">' +
            icon('search') +
            '<input id="hero-search" type="search" name="q" autocomplete="off" placeholder="搜题：双曲线、导数、概率…" value="' + escapeHtml(state.search) + '" aria-label="搜索题目">' +
            '<button type="submit" class="hero-search-btn">搜索</button>' +
          '</form>' +
          '<div class="search-suggest"><span>试试</span>' +
            suggestions.map(t => '<button type="button" class="suggest-btn" data-action="suggest" data-query="' + t + '">' + t + '</button>').join('') +
          '</div>' +
          '<div class="stats-row">' +
            '<div class="stat"><strong>' + stats.papers + '</strong><span>套试卷</span></div>' +
            '<div class="stat"><strong>' + stats.questions + '</strong><span>道真题</span></div>' +
            '<div class="stat"><strong>' + stats.guangxiPapers + '</strong><span>套广西适用</span></div>' +
            '<div class="stat"><strong>' + (stats.choiceQuestions || 0) + '</strong><span>道选择题可判分</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="hero-art" aria-label="快捷进入最新广西真题">' + heroPapers.map(heroSheetHtml).join('') + '</div>' +
      '</div>' +
      '<div class="hero-rule" aria-hidden="true"></div>' +
    '</section>' +
    '<section class="library" id="library">' +
      '<div class="library-head">' +
        '<div><div class="eyebrow">PAPER LIBRARY</div><h2>试卷库</h2></div>' +
        '<p>按年份从新到旧排列；广西适用卷优先。</p>' +
      '</div>' +
      '<div class="notice-strip">' +
        icon('info') +
        '<p><strong>广西卷型提示：</strong>2024—2026 年使用全国二卷（新课标Ⅱ卷，19 题）；2022—2023 年使用全国甲卷理科（23 题，含选做题）。</p>' +
      '</div>' +
      renderFilterChips() +
      '<div id="library-results" class="library-results">' + searchResultsHtml() + '</div>' +
    '</section>' +
    '<section class="trust-band" aria-label="题库说明">' +
      '<div class="trust-item"><span class="trust-num">01</span><h3>点选作答</h3><p>选择题点选即答，提交后立刻判分；也可以整卷选完再统一提交。</p></div>' +
      '<div class="trust-item"><span class="trust-num">02</span><h3>卷型对齐广西</h3><p>新高考 19 题卷与旧高考全国甲卷理科都在，方便按阶段练。</p></div>' +
      '<div class="trust-item"><span class="trust-num">03</span><h3>来源留痕</h3><p>真题来自开源题库，模拟卷标的原始公开页面；解析非官方标准答案。</p></div>' +
    '</section>';

    app.innerHTML = headerHtml({ name: 'home' }) + '<main id="main" tabindex="-1">' + home + '</main>' + footerHtml();
    updateHeaderCounts();
    applyTheme(state.theme, false);
    if (state.jumpToResults) {
      state.jumpToResults = false;
      setTimeout(scrollToResults, 30);
    }
  }

  function scrollToResults() {
    const library = document.getElementById('library');
    if (library) library.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- interactive choices ---------- */
  function isChoiceQuestion(q) {
    return !!(q && Array.isArray(q.options) && q.options.length === 4 && Array.isArray(q.correctOptions) && q.correctOptions.length);
  }

  function choiceQuestionsOf(paper) {
    return (paper.questions || []).filter(isChoiceQuestion);
  }

  function savePractice() {
    writeJSON(STORAGE.practice, state.practice);
  }

  function gradeChoice(q, selected) {
    const have = [...new Set(selected)].sort();
    const want = [...q.correctOptions].sort();
    return {
      selected: have,
      correct: have.length === want.length && have.every(function (label, i) { return label === want[i]; })
    };
  }

  function choiceFeedbackHtml(q, record) {
    if (!record || !record.submitted) return '';
    const selected = (record.selected || []).slice().sort();
    const correctLabels = q.correctOptions.join('、');
    const selectedLabels = selected.join('、');
    let tone = 'wrong';
    let title = '答错了';
    if (record.correct) {
      tone = 'correct';
      title = '答对了！';
    } else if (!selected.length) {
      tone = 'unanswered';
      title = '未作答';
    } else if (q.type === '多选' && selected.every(function (label) { return q.correctOptions.includes(label); })) {
      title = '少选，未全对';
    }
    const detail = '正确答案：' + correctLabels + (!record.correct && selected.length ? ' · 你选了：' + selectedLabels : '');
    return '<div class="choice-feedback is-' + tone + '" role="status" aria-live="polite" tabindex="-1" data-feedback-for="' + q.id + '">' +
      '<span class="feedback-icon">' + icon(tone === 'correct' ? 'check' : (tone === 'unanswered' ? 'info' : 'close')) + '</span>' +
      '<div class="feedback-copy"><strong>' + title + '</strong><p>' + detail + '</p></div>' +
    '</div>';
  }

  function choiceOptionsHtml(q, record) {
    const selected = new Set((record && record.selected) || []);
    const graded = !!(record && record.submitted);
    const isMulti = q.type === '多选';
    const hasImages = q.options.some(function (opt) { return /!\[[^\]]*\]\([^)]+\)/.test(opt.md); });
    const listClass = 'choice-list' + (isMulti ? ' is-multi' : '') + (hasImages ? ' image-options' : '') + (graded ? ' is-graded' : '');
    const optionsHtml = q.options.map(function (opt) {
      const letter = opt.label;
      const isSelected = selected.has(letter);
      const isCorrect = q.correctOptions.includes(letter);
      const inputId = 'choice-' + q.id + '-' + letter;
      let optionClass = 'choice-option';
      if (isSelected) optionClass += ' is-selected';
      if (graded && isCorrect) optionClass += ' is-correct';
      if (graded && isSelected && !isCorrect) optionClass += ' is-wrong';
      return '<label class="' + optionClass + '" for="' + inputId + '">' +
        '<input id="' + inputId + '" class="choice-input" type="' + (isMulti ? 'checkbox' : 'radio') + '" name="choice-' + q.id + '" value="' + letter + '" data-choice-qid="' + q.id + '"' +
          ' data-choice-label="' + letter + '"' +
          (isSelected ? ' checked' : '') + (graded ? ' disabled' : '') + '>' +
        '<span class="choice-letter" aria-hidden="true">' + letter + '</span>' +
        '<div class="choice-text">' + renderMarkdown(opt.md) + '</div>' +
      '</label>';
    }).join('');
    return '<div class="' + listClass + '" role="' + (isMulti ? 'group' : 'radiogroup') + '" aria-label="第 ' + q.number + ' 题选项">' + optionsHtml + '</div>';
  }

  function choiceAreaHtml(q, record) {
    return '<div class="choice-area">' + choiceOptionsHtml(q, record) + choiceFeedbackHtml(q, record) + '</div>';
  }

  function choiceStats(paper) {
    const questions = choiceQuestionsOf(paper);
    const stats = { total: questions.length, selected: 0, submitted: 0, correct: 0, wrong: 0, unanswered: 0, remaining: 0, hasActivity: false };
    for (const q of questions) {
      const record = state.practice[q.id];
      if (record && record.selected.length) stats.selected++;
      if (record && record.submitted) {
        stats.submitted++;
        if (record.correct) stats.correct++;
        else if (record.selected.length) stats.wrong++;
        else stats.unanswered++;
      }
    }
    stats.remaining = stats.total - stats.submitted;
    stats.hasActivity = stats.selected > 0 || stats.submitted > 0;
    return stats;
  }

  function toolbarInfoHtml(paper) {
    const stats = choiceStats(paper);
    if (!stats.total) return '共 <strong>' + paper.questions.length + '</strong> 题';
    return '<span class="toolbar-stat">选择题：已选 <strong>' + stats.selected + '</strong>/<strong>' + stats.total + '</strong></span>' +
      '<span class="toolbar-stat">已提交 <strong>' + stats.submitted + '</strong>/<strong>' + stats.total + '</strong></span>' +
      '<span class="toolbar-stat">答对 <strong>' + stats.correct + '</strong></span>';
  }

  function updateToolbarStats() {
    if (state.route.name !== 'paper') return;
    const paper = PAPER_MAP.get(state.route.id);
    if (!paper || paper.kind !== 'text') return;
    const stats = choiceStats(paper);
    const info = document.querySelector('.paper-toolbar .toolbar-info');
    if (info) info.innerHTML = toolbarInfoHtml(paper);
    const batchBtn = document.querySelector('[data-action="submit-all-choices"]');
    if (batchBtn) {
      batchBtn.disabled = stats.total === 0 || stats.remaining === 0;
      batchBtn.textContent = stats.total && stats.remaining === 0 ? '已全部提交' : '统一提交选择题';
    }
    const resetAllBtn = document.querySelector('[data-action="reset-all-choices"]');
    if (resetAllBtn) resetAllBtn.hidden = !stats.hasActivity;
  }

  function submitChoice(qid) {
    const q = QUESTION_MAP.get(qid);
    if (!q || !isChoiceQuestion(q)) return;
    const record = state.practice[qid];
    if (!record || !record.selected.length || record.submitted) return;
    const graded = gradeChoice(q, record.selected);
    state.practice[qid] = { selected: graded.selected, submitted: true, correct: graded.correct };
    savePractice();
    state.focusChoiceQid = qid;
    renderRoute({ scroll: false });
  }

  function submitAllChoices() {
    if (state.route.name !== 'paper') return;
    const paper = PAPER_MAP.get(state.route.id);
    if (!paper || paper.kind !== 'text') return;
    const questions = choiceQuestionsOf(paper);
    const pending = questions.filter(function (q) {
      const record = state.practice[q.id];
      return !(record && record.submitted);
    });
    if (!pending.length) return;
    const unanswered = pending.filter(function (q) {
      const record = state.practice[q.id];
      return !(record && record.selected.length);
    });
    if (unanswered.length && !window.confirm('还有 ' + unanswered.length + ' 道选择题未作答，提交后会按未作答处理。继续统一提交吗？')) {
      return;
    }
    for (const q of pending) {
      const record = state.practice[q.id] || { selected: [] };
      const graded = gradeChoice(q, record.selected || []);
      state.practice[q.id] = { selected: graded.selected, submitted: true, correct: graded.correct };
    }
    savePractice();
    const stats = choiceStats(paper);
    let summary = '答对 ' + stats.correct;
    if (stats.wrong) summary += ' · 答错 ' + stats.wrong;
    if (stats.unanswered) summary += ' · 未答 ' + stats.unanswered;
    showToast('选择题已提交 · ' + summary);
    state.focusChoiceQid = '__toolbar__';
    renderRoute({ scroll: false });
  }

  function resetChoice(qid) {
    if (!state.practice[qid]) return;
    delete state.practice[qid];
    state.revealed.delete(qid);
    savePractice();
    state.focusChoiceQid = qid;
    renderRoute({ scroll: false });
  }

  function resetAllChoices() {
    if (state.route.name !== 'paper') return;
    const paper = PAPER_MAP.get(state.route.id);
    if (!paper || paper.kind !== 'text') return;
    const active = choiceQuestionsOf(paper).some(function (q) { return !!state.practice[q.id]; });
    if (!active) return;
    if (!window.confirm('清空本卷所有选择题的选择和判分记录，重新做一遍？')) return;
    for (const q of choiceQuestionsOf(paper)) {
      delete state.practice[q.id];
      state.revealed.delete(q.id);
    }
    savePractice();
    state.focusChoiceQid = '__toolbar__';
    renderRoute({ scroll: false });
  }

  /* ---------- questions ---------- */
  function questionCardHtml(q, paper, options) {
    const opts = options || {};
    const open = state.revealed.has(q.id);
    const mistake = state.mistakes.has(q.id);
    const isChoice = isChoiceQuestion(q);
    const choiceRecord = isChoice ? state.practice[q.id] : null;
    const choiceGraded = !!(choiceRecord && choiceRecord.submitted);
    const choiceSelected = !!(choiceRecord && choiceRecord.selected.length);
    const submitDisabled = !isChoice || choiceGraded || !choiceSelected;
    const context = opts.context || 'paper';
    const showPaper = !!opts.showPaper;
    const points = q.points ? '<span class="q-points">' + q.points + ' 分</span>' : '';
    const tags = (q.tags || []).slice(0, 2).map(function (tag) {
      return '<button type="button" class="q-tag" data-action="suggest" data-query="' + escapeHtml(tag) + '">' + escapeHtml(tag) + '</button>';
    }).join('');
    const contentHtml = isChoice
      ? '<div class="q-content q-stem">' + renderMarkdown(q.stemMd) + '</div>' + choiceAreaHtml(q, choiceRecord)
      : '<div class="q-content">' + renderMarkdown(q.questionMd) + '</div>';
    const choiceActions = isChoice
      ? (choiceGraded
        ? '<button type="button" class="btn btn-ghost reset-choice" data-action="reset-choice" data-qid="' + q.id + '">' + icon('refresh') + '<span class="btn-label">重新作答</span></button>'
        : '<button type="button" class="btn btn-primary submit-choice" data-action="submit-choice" data-qid="' + q.id + '"' + (submitDisabled ? ' disabled' : '') + '>提交本题</button>')
      : '';
    const answerButtonClass = isChoice ? 'btn btn-ghost answer-toggle' : 'btn btn-primary answer-toggle';
    return '<article class="q-card' + (open ? ' is-open' : '') + (isChoice ? ' is-choice' : '') + (choiceGraded ? ' is-graded' : '') + '" data-qid="' + q.id + '" id="q-' + q.id + '">' +
      '<header class="q-head">' +
        '<div class="q-number"><span class="q-index">' + String(q.number).padStart(2, '0') + '</span><span class="q-unit">题</span></div>' +
        '<div class="q-meta">' +
          (showPaper ? '<a class="q-paper-link" href="#/paper/' + encodeURIComponent(paper.id) + '">' + escapeHtml(paper.title) + '</a>' : '') +
          '<span class="type-badge type-' + (TYPE_CLASS[q.type] || 'solve') + '">' + escapeHtml(q.typeLabel) + '</span>' +
          points + tags +
          '<span class="q-status" data-q-status' + (mistake ? '' : ' hidden') + '>' + icon('flag') + '错题</span>' +
        '</div>' +
      '</header>' +
      contentHtml +
      '<div class="q-actions">' +
        choiceActions +
        '<button type="button" class="' + answerButtonClass + '" data-action="toggle-answer" aria-expanded="' + open + '" aria-controls="answer-' + q.id + '">' +
          '<span class="answer-toggle-label">' + (open ? '收起解析' : '查看解析') + '</span>' + icon('chevron', 'chevron') +
        '</button>' +
        '<button type="button" class="btn btn-ghost mistake-toggle' + (mistake ? ' is-active' : '') + '" data-action="toggle-mistake" data-qid="' + q.id + '" data-context="' + context + '" aria-pressed="' + mistake + '">' +
          icon('flag') + '<span class="btn-label">' + (mistake ? (context === 'mistakes' ? '移出错题本' : '已加入错题') : '加入错题') + '</span>' +
        '</button>' +
        (showPaper ? '<a class="btn btn-ghost btn-open-paper" href="#/paper/' + encodeURIComponent(paper.id) + '">查看原卷' + icon('arrowRight') + '</a>' : '') +
      '</div>' +
      '<div class="answer-panel" id="answer-' + q.id + '" data-rendered="' + (open ? 'true' : 'false') + '"' + (open ? '' : ' hidden') + '>' +
        (open ? answerPanelInner(q) : '') +
      '</div>' +
    '</article>';
  }

  function paintAnswerCard(card, open) {
    const qid = card.getAttribute('data-qid');
    const q = QUESTION_MAP.get(qid);
    if (!q) return;
    const panel = card.querySelector('.answer-panel');
    const button = card.querySelector('.answer-toggle');
    const label = card.querySelector('.answer-toggle-label');
    if (open) {
      if (panel.getAttribute('data-rendered') !== 'true') {
        panel.innerHTML = answerPanelInner(q);
        panel.setAttribute('data-rendered', 'true');
      }
      panel.hidden = false;
      card.classList.add('is-open');
      if (label) label.textContent = '收起解析';
      if (button) button.setAttribute('aria-expanded', 'true');
      state.revealed.add(qid);
    } else {
      panel.hidden = true;
      card.classList.remove('is-open');
      if (label) label.textContent = '查看解析';
      if (button) button.setAttribute('aria-expanded', 'false');
      state.revealed.delete(qid);
    }
  }

  function paintMistakeButtons(qid) {
    const active = state.mistakes.has(qid);
    document.querySelectorAll('.mistake-toggle[data-qid="' + qid + '"]').forEach(function (btn) {
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      const context = btn.getAttribute('data-context');
      const label = btn.querySelector('.btn-label');
      if (label) label.textContent = active ? (context === 'mistakes' ? '移出错题本' : '已加入错题') : '加入错题';
    });
    document.querySelectorAll('.q-card[data-qid="' + qid + '"]').forEach(function (card) {
      const status = card.querySelector('.q-status');
      if (status) status.hidden = !active;
    });
  }

  /* ---------- paper detail ---------- */
  function questionListHtml(paper) {
    return '<div class="question-list" data-paper-id="' + paper.id + '">' +
      paper.questions.map(q => questionCardHtml(q, paper, { context: 'paper' })).join('') +
    '</div>';
  }

  function imagePanelHtml(paper, kind) {
    const pages = kind === 'answer' ? paper.answerPages : paper.questionPages;
    return pages.map(function (src, index) {
      return '<button type="button" class="page-card" data-action="open-lightbox" data-paper-id="' + paper.id + '" data-kind="' + kind + '" data-index="' + index + '" aria-label="放大' + (kind === 'answer' ? '答案' : '试题') + '第 ' + (index + 1) + ' 页">' +
        '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(paper.title) + ' ' + (kind === 'answer' ? '参考答案' : '试题') + '第 ' + (index + 1) + ' 页" loading="lazy" decoding="async">' +
        '<span class="page-label"><span>' + (kind === 'answer' ? '答案' : '试题') + ' · 第 ' + (index + 1) + ' 页</span>' + icon('zoom') + '</span>' +
      '</button>';
    }).join('');
  }

  function imagePaperHtml(paper) {
    const currentTab = state.imageTabs.get(paper.id) || 'question';
    return '<div class="image-paper">' +
      '<div class="image-tabs" role="tablist" aria-label="切换试题或答案">' +
        '<button type="button" class="image-tab' + (currentTab === 'question' ? ' is-active' : '') + '" role="tab" aria-selected="' + (currentTab === 'question') + '" data-action="image-tab" data-paper-id="' + paper.id + '" data-tab="question">' + icon('file') + '试题<span>' + paper.questionPages.length + ' 页</span></button>' +
        '<button type="button" class="image-tab' + (currentTab === 'answer' ? ' is-active' : '') + '" role="tab" aria-selected="' + (currentTab === 'answer') + '" data-action="image-tab" data-paper-id="' + paper.id + '" data-tab="answer">' + icon('check') + '参考答案<span>' + paper.answerPages.length + ' 页</span></button>' +
      '</div>' +
      '<div class="image-hint">' + icon('zoom') + '点击图片放大查看；手机上也可以长按保存。</div>' +
      '<div class="image-panel" data-image-panel="question"' + (currentTab === 'question' ? '' : ' hidden') + '>' + imagePanelHtml(paper, 'question') + '</div>' +
      '<div class="image-panel" data-image-panel="answer"' + (currentTab === 'answer' ? '' : ' hidden') + '>' + imagePanelHtml(paper, 'answer') + '</div>' +
    '</div>';
  }

  function detailHeroHtml(paper) {
    const bookmarked = state.bookmarks.has(paper.id);
    const kindMeta = paper.kind === 'images' ? (paper.pageCount + ' 页图片') : (paper.questionCount + ' 题');
    const sourceLabel = paper.kind === 'images' ? '查看原始公开页面' : '查看开源题库原文';
    return '<section class="detail-hero">' +
      '<div class="detail-cover-wrap">' +
        coverHtml(paper, 'detail-cover') +
        (paper.guangxi ? '<span class="detail-ribbon">广西适用</span>' : '') +
      '</div>' +
      '<div class="detail-info">' +
        '<div class="detail-topline">' +
          '<span class="category-pill">' + escapeHtml(paper.category) + '</span>' +
          '<span class="category-pill ghost">' + escapeHtml(paper.track) + '</span>' +
        '</div>' +
        '<h1>' + escapeHtml(paper.title) + '</h1>' +
        '<p class="detail-note">' + escapeHtml(paper.note) + '</p>' +
        '<dl class="detail-meta">' +
          '<div><dt>年份</dt><dd>' + paper.year + '</dd></div>' +
          '<div><dt>卷型</dt><dd>' + escapeHtml(paper.volume) + '</dd></div>' +
          '<div><dt>适用</dt><dd>' + escapeHtml(paper.applicable) + '</dd></div>' +
          '<div><dt>题量</dt><dd>' + kindMeta + '</dd></div>' +
        '</dl>' +
        '<div class="detail-actions">' +
          '<button type="button" class="btn btn-primary bookmark-btn' + (bookmarked ? ' is-active' : '') + '" data-action="toggle-bookmark" data-paper-id="' + paper.id + '" aria-pressed="' + bookmarked + '">' +
            icon('bookmark') + '<span class="btn-label">' + (bookmarked ? '已收藏试卷' : '收藏试卷') + '</span>' +
          '</button>' +
          '<a class="btn btn-outline" href="' + escapeHtml(paper.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + sourceLabel + icon('arrowRight') + '</a>' +
        '</div>' +
      '</div>' +
    '</section>';
  }

  function paperPagerHtml(paper) {
    const index = ORDERED_PAPERS.findIndex(p => p.id === paper.id);
    const prev = index > 0 ? ORDERED_PAPERS[index - 1] : null;
    const next = index >= 0 && index < ORDERED_PAPERS.length - 1 ? ORDERED_PAPERS[index + 1] : null;
    return '<nav class="paper-pager" aria-label="上一套或下一套试卷">' +
      (prev ? '<a class="pager-link prev" href="#/paper/' + encodeURIComponent(prev.id) + '"><span class="pager-dir">' + icon('arrowLeft') + '上一套</span><strong>' + escapeHtml(prev.shortTitle) + '</strong></a>' : '<span class="pager-link is-disabled"></span>') +
      (next ? '<a class="pager-link next" href="#/paper/' + encodeURIComponent(next.id) + '"><span class="pager-dir">下一套' + icon('arrowRight') + '</span><strong>' + escapeHtml(next.shortTitle) + '</strong></a>' : '<span class="pager-link is-disabled"></span>') +
    '</nav>';
  }

  function sourceBoxHtml(paper) {
    return '<section class="source-box">' +
      '<span class="source-icon">' + icon('info') + '</span>' +
      '<div>' +
        '<h3>来源与说明</h3>' +
        (paper.kind === 'images'
          ? '<p>本套为图片版模拟卷，试题与参考答案均由公开页面整理，共 ' + paper.pageCount + ' 页。原始页面：<a href="' + escapeHtml(paper.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(paper.sourceName) + '</a>。</p>'
          : '<p>本题库试题与解析来自开源项目 <a href="https://github.com/LightYourJourney/gaokao-math-latex" target="_blank" rel="noopener noreferrer">gaokao-math-latex</a>（CC BY 4.0），题图据 <a href="https://github.com/deekur/gaokaomath" target="_blank" rel="noopener noreferrer">deekur/gaokaomath</a> 原卷 PDF 补齐。原始文件：<a href="' + escapeHtml(paper.sourceUrl) + '" target="_blank" rel="noopener noreferrer">在 GitHub 查看</a>。</p>') +
        '<p>解析由开源作者独立推导，<strong>不是官方标准答案</strong>；若与官方版本不一致，请以官方原卷与标准答案为准。</p>' +
      '</div>' +
    '</section>';
  }

  function renderPaper(id) {
    const paper = PAPER_MAP.get(id);
    state.route = { name: 'paper', id: id };
    if (!paper) {
      document.title = '试卷未找到 · 桂数题库';
      const missing = '<section class="page-shell"><div class="crumbs"><a href="#/">试卷库</a><span>/</span><span>未找到</span></div>' +
        emptyState('∅', '没有找到这套试卷', '它可能不在当前题库中，回到试卷库重新选择一套。', '<a class="btn btn-primary" href="#/">返回试卷库</a>') + '</section>';
      app.innerHTML = headerHtml(state.route) + '<main id="main" tabindex="-1">' + missing + '</main>' + footerHtml();
      updateHeaderCounts();
      applyTheme(state.theme, false);
      return;
    }

    document.title = paper.title + ' · 桂数题库';
    let body = '';
    if (paper.kind === 'text') {
      const stats = choiceStats(paper);
      body = '<div class="paper-toolbar" data-paper-id="' + paper.id + '">' +
        '<div class="toolbar-info">' + toolbarInfoHtml(paper) + '</div>' +
        '<div class="toolbar-actions">' +
          '<button type="button" class="toolbar-btn toolbar-btn-primary" data-action="submit-all-choices"' + (stats.total && stats.remaining > 0 ? '' : ' disabled') + (stats.total ? '' : ' hidden') + '>' + (stats.total && stats.remaining === 0 ? '已全部提交' : '统一提交选择题') + '</button>' +
          '<button type="button" class="toolbar-btn" data-action="toggle-all" data-mode="show">展开解析</button>' +
          '<button type="button" class="toolbar-btn" data-action="toggle-all" data-mode="hide">收起解析</button>' +
          '<button type="button" class="toolbar-btn toolbar-btn-icon" data-action="reset-all-choices" aria-label="重置本卷选择题" title="重置本卷选择题"' + (stats.hasActivity ? '' : ' hidden') + '>' + icon('refresh') + '<span>重置</span></button>' +
        '</div>' +
      '</div>' +
      questionListHtml(paper);
    } else {
      body = imagePaperHtml(paper);
    }

    const content = '<div class="page-shell paper-page">' +
      '<nav class="crumbs" aria-label="面包屑"><a href="#/" data-clear-search>试卷库</a><span>/</span><span>' + escapeHtml(paper.title) + '</span></nav>' +
      detailHeroHtml(paper) +
      (paper.kind === 'text'
        ? '<div class="reading-tip">' + icon('info') + '<span>选择题点选项作答：可以每做完一题点「提交本题」马上判分，也可以全部选完后用上方「统一提交选择题」。解析默认收起。</span></div>'
        : '') +
      body +
      paperPagerHtml(paper) +
      sourceBoxHtml(paper) +
    '</div>';

    app.innerHTML = headerHtml(state.route) + '<main id="main" tabindex="-1">' + content + '</main>' + footerHtml();
    updateHeaderCounts();
    applyTheme(state.theme, false);
  }

  /* ---------- mistakes / bookmarks ---------- */
  function pageHeaderHtml(eyebrow, title, description, sideHtml) {
    return '<div class="list-page-head">' +
      '<div><div class="eyebrow">' + eyebrow + '</div><h1>' + title + '</h1><p>' + description + '</p></div>' +
      (sideHtml || '') +
    '</div>';
  }

  function renderMistakes() {
    state.route = { name: 'mistakes' };
    document.title = '错题本 · 桂数题库';
    const groups = [];
    for (const paper of TEXT_ORDERED) {
      const qs = paper.questions.filter(q => state.mistakes.has(q.id));
      if (qs.length) groups.push({ paper: paper, qs: qs });
    }
    let body;
    if (!state.mistakes.size) {
      body = emptyState('✓', '错题本还是空的', '做题时点“加入错题”，这里就会帮你按试卷收好。', '<a class="btn btn-primary" href="#/" data-clear-search>去试卷库挑一套</a>');
    } else if (!groups.length) {
      body = emptyState('✓', '错题本已清空', '去试卷库里继续刷题吧。', '<a class="btn btn-primary" href="#/" data-clear-search>返回试卷库</a>');
    } else {
      body = groups.map(function (group) {
        return '<section class="mistake-group">' +
          '<div class="group-head">' +
            '<div><div class="eyebrow">' + group.paper.year + ' · ' + escapeHtml(group.paper.track) + '</div><h3>' + escapeHtml(group.paper.title) + '</h3></div>' +
            '<a class="text-btn" href="#/paper/' + encodeURIComponent(group.paper.id) + '">去这套试卷' + icon('arrowRight') + '</a>' +
          '</div>' +
          '<div class="question-list">' + group.qs.map(q => questionCardHtml(q, group.paper, { context: 'mistakes', showPaper: false })).join('') + '</div>' +
        '</section>';
      }).join('');
    }
    const content = '<div class="page-shell list-page">' +
      '<nav class="crumbs"><a href="#/" data-clear-search>试卷库</a><span>/</span><span>错题本</span></nav>' +
      pageHeaderHtml('MISTAKE NOTEBOOK', '错题本', '错题按试卷归档。先独立重做一遍，再展开解析核对；掌握了就移出。',
        '<div class="head-count"><strong>' + state.mistakes.size + '</strong><span>道错题</span></div>') +
      body +
    '</div>';
    app.innerHTML = headerHtml(state.route) + '<main id="main" tabindex="-1">' + content + '</main>' + footerHtml();
    updateHeaderCounts();
    applyTheme(state.theme, false);
  }

  function renderBookmarks() {
    state.route = { name: 'bookmarks' };
    document.title = '收藏 · 桂数题库';
    const papers = ORDERED_PAPERS.filter(p => state.bookmarks.has(p.id));
    const body = papers.length
      ? renderPaperGrid(papers)
      : emptyState('☆', '还没有收藏试卷', '在试卷卡片或试卷详情页点一下收藏，方便下次接着刷。', '<a class="btn btn-primary" href="#/" data-clear-search>去试卷库看看</a>');
    const content = '<div class="page-shell list-page">' +
      '<nav class="crumbs"><a href="#/" data-clear-search>试卷库</a><span>/</span><span>收藏</span></nav>' +
      pageHeaderHtml('SAVED PAPERS', '收藏的试卷', '把正在刷的套卷收在这里，下次直接从断点继续。',
        '<div class="head-count"><strong>' + papers.length + '</strong><span>套试卷</span></div>') +
      body +
    '</div>';
    app.innerHTML = headerHtml(state.route) + '<main id="main" tabindex="-1">' + content + '</main>' + footerHtml();
    updateHeaderCounts();
    applyTheme(state.theme, false);
  }

  /* ---------- main rendering ---------- */
  function renderRoute(options) {
    const opts = options || {};
    const route = getRoute();
    const scrollY = window.scrollY;
    const focusQid = state.focusChoiceQid;
    state.focusChoiceQid = null;
    if (route.name === 'paper') renderPaper(route.id);
    else if (route.name === 'mistakes') renderMistakes();
    else if (route.name === 'bookmarks') renderBookmarks();
    else renderHome();
    if (opts.scroll === false) window.scrollTo(0, scrollY);
    else window.scrollTo(0, 0);
    if (focusQid) {
      setTimeout(function () {
        if (focusQid === '__toolbar__') {
          const info = document.querySelector('.paper-toolbar .toolbar-info');
          if (info) {
            info.setAttribute('tabindex', '-1');
            info.focus({ preventScroll: true });
          }
          return;
        }
        const card = document.querySelector('.q-card[data-qid="' + focusQid + '"]');
        if (!card) return;
        const target = card.querySelector('.choice-feedback') || card.querySelector('.choice-input');
        if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
      }, 0);
    }
  }

  function renderApp() {
    renderRoute({ scroll: false });
  }

  /* ---------- lightbox ---------- */
  function openLightbox(paperId, kind, index) {
    const paper = PAPER_MAP.get(paperId);
    if (!paper || paper.kind !== 'images') return;
    const pages = kind === 'answer' ? paper.answerPages : paper.questionPages;
    if (!pages || !pages[index]) return;
    lastFocused = document.activeElement;
    lightbox = { paperId: paperId, kind: kind, index: index };
    renderLightbox();
    document.body.classList.add('no-scroll');
  }

  function renderLightbox() {
    const root = document.getElementById('lightbox-root');
    if (!root) return;
    if (!lightbox) {
      root.innerHTML = '';
      return;
    }
    const paper = PAPER_MAP.get(lightbox.paperId);
    const pages = lightbox.kind === 'answer' ? paper.answerPages : paper.questionPages;
    const label = lightbox.kind === 'answer' ? '参考答案' : '试题';
    const count = pages.length;
    const index = lightbox.index;
    root.innerHTML = '<div class="lightbox" role="dialog" aria-modal="true" aria-label="' + escapeHtml(paper.title) + ' ' + label + '大图">' +
      '<div class="lightbox-backdrop" data-action="close-lightbox"></div>' +
      '<div class="lightbox-shell">' +
        '<div class="lightbox-top">' +
          '<div><strong>' + escapeHtml(paper.title) + '</strong><span>' + label + ' · 第 ' + (index + 1) + ' / ' + count + ' 页</span></div>' +
          '<button type="button" class="lightbox-close" data-action="close-lightbox" aria-label="关闭大图">' + icon('close') + '</button>' +
        '</div>' +
        '<div class="lightbox-img-wrap"><img src="' + escapeHtml(pages[index]) + '" alt="' + escapeHtml(paper.title) + ' ' + label + '第 ' + (index + 1) + ' 页"></div>' +
        '<div class="lightbox-nav">' +
          '<button type="button" class="btn btn-ghost" data-action="lightbox-prev"' + (index === 0 ? ' disabled' : '') + '>' + icon('arrowLeft') + '上一页</button>' +
          '<span>' + (index + 1) + '<small> / ' + count + '</small></span>' +
          '<button type="button" class="btn btn-ghost" data-action="lightbox-next"' + (index === count - 1 ? ' disabled' : '') + '>下一页' + icon('arrowRight') + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
    const closeBtn = root.querySelector('.lightbox-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox = null;
    renderLightbox();
    document.body.classList.remove('no-scroll');
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus({ preventScroll: true });
    lastFocused = null;
  }

  /* ---------- actions ---------- */
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-show'); }, 1900);
  }

  function toggleBookmark(paperId) {
    const paper = PAPER_MAP.get(paperId);
    if (!paper) return;
    const nowActive = !state.bookmarks.has(paperId);
    if (nowActive) state.bookmarks.add(paperId); else state.bookmarks.delete(paperId);
    writeJSON(STORAGE.bookmarks, [...state.bookmarks]);
    document.querySelectorAll('.bookmark-btn[data-paper-id="' + paperId + '"]').forEach(function (btn) {
      btn.classList.toggle('is-active', nowActive);
      btn.setAttribute('aria-pressed', nowActive ? 'true' : 'false');
      const label = btn.querySelector('.btn-label');
      if (label) label.textContent = nowActive ? '已收藏试卷' : '收藏试卷';
      else btn.setAttribute('aria-label', nowActive ? '取消收藏试卷' : '收藏试卷');
    });
    updateHeaderCounts();
    showToast(nowActive ? '已收藏试卷' : '已取消收藏');
    if (state.route.name === 'bookmarks') renderRoute({ scroll: false });
  }

  function toggleMistake(qid) {
    const q = QUESTION_MAP.get(qid);
    if (!q) return;
    const nowActive = !state.mistakes.has(qid);
    if (nowActive) state.mistakes.add(qid); else state.mistakes.delete(qid);
    writeJSON(STORAGE.mistakes, [...state.mistakes]);
    updateHeaderCounts();
    showToast(nowActive ? '已加入错题本' : '已移出错题本');
    if (state.route.name === 'mistakes' && !nowActive) {
      renderRoute({ scroll: false });
    } else {
      paintMistakeButtons(qid);
    }
  }

  function setAllAnswers(show) {
    const list = document.querySelector('.question-list[data-paper-id]');
    if (!list) return;
    list.querySelectorAll('.q-card').forEach(function (card) {
      paintAnswerCard(card, show);
    });
  }

  function openSearchFromTag(query) {
    state.search = query;
    state.searchLimit = 24;
    state.filter = 'all';
    state.year = 'all';
    if (state.route.name === 'home') {
      paintSearchInputs();
      renderHomeResults();
      scrollToResults();
    } else {
      state.jumpToResults = true;
      location.hash = '#/';
    }
  }

  function handleAction(target, event) {
    const action = target.getAttribute('data-action');
    switch (action) {
      case 'theme': {
        applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
        break;
      }
      case 'toggle-bookmark': {
        toggleBookmark(target.getAttribute('data-paper-id'));
        break;
      }
      case 'toggle-answer': {
        const card = target.closest('.q-card');
        if (!card) break;
        const isOpen = card.classList.contains('is-open');
        paintAnswerCard(card, !isOpen);
        break;
      }
      case 'toggle-mistake': {
        toggleMistake(target.getAttribute('data-qid'));
        break;
      }
      case 'submit-choice': {
        submitChoice(target.getAttribute('data-qid'));
        break;
      }
      case 'reset-choice': {
        resetChoice(target.getAttribute('data-qid'));
        break;
      }
      case 'submit-all-choices': {
        submitAllChoices();
        break;
      }
      case 'reset-all-choices': {
        resetAllChoices();
        break;
      }
      case 'toggle-all': {
        setAllAnswers(target.getAttribute('data-mode') === 'show');
        break;
      }
      case 'filter-type': {
        state.filter = target.getAttribute('data-filter') || 'all';
        state.searchLimit = 24;
        if (state.route.name === 'home') {
          document.querySelectorAll('[data-action="filter-type"]').forEach(function (btn) {
            const active = btn.getAttribute('data-filter') === state.filter;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          renderHomeResults();
        }
        break;
      }
      case 'filter-year': {
        state.year = target.getAttribute('data-year') || 'all';
        state.searchLimit = 24;
        if (state.route.name === 'home') {
          document.querySelectorAll('[data-action="filter-year"]').forEach(function (btn) {
            const active = btn.getAttribute('data-year') === state.year;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          renderHomeResults();
        }
        break;
      }
      case 'clear-filters': {
        state.filter = 'all';
        state.year = 'all';
        if (state.route.name === 'home') {
          document.querySelectorAll('[data-action="filter-type"]').forEach(function (btn) {
            const active = btn.getAttribute('data-filter') === 'all';
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          document.querySelectorAll('[data-action="filter-year"]').forEach(function (btn) {
            const active = btn.getAttribute('data-year') === 'all';
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
          renderHomeResults();
        }
        break;
      }
      case 'clear-search': {
        state.search = '';
        state.searchLimit = 24;
        paintSearchInputs();
        if (state.route.name === 'home') renderHomeResults();
        break;
      }
      case 'search-more': {
        state.searchLimit += 24;
        renderHomeResults();
        break;
      }
      case 'suggest': {
        openSearchFromTag(target.getAttribute('data-query') || '');
        break;
      }
      case 'image-tab': {
        const paperId = target.getAttribute('data-paper-id');
        const tab = target.getAttribute('data-tab');
        state.imageTabs.set(paperId, tab);
        const wrap = target.closest('.image-paper');
        if (wrap) {
          wrap.querySelectorAll('.image-tab').forEach(function (btn) {
            const active = btn.getAttribute('data-tab') === tab;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
          });
          wrap.querySelectorAll('.image-panel').forEach(function (panel) {
            panel.hidden = panel.getAttribute('data-image-panel') !== tab;
          });
        }
        break;
      }
      case 'open-lightbox': {
        openLightbox(target.getAttribute('data-paper-id'), target.getAttribute('data-kind'), Number(target.getAttribute('data-index')));
        break;
      }
      case 'close-lightbox': {
        closeLightbox();
        break;
      }
      case 'lightbox-prev': {
        if (lightbox && lightbox.index > 0) { lightbox.index--; renderLightbox(); }
        break;
      }
      case 'lightbox-next': {
        if (!lightbox) break;
        const paper = PAPER_MAP.get(lightbox.paperId);
        const pages = lightbox.kind === 'answer' ? paper.answerPages : paper.questionPages;
        if (lightbox.index < pages.length - 1) { lightbox.index++; renderLightbox(); }
        break;
      }
      default:
        break;
    }
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (event) {
    const actionEl = event.target.closest('[data-action]');
    if (actionEl) {
      handleAction(actionEl, event);
      return;
    }
    const clearEl = event.target.closest('a[data-clear-search]');
    if (clearEl) {
      state.search = '';
      state.filter = 'all';
      state.year = 'all';
      state.searchLimit = 24;
      if (state.route.name === 'home') {
        event.preventDefault();
        renderHome();
        window.scrollTo(0, 0);
      }
    }
  });

  document.addEventListener('change', function (event) {
    const input = event.target && event.target.closest ? event.target.closest('.choice-input') : null;
    if (!input) return;
    const card = input.closest('.q-card');
    if (!card) return;
    const qid = input.getAttribute('data-choice-qid');
    const selected = [...card.querySelectorAll('.choice-input:checked')]
      .map(function (item) { return item.value; })
      .sort();
    if (selected.length) state.practice[qid] = { selected: selected, submitted: false, correct: false };
    else delete state.practice[qid];
    savePractice();
    card.querySelectorAll('.choice-option').forEach(function (label) {
      const item = label.querySelector('.choice-input');
      label.classList.toggle('is-selected', !!(item && item.checked));
    });
    const submit = card.querySelector('.submit-choice');
    if (submit) submit.disabled = !selected.length || card.classList.contains('is-graded');
    updateToolbarStats();
  });

  document.addEventListener('input', function (event) {
    if (event.target && event.target.id === 'hero-search') {
      if (event.isComposing) return;
      state.search = event.target.value;
      state.searchLimit = 24;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(renderHomeResults, 160);
    }
  });

  document.addEventListener('submit', function (event) {
    if (event.target.id === 'hero-search-form') {
      event.preventDefault();
      const input = document.getElementById('hero-search');
      state.search = input ? input.value.trim() : state.search;
      state.searchLimit = 24;
      renderHomeResults();
      scrollToResults();
      if (input) input.blur();
      return;
    }
    if (event.target.id === 'header-search-form') {
      event.preventDefault();
      const input = document.getElementById('header-search');
      state.search = input ? input.value.trim() : '';
      state.filter = 'all';
      state.year = 'all';
      state.searchLimit = 24;
      state.jumpToResults = true;
      if (location.hash === '#/' || location.hash === '') {
        renderRoute({ scroll: false });
        setTimeout(scrollToResults, 30);
      } else {
        location.hash = '#/';
      }
    }
  });

  document.addEventListener('keydown', function (event) {
    if (lightbox) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeLightbox();
      } else if (event.key === 'ArrowLeft' && lightbox.index > 0) {
        event.preventDefault();
        lightbox.index--;
        renderLightbox();
      } else if (event.key === 'ArrowRight') {
        const paper = PAPER_MAP.get(lightbox.paperId);
        const pages = lightbox.kind === 'answer' ? paper.answerPages : paper.questionPages;
        if (lightbox.index < pages.length - 1) {
          event.preventDefault();
          lightbox.index++;
          renderLightbox();
        }
      }
      return;
    }
    if (event.key === '/' && state.route.name === 'home') {
      const tag = (event.target && event.target.tagName || '').toLowerCase();
      if (tag !== 'input' && tag !== 'textarea' && !(event.target && event.target.isContentEditable)) {
        const input = document.getElementById('hero-search');
        if (input) {
          event.preventDefault();
          input.focus();
        }
      }
    }
  });

  window.addEventListener('hashchange', function () {
    closeLightbox();
    renderRoute({ scroll: true });
    if (state.jumpToResults) {
      state.jumpToResults = false;
      setTimeout(scrollToResults, 60);
    }
  });

  /* ---------- boot ---------- */
  applyTheme(initialTheme, false);
  renderApp();

  window.GUISHU = {
    state: state,
    papers: PAPERS
  };
})();
