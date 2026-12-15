// ІнфоКвест — статична версія для GitHub Pages.
// Повторює сценарії Django-версії: дані зберігаються в localStorage браузера,
// код учнів перевіряється в браузері через Pyodide (assets/js/pyworker.js).
(function () {
  "use strict";

  const STORE_KEY = "infoquest-static-v1";
  const SESSION_KEY = "infoquest-static-session";
  const CODE_TIMEOUT_MS = 5000;
  const SECTIONS = ["intro", "task", "roles", "process", "resources", "evaluation", "conclusion"];
  const SECTION_ICONS = { intro: "book-open", task: "target", roles: "users", process: "list-checks",
    resources: "link", evaluation: "clipboard-check", conclusion: "flag" };
  const CHECKS = ["chk_title", "chk_intro", "chk_task", "chk_roles", "chk_stages", "chk_code_stage",
    "chk_resources", "chk_rubric", "chk_conclusion", "chk_classes", "chk_points"];
  const MAX_MISSING_TO_PUBLISH = 2;
  const LISTS = window.IQ_LISTS;

  // Написи, яких немає в серверних словниках (лише для статичної версії)
  const EXTRA = {
    uk: {
      checked_on_server: "перевірка в браузері (Pyodide)",
      footer_right: "Модель вебквесту Б. Доджа • Python у браузері (Pyodide) • статична версія",
      static_note: "Демо-версія без сервера: усі дані зберігаються лише в цьому браузері. Учень і вчитель можуть по черзі входити на тому самому пристрої.",
      loading_python: "Завантаження Python у браузері… (перший раз до 20 секунд)",
      python_unavailable: "Не вдалося завантажити Python (Pyodide). Перевірте підключення до інтернету.",
      timeout: "Перевищено ліміт часу (5 с). Можливо, у коді нескінченний цикл.",
      checking: "Перевірка…",
      data_title: "Дані демо-версії",
      data_hint: "Дані зберігаються в localStorage цього браузера. Їх можна зберегти у файл, перенести на інший пристрій або скинути до початкових.",
      export_data: "Зберегти дані у файл", import_data: "Завантажити дані з файлу", reset_data: "Скинути демо-дані",
      reset_confirm: "Видалити всі зміни й повернути початкові демо-дані?", import_ok: "Дані завантажено.",
      import_bad: "Файл не схожий на дані ІнфоКвест.", reset_ok: "Демо-дані відновлено.",
      demo_all: "Усі учні", demo_classes: "10-А: s101…s106 • 10-Б: s201…s204 • 11-А: s301…s304 • 12-А: s401…s404",
      required: "Заповніть обов'язкові поля.", options_needed: "Для тесту потрібно щонайменше два варіанти відповіді.",
      correct_needed: "Вкажіть номер правильного варіанта (від 1).", tests_bad: "Рядок {n}: потрібен формат «виклик => очікуваний результат».",
      team_exists: "Команда з такою назвою вже є — оберіть її у списку.", team_needed: "Оберіть команду або введіть назву нової.",
      order: "Порядковий номер", kind: "Тип етапу", stage_title: "Назва етапу", description: "Умова",
      options: "Варіанти відповіді (кожен з нового рядка)", correct_option: "Номер правильної відповіді (від 1)",
      starter_code: "Початковий код", tests_text: "Тести (кожен рядок: виклик => очікуваний результат)",
      hint_label: "Підказка (риштування)", f_title: "Назва", f_topic: "Тема програми", f_grade: "Клас",
      f_task_type: "Тип завдання", f_duration: "Тривалість, уроків", f_mode: "Режим роботи", f_cover: "Колір картки",
      f_icon: "Іконка", f_classes: "Призначено класам", f_reflection: "Питання для рефлексії (кожне з нового рядка)",
      f_teacher_page: "Сторінка вчителя", mode_team: "Командний", mode_individual: "Індивідуальний",
      status_draft: "Чернетка", status_published: "Опубліковано", role_name: "Назва ролі", duties: "Обов'язки",
      res_title: "Назва", res_url: "Адреса (URL)", res_note: "Примітка", crit_name: "Критерій",
      crit_desc: "Опис рівнів", crit_max: "Макс. бал", auto: "авто",
    },
    en: {
      checked_on_server: "checked in the browser (Pyodide)",
      footer_right: "Dodge's WebQuest model • Python in the browser (Pyodide) • static version",
      static_note: "Server-free demo: all data is stored only in this browser. A student and a teacher can take turns signing in on the same device.",
      loading_python: "Loading Python in the browser… (up to 20 seconds the first time)",
      python_unavailable: "Could not load Python (Pyodide). Check your internet connection.",
      timeout: "Time limit exceeded (5 s). There may be an infinite loop.",
      checking: "Checking…",
      data_title: "Demo data",
      data_hint: "Data is kept in this browser's localStorage. You can save it to a file, move it to another device or reset it.",
      export_data: "Save data to a file", import_data: "Load data from a file", reset_data: "Reset demo data",
      reset_confirm: "Delete all changes and restore the initial demo data?", import_ok: "Data loaded.",
      import_bad: "This file does not look like InfoQuest data.", reset_ok: "Demo data restored.",
      demo_all: "All students", demo_classes: "10-A: s101…s106 • 10-B: s201…s204 • 11-A: s301…s304 • 12-A: s401…s404",
      required: "Fill in the required fields.", options_needed: "A quiz needs at least two answer options.",
      correct_needed: "Enter the number of the correct option (from 1).", tests_bad: "Line {n}: use the format “call => expected result”.",
      team_exists: "A team with this name already exists — pick it from the list.", team_needed: "Pick a team or enter a new team name.",
      order: "Order", kind: "Stage type", stage_title: "Stage title", description: "Instructions",
      options: "Answer options (one per line)", correct_option: "Correct option number (from 1)",
      starter_code: "Starter code", tests_text: "Tests (one per line: call => expected result)",
      hint_label: "Hint (scaffolding)", f_title: "Title", f_topic: "Curriculum topic", f_grade: "Grade",
      f_task_type: "Task type", f_duration: "Duration, lessons", f_mode: "Work mode", f_cover: "Card colour",
      f_icon: "Icon", f_classes: "Assigned classes", f_reflection: "Reflection questions (one per line)",
      f_teacher_page: "Teacher page", mode_team: "Team", mode_individual: "Individual",
      status_draft: "Draft", status_published: "Published", role_name: "Role", duties: "Duties",
      res_title: "Title", res_url: "URL", res_note: "Note", crit_name: "Criterion",
      crit_desc: "Level descriptors", crit_max: "Max", auto: "auto",
    },
  };
  const TASK_EN = { retelling: "Retelling", compilation: "Compilation", mystery: "Mystery", journalistic: "Journalistic",
    design: "Design", creative: "Creative product", consensus: "Consensus building", persuasion: "Persuasion",
    self_knowledge: "Self-knowledge", analytical: "Analytical", judgment: "Judgment", scientific: "Scientific" };

  // ------------------------------------------------------------------ сховище
  let db = load();
  let session = loadSession();
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) { const data = JSON.parse(raw); if (data && data.version === 1) return data; }
    } catch (e) { /* пошкоджені дані — беремо початкові */ }
    return clone(window.IQ_SEED);
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch (e) { toast(String(e), "error"); }
  }
  function loadSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || { userId: null, lang: "uk" }; }
    catch (e) { return { userId: null, lang: "uk" }; }
  }
  function saveSession() { try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) { /* */ } }
  function newId() { db.seq += 1; return db.seq; }

  // ------------------------------------------------------------------ допоміжне
  function t(key) {
    const lang = session.lang === "en" ? "en" : "uk";
    return (EXTRA[lang][key]) || window.IQ_I18N[lang][key] || EXTRA.uk[key] || window.IQ_I18N.uk[key] || key;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function linebreaks(s) {
    const text = String(s || "").trim();
    if (!text) return "";
    return text.split(/\n\s*\n/).map(function (p) { return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>"; }).join("");
  }
  function urlize(s) {
    return esc(s).replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
  }
  function roundHalfUp(x) { return Math.floor(x + 0.5); }
  function fmt1(x) { return x == null ? "—" : (session.lang === "en" ? x.toFixed(1) : x.toFixed(1).replace(".", ",")); }
  function byId(list, id) { return list.find(function (x) { return x.id === id; }); }
  function me() { return session.userId ? byId(db.users, session.userId) : null; }
  function isTeacher(u) { return u && u.role === "teacher"; }
  function displayName(u) { return u ? ((u.first + " " + u.last).trim() || u.username) : "—"; }
  function className(id) { const c = byId(db.classes, id); return c ? c.name : ""; }
  function questById(id) { return byId(db.quests, id); }
  function stagesOf(q) { return q.stages.slice().sort(function (a, b) { return a.order - b.order || a.id - b.id; }); }
  function optionList(st) { return String(st.options || "").split("\n").map(function (o) { return o.trim(); }).filter(Boolean); }
  function reflectionList(q) { return String(q.reflection_questions || "").split("\n").map(function (o) { return o.trim(); }).filter(Boolean); }
  function taskTypeLabel(v) {
    if (session.lang === "en" && TASK_EN[v]) return TASK_EN[v];
    const f = LISTS.TASK_TYPES.find(function (x) { return x[0] === v; }); return f ? f[1] : v;
  }
  function kindLabel(k) { return t({ code: "kind_code", quiz: "kind_quiz", open: "kind_open" }[k]); }
  function coverTheme(q) { return q.cover || LISTS.COVERS[(q.id || 0) % LISTS.COVERS.length][0]; }
  function coverIcon(q) { return q.icon || LISTS.TASK_ICONS[q.task_type] || "compass"; }
  function isIndividual(q) { return q.work_mode === "individual"; }
  function teamsOf(q) { return db.teams.filter(function (tm) { return tm.questId === q.id; }); }
  function teamOf(q, u) {
    if (!u) return null;
    return db.teams.find(function (tm) { return tm.questId === q.id && tm.members.some(function (m) { return m.userId === u.id; }); }) || null;
  }
  function newAccessCode() {
    for (let i = 0; i < 50; i++) {
      const code = "INF-" + (100 + Math.floor(Math.random() * 900));
      if (!db.quests.some(function (q) { return q.access_code === code; })) return code;
    }
    return "INF-" + Date.now().toString().slice(-6);
  }
  function download(name, text, type) {
    const blob = new Blob([text], { type: type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  // ------------------------------------------------------------------ доступ
  function canEdit(u, q) { return isTeacher(u) && q.authorId === u.id; }
  function canAccess(u, q) {
    if (!u) return false;
    if (isTeacher(u)) return canEdit(u, q);
    if (q.status !== "published") return false;
    return q.classIds.indexOf(u.classId) >= 0 || q.participantIds.indexOf(u.id) >= 0 || !!teamOf(q, u);
  }
  function studentQuests(u) { return db.quests.filter(function (q) { return canAccess(u, q); }); }
  function teacherQuests(u) {
    return db.quests.filter(function (q) { return q.authorId === u.id; })
      .sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
  }
  function ensureTeam(q, u) {
    let team = teamOf(q, u);
    if (!team && isIndividual(q) && !isTeacher(u)) {
      team = { id: newId(), questId: q.id, classId: u.classId, name: displayName(u) + " (" + u.username + ")",
        members: [{ userId: u.id, roleId: null }] };
      db.teams.push(team); save();
    }
    return team;
  }

  // ------------------------------------------------------------------ оцінювання (як quests/grading.py)
  function toTwelve(auto, autoMax, rubric, rubricMax) {
    const total = autoMax + rubricMax;
    if (total <= 0) return null;
    return Math.max(1, Math.min(12, roundHalfUp(12 * (auto + rubric) / total)));
  }
  function teamProgress(team, stages) {
    const progress = {};
    stages.forEach(function (s) { progress[s.id] = { best: 0, done: false, attempts: 0, last: null, first_try: false }; });
    if (!team) return progress;
    db.submissions.filter(function (s) { return s.teamId === team.id && progress[s.stageId]; })
      .sort(function (a, b) { return a.created - b.created || a.id - b.id; })
      .forEach(function (sub) {
        const p = progress[sub.stageId];
        p.attempts += 1; p.last = sub; p.best = Math.max(p.best, sub.score);
        if (sub.passed && !p.done) { p.done = true; p.first_try = p.attempts === 1; }
      });
    return progress;
  }
  function isUnlocked(stage, stages, progress) {
    for (const s of stages) {
      if (s.id === stage.id) return true;
      if (!progress[s.id].done) return false;
    }
    return false;
  }
  function stageRows(stages, progress, preview) {
    let prevDone = true;
    return stages.map(function (s) {
      const p = progress[s.id] || {};
      const state = p.done ? "done" : (prevDone || preview ? "open" : "locked");
      prevDone = prevDone && !!p.done;
      return { stage: s, state: state, best: p.best || 0, attempts: p.attempts || 0, last: p.last || null };
    });
  }
  function teamSummary(q, team) {
    const stages = stagesOf(q);
    const criteria = q.criteria;
    const progress = teamProgress(team, stages);
    let auto = 0; stages.forEach(function (s) { auto += progress[s.id].best; });
    let autoMax = 0; stages.forEach(function (s) { autoMax += s.points; });
    const scores = {};
    if (team) db.rubricScores.filter(function (r) { return r.teamId === team.id; }).forEach(function (r) { scores[r.criterionId] = r.score; });
    let rubric = 0, rubricMax = 0;
    criteria.forEach(function (c) { rubric += scores[c.id] || 0; rubricMax += c.max_points; });
    const complete = !!team && criteria.every(function (c) { return c.id in scores; });
    const done = stages.filter(function (s) { return progress[s.id].done; }).length;
    return { stages: stages, criteria: criteria, progress: progress, scores: scores, auto: auto, auto_max: autoMax,
      rubric: rubric, rubric_max: rubricMax, rubric_complete: complete,
      grade: complete ? toTwelve(auto, autoMax, rubric, rubricMax) : null,
      done: done, total: stages.length, percent: stages.length ? roundHalfUp(100 * done / stages.length) : 0 };
  }
  function badges(summary, hasFeedback) {
    const pr = summary.progress, st = summary.stages;
    const res = [
      { code: "first_step", earned: summary.done >= 1 },
      { code: "clean_code", earned: st.some(function (s) { return s.kind === "code" && pr[s.id].first_try; }) },
      { code: "finisher", earned: summary.total > 0 && summary.done === summary.total },
      { code: "reflective", earned: hasFeedback },
    ];
    st.forEach(function (s) { if (s.kind === "code") res.push({ code: "stage", earned: pr[s.id].done, stage: s }); });
    return res;
  }
  function checklist(q) {
    const st = q.stages;
    const r = {
      chk_title: !!String(q.title || "").trim(),
      chk_intro: String(q.intro || "").trim().length >= 20,
      chk_task: String(q.task || "").trim().length >= 20,
      chk_roles: isIndividual(q) || q.roles.length >= 2,
      chk_stages: st.length >= 2,
      chk_code_stage: st.some(function (s) { return s.kind === "code" && s.tests.length > 0; }),
      chk_resources: q.resources.length >= 2,
      chk_rubric: q.criteria.length >= 2,
      chk_conclusion: String(q.conclusion || "").trim().length >= 20,
      chk_classes: q.classIds.length > 0,
      chk_points: st.length > 0 && st.every(function (s) { return s.points > 0; }),
    };
    return CHECKS.map(function (k) { return [k, r[k]]; });
  }
  function readiness(items) { return items.length ? roundHalfUp(100 * items.filter(function (i) { return i[1]; }).length / items.length) : 0; }
  function canPublish(items) { return items.filter(function (i) { return !i[1]; }).length <= MAX_MISSING_TO_PUBLISH; }
  function questMetrics(q, teams) {
    const stages = stagesOf(q);
    const summaries = teams.map(function (tm) { return teamSummary(q, tm); });
    let doneAuto = 0, firstTry = 0; const codeAttempts = []; const perStage = {};
    stages.forEach(function (s) { perStage[s.id] = 0; });
    summaries.forEach(function (sm) {
      stages.forEach(function (s) {
        const p = sm.progress[s.id];
        perStage[s.id] += p.attempts;
        if ((s.kind === "quiz" || s.kind === "code") && p.done) { doneAuto += 1; if (p.first_try) firstTry += 1; }
        if (s.kind === "code" && p.attempts > 0) codeAttempts.push(p.attempts);
      });
    });
    const grades = summaries.map(function (s) { return s.grade; }).filter(function (g) { return g != null; });
    const memberIds = []; teams.forEach(function (tm) { tm.members.forEach(function (m) { memberIds.push(m.userId); }); });
    const ratings = db.feedback.filter(function (f) { return f.questId === q.id && memberIds.indexOf(f.userId) >= 0; })
      .map(function (f) { return f.rating; });
    let hardest = null;
    stages.forEach(function (s) { if (perStage[s.id] > 0 && (!hardest || perStage[s.id] > perStage[hardest.id])) hardest = s; });
    const avg = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
    return { teams: teams.length, first_try_pct: doneAuto ? roundHalfUp(100 * firstTry / doneAuto) : null,
      avg_code_attempts: avg(codeAttempts), avg_grade: avg(grades), avg_rating: avg(ratings),
      hardest: hardest, hardest_attempts: hardest ? perStage[hardest.id] : 0 };
  }

  // ------------------------------------------------------------------ Python у браузері
  let worker = null, workerReady = null, jobSeq = 0;
  const jobs = {};
  function startWorker() {
    worker = new Worker("assets/js/pyworker.js");
    workerReady = new Promise(function (resolve, reject) {
      worker.onmessage = function (e) {
        const m = e.data;
        if (m.type === "ready") resolve();
        else if (m.type === "load-error") reject(new Error(m.error));
        else if (m.type === "started" && jobs[m.id]) {
          jobs[m.id].timer = setTimeout(function () { killJob(m.id); }, CODE_TIMEOUT_MS);
        } else if (m.type === "result" && jobs[m.id]) {
          const job = jobs[m.id]; delete jobs[m.id]; clearTimeout(job.timer);
          if (m.error) job.reject(new Error(m.error)); else job.resolve(m.result);
        }
      };
      worker.onerror = function (e) { reject(new Error(e.message || "worker error")); };
    });
    workerReady.catch(function () { worker.terminate(); worker = null; workerReady = null; });
  }
  function killJob(id) {
    const job = jobs[id]; if (!job) return;
    delete jobs[id];
    worker.terminate(); worker = null; workerReady = null; // нескінченний цикл: перезапускаємо Python
    job.resolve({ timeout: true });
  }
  function runPython(mode, code, tests) {
    if (!worker) startWorker();
    const id = ++jobSeq;
    return workerReady.then(function () {
      return new Promise(function (resolve, reject) {
        jobs[id] = { resolve: resolve, reject: reject, timer: null };
        worker.postMessage({ id: id, mode: mode, code: code, tests: tests });
      });
    });
  }
  function failed(tests, error) {
    return { error: error, stdout: "", results: tests.map(function (x) { return { call: x.call, expected: x.expected, got: "—", ok: false }; }) };
  }
  function checkCode(code, tests) {
    return runPython("check", code, tests).then(function (r) {
      return r && r.timeout ? failed(tests, t("timeout")) : r;
    });
  }

  // ------------------------------------------------------------------ сповіщення
  function toast(text, kind) {
    const box = document.getElementById("toasts");
    const el = document.createElement("div");
    el.className = "toast " + (kind || "");
    el.textContent = text;
    box.appendChild(el);
    const hide = function () { el.classList.add("hide"); setTimeout(function () { el.remove(); }, 300); };
    el.addEventListener("click", hide);
    setTimeout(hide, 3800);
  }

  // ------------------------------------------------------------------ маршрутизація
  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, "");
    const qi = raw.indexOf("?");
    const path = (qi >= 0 ? raw.slice(0, qi) : raw).split("/").filter(Boolean);
    const query = {};
    if (qi >= 0) raw.slice(qi + 1).split("&").forEach(function (kv) {
      const p = kv.split("="); if (p[0]) query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || "");
    });
    return { path: path, query: query };
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  function render() {
    const user = me();
    const r = parseHash();
    const p = r.path;
    let view;
    if (!user) view = loginView();
    else if (p[0] === "login" || p.length === 0) return go(isTeacher(user) ? "#/teacher" : "#/student");
    else if (isTeacher(user)) view = teacherRoute(user, p, r.query);
    else view = studentRoute(user, p, r.query);
    if (!view) view = { nav: "", title: t("app_name"), html: '<p class="muted">' + esc(t("empty")) + "</p>" };
    document.title = view.title;
    document.documentElement.lang = session.lang === "en" ? "en" : "uk";
    document.getElementById("header").innerHTML = headerHtml(user, view.nav);
    document.getElementById("main").innerHTML = view.html;
    document.getElementById("footer").innerHTML = '<span><b>' + esc(t("app_name")) + "</b> • " + esc(t("footer")) +
      "</span><span>" + esc(t("footer_right")) + "</span>";
    document.getElementById("modal").innerHTML = view.modal || "";
    if (view.after) view.after();
    paintStars();
    if (window.lucide) window.lucide.createIcons();
    if (view.scroll !== false) window.scrollTo(0, 0);
  }
  function studentRoute(u, p, q) {
    if (p[0] === "student") return studentHome(u);
    if (p[0] === "results" && p[1]) return questResults(u, +p[1]);
    if (p[0] === "results") return myResults(u);
    if (p[0] === "quest") return questPlay(u, +p[1], p[2] || "intro", q);
    return studentHome(u);
  }
  function teacherRoute(u, p, q) {
    if (p[0] === "teacher" && p[1] === "new") return builder(u, null);
    if (p[0] === "teacher" && p[1] === "quest" && p[3] === "stage") return stageEditor(u, +p[2], +p[4]);
    if (p[0] === "teacher" && p[1] === "quest") return builder(u, +p[2]);
    if (p[0] === "teacher" && p[1] === "journal") return journal(u, p[2] ? +p[2] : null, q);
    if (p[0] === "teacher" && p[1] === "feedback") return feedbackOverview(u);
    if (p[0] === "quest") return questPlay(u, +p[1], p[2] || "intro", q);
    return teacherHome(u);
  }

  // ------------------------------------------------------------------ шапка
  function headerHtml(u, nav) {
    const brand = '<a class="brand" href="#/"><img class="brand-logo" src="assets/img/infoquest-icon.svg" alt="" width="44" height="44">' +
      '<span><span class="brand-name">' + esc(t("app_name").slice(0, 4)) + "<b>" + esc(t("app_name").slice(4)) + '</b></span><span class="brand-tag">' + esc(t("tagline")) + "</span></span></a>";
    let links = [];
    if (u && isTeacher(u)) links = [["#/teacher", "tquests", "layout-grid", t("nav_tquests")], ["#/teacher/new", "builder", "pencil-ruler", t("nav_builder")],
      ["#/teacher/journal", "journal", "table", t("nav_journal")], ["#/teacher/feedback", "feedback", "message-square", t("nav_feedback")]];
    else if (u) links = [["#/student", "home", "compass", t("nav_home")], ["#/results", "results", "trophy", t("results")]];
    const pills = links.map(function (l) { return '<a href="' + l[0] + '" class="' + (nav === l[1] ? "active" : "") + '"><i data-lucide="' + l[2] + '" class="ic"></i>' + esc(l[3]) + "</a>"; }).join("");
    const mnav = links.map(function (l) { return '<a href="' + l[0] + '" class="' + (nav === l[1] ? "active" : "") + '">' + esc(l[3]) + "</a>"; }).join("");
    const right = '<div class="seg"><a href="#" data-lang="uk" class="' + (session.lang !== "en" ? "on" : "") + '">UA</a><a href="#" data-lang="en" class="' + (session.lang === "en" ? "on" : "") + '">EN</a></div>' +
      (u ? '<span class="role-chip ' + (isTeacher(u) ? "teacher" : "student") + '">' + esc(isTeacher(u) ? t("teacher") : t("student")) + '</span><span class="who">' + esc(displayName(u)) +
        '</span><button class="icon-btn" type="button" data-action="logout" title="' + esc(t("logout")) + '"><i data-lucide="log-out" class="ic"></i></button>' : "");
    return '<div class="container topbar-in">' + brand + (u ? '<nav class="nav-pills">' + pills + "</nav>" : "") +
      '<div class="topbar-right">' + right + "</div></div>" + (u ? '<nav class="container m-nav">' + mnav + "</nav>" : "");
  }

  // ------------------------------------------------------------------ вхід
  function loginView() {
    return { nav: "", title: t("login") + " — " + t("app_name"), html:
      '<section class="login-wrap"><div class="hero login-hero">' +
      '<div class="login-brand"><img src="assets/img/infoquest-icon-dark.svg" alt="" width="56" height="56"><span class="brand-name on-dark">' + esc(t("app_name").slice(0, 4)) + "<b>" + esc(t("app_name").slice(4)) + "</b></span></div>" +
      '<div class="chip-light">' + esc(t("tagline")) + "</div><h1>" + esc(t("login_title")) + "</h1><p>" + esc(t("login_text")) + "</p>" +
      '<ul class="hero-list"><li><span>1</span>' + esc(t("login_point1")) + "</li><li><span>2</span>" + esc(t("login_point2")) + "</li><li><span>3</span>" + esc(t("login_point3")) + "</li></ul></div>" +
      '<div class="card login-card"><h2>' + esc(t("login")) + "</h2>" +
      '<form class="stack" data-form="login">' +
      '<label class="field"><span class="label">' + esc(t("username")) + '</span><input class="input" type="text" name="username" autofocus autocomplete="username" required></label>' +
      '<label class="field"><span class="label">' + esc(t("password")) + '</span><input class="input" type="password" name="password" autocomplete="current-password" required></label>' +
      '<button class="btn btn-primary btn-block" type="submit"><i data-lucide="log-in" class="ic"></i>' + esc(t("login")) + "</button></form>" +
      '<div class="demo-box"><div class="label">' + esc(t("demo_accounts")) + "</div>" +
      "<div>" + esc(t("teacher")) + ": <code>teacher</code> / <code>teacher123</code></div>" +
      "<div>" + esc(t("student")) + ": <code>s101</code> / <code>student123</code> (10-А)</div>" +
      '<div class="xs muted">' + esc(t("demo_all")) + " (student123): " + esc(t("demo_classes")) + "</div></div>" +
      '<div class="alert info xs">' + esc(t("static_note")) + "</div></div></section>" };
  }

  // ------------------------------------------------------------------ учень
  function studentHome(u) {
    const sections = SECTIONS.filter(function (k) { return k !== "roles"; });
    const cards = studentQuests(u).map(function (q) {
      const s = teamSummary(q, teamOf(q, u));
      return '<article class="quest-card cv-' + coverTheme(q) + '"><div class="quest-card-head"><i data-lucide="' + coverIcon(q) + '" class="qc-watermark"></i>' +
        '<div class="row-between"><span class="qc-icon"><i data-lucide="' + coverIcon(q) + '" class="ic-lg"></i></span><span class="chip-glass small bold">' + q.grade + " " + esc(t("grade_short")) + "</span></div>" +
        '<span class="qc-type">' + esc(taskTypeLabel(q.task_type)) + "</span><h3>" + esc(q.title) + "</h3>" + (q.topic ? "<p>" + esc(q.topic) + "</p>" : "") + "</div>" +
        '<div class="quest-card-body"><div class="meta"><span><i data-lucide="users" class="ic qc-c"></i>' + esc(t(isIndividual(q) ? "mode_individual" : "mode_team")) + "</span>" +
        '<span><i data-lucide="map-pin" class="ic qc-c"></i>' + s.total + " " + esc(t("stages_word")) + '</span><span><i data-lucide="clock" class="ic qc-c"></i>' + q.duration + " " + esc(t("lessons")) + '</span><span class="mono">' + esc(q.access_code) + "</span></div>" +
        '<div><div class="row-between small bold"><span>' + s.done + " / " + s.total + '</span><span class="qc-c">' + s.percent + '%</span></div><div class="progress"><span style="width: ' + s.percent + '%"></span></div></div>' +
        '<a class="btn qc-btn btn-block" href="#/quest/' + q.id + '/intro">' + esc(s.done ? t("continue") : t("start")) + '<i data-lucide="arrow-right" class="ic"></i></a></div></article>';
    }).join("") || '<p class="muted">' + esc(t("no_quests")) + "</p>";
    const cls = className(u.classId);
    return { nav: "home", title: t("app_name") + " — " + t("tagline"), html:
      '<section class="stack-lg"><div class="hero"><div class="hero-grid"><div class="stack">' +
      '<div class="chip-light">' + esc(displayName(u)) + (cls ? " • " + esc(cls) : "") + "</div><h1>" + esc(t("hero_title")) + "</h1><p>" + esc(t("hero_text")) + "</p>" +
      '<form class="join-form" data-form="join-code"><input type="text" name="code" maxlength="12" placeholder="' + esc(t("code_placeholder")) + '" required><button type="submit">' + esc(t("join")) + "</button></form></div>" +
      '<div class="hero-side"><div class="hero-side-title">' + esc(t("structure_title")) + "</div>" +
      sections.map(function (k, i) { return '<div class="hero-step"><span>' + (i + 1) + "</span>" + esc(t("sec_" + k)) + "</div>"; }).join("") + "</div></div></div>" +
      '<div><h2 class="h2">' + esc(t("assigned")) + (cls ? " (" + esc(cls) + ")" : "") + '</h2><div class="grid-2">' + cards + "</div></div></section>" };
  }

  function questPlay(u, id, section, query) {
    const q = questById(id);
    if (!q || !canAccess(u, q) || SECTIONS.indexOf(section) < 0) return null;
    const preview = isTeacher(u);
    const team = preview ? null : ensureTeam(q, u);
    const summary = teamSummary(q, team);
    const keys = SECTIONS.filter(function (k) { return k !== "roles" || !isIndividual(q); });
    const pos = keys.indexOf(section);
    const next = pos >= 0 && pos + 1 < keys.length ? keys[pos + 1] : null;
    const myMember = team ? team.members.find(function (m) { return m.userId === u.id; }) : null;
    const myRole = myMember && myMember.roleId ? byId(q.roles, myMember.roleId) : null;
    let body = "";

    if (section === "intro") {
      body = '<h2 class="h2">' + esc(t("sec_intro")) + '</h2><div class="prose">' + linebreaks(q.intro) + "</div>" +
        '<div class="tiles"><div class="tile"><b>' + esc(t("dodge_type")) + ":</b><br>" + esc(taskTypeLabel(q.task_type)) + '</div><div class="tile"><b>' + esc(t("duration")) + ":</b><br>" + q.duration + " " + esc(t("lessons")) + "</div></div>";
    } else if (section === "task") {
      body = '<h2 class="h2">' + esc(t("sec_task")) + '</h2><div class="callout-amber prose">' + linebreaks(q.task) + "</div>";
    } else if (section === "roles") {
      body = '<h2 class="h2">' + esc(t("sec_roles")) + "</h2>";
      if (team) body += '<p class="muted small">' + esc(t("roles_intro")) + " " + (myRole ? esc(t("your_role")) + ': <b class="c-indigo">' + esc(myRole.name) + "</b>." : "") + "</p>";
      else if (!preview) {
        const teams = teamsOf(q).filter(function (tm) { return tm.classId === u.classId; });
        body += '<div class="dashed-box stack"><div class="bold">' + esc(t("join_team_title")) + '</div><p class="small muted">' + esc(t("join_team_hint")) + "</p>" +
          '<form class="grid-3" data-form="team-join" data-quest="' + q.id + '"><label class="field"><span class="label">' + esc(t("existing_team")) + '</span><select name="team" class="input"><option value="">—</option>' +
          teams.map(function (tm) { return '<option value="' + tm.id + '">' + esc(tm.name) + "</option>"; }).join("") + "</select></label>" +
          '<label class="field"><span class="label">' + esc(t("new_team")) + '</span><input class="input" type="text" name="new_team_name" maxlength="80"></label>' +
          '<label class="field"><span class="label">' + esc(t("your_role")) + '</span><select name="role" class="input"><option value="">—</option>' +
          q.roles.map(function (r) { return '<option value="' + r.id + '">' + esc(r.name) + "</option>"; }).join("") + "</select></label>" +
          '<div><button class="btn btn-primary" type="submit"><i data-lucide="user-plus" class="ic"></i>' + esc(t("join_team")) + "</button></div></form></div>";
      }
      body += '<div class="stack-sm">' + (q.roles.map(function (r) {
        return '<div class="role-card' + (myRole && myRole.id === r.id ? " mine" : "") + '"><div class="bold">' + esc(r.name) + '</div><div class="small muted">' + esc(r.duties) + "</div></div>";
      }).join("") || '<p class="muted">' + esc(t("empty")) + "</p>") + "</div>";
    } else if (section === "process") {
      body = processHtml(q, u, team, summary, preview, query);
    } else if (section === "resources") {
      body = '<h2 class="h2">' + esc(t("sec_resources")) + '</h2><p class="small muted">' + esc(t("resources_intro")) + '</p><div class="stack-sm">' +
        (q.resources.map(function (r) {
          return '<a class="link-card" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer"><i data-lucide="external-link" class="ic c-indigo"></i><div><div class="bold small">' + esc(r.title) + "</div>" + (r.note ? '<div class="xs muted">' + esc(r.note) + "</div>" : "") + "</div></a>";
        }).join("") || '<p class="muted">' + esc(t("empty")) + "</p>") + "</div>";
    } else if (section === "evaluation") {
      const auto = summary.stages.filter(function (s) { return s.kind !== "open"; });
      body = '<h2 class="h2">' + esc(t("sec_evaluation")) + '</h2><p class="small muted">' + esc(t("evaluation_intro")) + "</p>" +
        '<table class="table bordered"><thead><tr><th>' + esc(t("criterion")) + '</th><th class="num">' + esc(t("max_points")) + '</th><th class="num">' + esc(t("your_score")) + "</th></tr></thead><tbody>" +
        summary.criteria.map(function (c) {
          const sc = summary.scores[c.id];
          return "<tr><td>" + esc(c.name) + (c.description ? '<div class="xs muted">' + esc(c.description) + "</div>" : "") + '</td><td class="num bold">' + c.max_points + '</td><td class="num">' + (sc != null ? sc : '<span class="xs muted">—</span>') + "</td></tr>";
        }).join("") +
        '<tr class="total"><td>' + esc(t("rubric_total")) + '</td><td class="num">' + summary.rubric_max + '</td><td class="num">' + (summary.rubric_complete ? summary.rubric : "—") + "</td></tr></tbody></table>" +
        '<p class="xs muted">' + esc(t("auto_checked")) + ": " + (auto.map(function (s) { return esc(s.title); }).join(", ") || "—") + '.</p><p class="xs muted">' + esc(t("grade_formula")) + "</p>";
    } else if (section === "conclusion") {
      body = '<h2 class="h2">' + esc(t("sec_conclusion")) + '</h2><div class="prose">' + linebreaks(q.conclusion) + "</div>";
      if (!preview) body += feedbackForm(q, u, "conclusion");
    }
    if (next && section !== "process") body += '<div><a class="btn btn-primary" href="#/quest/' + q.id + "/" + next + '">' + esc(t("next")) + " →</a></div>";

    const side = keys.map(function (k) {
      return '<a href="#/quest/' + q.id + "/" + k + '" class="' + (k === section ? "active" : "") + '"><i data-lucide="' + SECTION_ICONS[k] + '" class="ic"></i>' + esc(t("sec_" + k)) + "</a>";
    }).join("");
    const members = team ? team.members.map(function (m) {
      const st = byId(db.users, m.userId); const role = m.roleId ? byId(q.roles, m.roleId) : null;
      return '<div class="row-between xs"><span class="bold">' + esc(displayName(st)) + '</span><span class="chip chip-slate">' + (role ? esc(role.name) : "—") + "</span></div>";
    }).join("") : "";
    return { nav: preview ? "tquests" : "home", title: q.title + " — " + t("app_name"), scroll: !query.keep, html:
      '<section class="stack-lg"><div class="card card-row"><div><div class="row small"><span class="chip chip-indigo mono">' + esc(q.access_code) + '</span><span class="muted">' + esc(q.topic) + '</span></div><h1 class="h1">' + esc(q.title) + "</h1></div>" +
      '<div class="progress-box"><div class="row-between small bold"><span>' + esc(t("team_progress")) + ": " + summary.done + " / " + summary.total + '</span><span class="c-indigo">' + summary.percent + '%</span></div><div class="progress"><span style="width: ' + summary.percent + '%"></span></div></div></div>' +
      (preview ? '<div class="alert info"><i data-lucide="eye" class="ic"></i>' + esc(t("preview_note")) + ' <a href="#/teacher/quest/' + q.id + '">' + esc(t("back_to_builder")) + "</a></div>" : "") +
      '<div class="player"><aside class="card side-nav">' + side + '</aside><div class="card card-lg stack">' + body + "</div>" +
      '<aside class="stack"><div class="card stack-sm"><div class="row bold"><i data-lucide="users" class="ic-md c-teal"></i>' + esc(team ? team.name : (preview ? t("preview") : t("no_team_yet"))) + "</div>" + members + "</div>" +
      '<div class="dark-card"><div class="bold">' + esc(t("mentor_tip")) + "</div><p>" + esc(t("mentor_text")) + "</p></div></aside></div></section>" };
  }

  function processHtml(q, u, team, summary, preview, query) {
    let html = '<h2 class="h2">' + esc(t("sec_process")) + "</h2>";
    if (!team && !preview) html += '<div class="alert warning"><a href="#/quest/' + q.id + '/roles">' + esc(t("need_team")) + "</a></div>";
    const rows = stageRows(summary.stages, summary.progress, preview);
    if (!rows.length) return html + '<p class="muted">' + esc(t("empty")) + "</p>";
    let idx = parseInt(query.stage, 10);
    if (isNaN(idx)) { idx = rows.findIndex(function (r) { return r.state === "open"; }); if (idx < 0) idx = rows.length - 1; }
    idx = Math.min(Math.max(idx, 0), rows.length - 1);
    html += '<div class="stepper">' + rows.map(function (r, i) {
      const cur = i === idx ? " current" : "";
      if (r.state === "locked") return '<span class="step locked' + cur + '"><span class="step-top">' + esc(t("stage")) + " " + (i + 1) + " • " + esc(t("locked_short")) + '</span><span class="step-title">' + esc(r.stage.title) + "</span></span>";
      return '<a href="#/quest/' + q.id + "/process?stage=" + i + '" class="step ' + r.state + cur + '"><span class="step-top">' + esc(t("stage")) + " " + (i + 1) + " • " + esc(r.state === "done" ? t("done") : t("active")) + '</span><span class="step-title">' + esc(r.stage.title) + "</span></a>";
    }).join("") + "</div>";
    const row = rows[idx], st = row.stage, last = row.last;
    html += '<div class="divider"></div><div class="row-between"><h3 class="h3">' + esc(t("stage")) + " " + (idx + 1) + ". " + esc(st.title) + '</h3><span class="chip chip-amber">' + st.points + " " + esc(t("points")) + "</span></div>";
    if (row.state === "locked") return html + '<div class="locked-box"><i data-lucide="lock" class="ic-lg"></i><div>' + esc(t("locked_text")) + "</div></div>";
    html += '<div class="prose">' + linebreaks(st.description) + "</div>";
    const dis = team ? "" : " disabled";
    const attrs = ' data-quest="' + q.id + '" data-stage="' + st.id + '" data-index="' + idx + '"';
    if (st.kind === "quiz") {
      const letters = ["А", "Б", "В", "Г", "Ґ", "Д", "Е", "Є"];
      html += '<div class="stack-sm">' + optionList(st).map(function (opt, i) {
        let cls = "";
        if (last && last.details.choice === i) cls = last.passed ? " chosen-ok" : " chosen-bad";
        return '<button type="button" class="option' + cls + '" data-action="quiz" data-choice="' + i + '"' + attrs + dis + "><b>" + letters[i % letters.length] + ")</b> " + esc(opt) + "</button>";
      }).join("") + "</div>";
    } else if (st.kind === "code") {
      html += '<form class="stack-sm" data-form="code"' + attrs + '><textarea name="code" class="code-editor" rows="11" spellcheck="false">' + esc(last ? last.answer : st.starter_code) + "</textarea>" +
        '<div class="row">' + (team ? '<button class="btn btn-primary" type="submit"><i data-lucide="play" class="ic"></i>' + esc(t("run_tests")) + "</button>" : "") +
        '<button class="btn btn-light" type="button" data-action="try-run"><i data-lucide="terminal" class="ic"></i>' + esc(t("try_run")) + "</button>" +
        '<span class="small muted">' + esc(t("tests_count")) + ": " + st.tests.length + " • " + esc(t("checked_on_server")) + '</span></div><pre class="console" hidden></pre></form>';
      if (last) {
        const d = last.details;
        if (d.error) html += '<div class="test-row bad">✗ ' + esc(t("error")) + ": " + esc(d.error) + "</div>";
        html += '<div class="stack-xs">' + (d.results || []).map(function (r, i) {
          return '<div class="test-row ' + (r.ok ? "ok" : "bad") + '">' + (r.ok ? "✓" : "✗") + " " + esc(t("test")) + " " + (i + 1) + ": " + esc(r.call) + " → " + esc(r.got) + (r.ok ? "" : " (" + esc(t("expected_short")) + " " + esc(r.expected) + ")") + "</div>";
        }).join("") + "</div>";
      }
    } else {
      html += '<form class="stack-sm" data-form="open"' + attrs + '><textarea name="answer" rows="5" class="input" placeholder="' + esc(t("answer_placeholder")) + '">' + esc(last ? last.answer : "") + "</textarea>" +
        (team ? '<div><button class="btn btn-primary" type="submit"><i data-lucide="send" class="ic"></i>' + esc(t("submit")) + "</button></div>" : "") +
        '<p class="small muted">' + esc(t("open_note")) + " (" + esc(t("up_to")) + " " + st.points + " " + esc(t("points")) + ").</p></form>";
      if (last) html += last.details.graded ? '<div class="test-row ok">✓ ' + esc(t("graded")) + ": " + last.score + " / " + st.points + "</div>" : '<div class="test-row wait">⏳ ' + esc(t("awaiting_grade")) + "</div>";
    }
    if (st.hint) html += '<details class="hint"><summary>' + esc(t("hint")) + "</summary><div>" + esc(st.hint).replace(/\n/g, "<br>") + "</div></details>";
    return html;
  }

  function feedbackForm(q, u, back) {
    const fb = db.feedback.find(function (f) { return f.questId === q.id && f.userId === u.id; });
    const answers = fb ? fb.answers : [];
    const refl = reflectionList(q);
    return '<form class="stack" data-form="feedback" data-quest="' + q.id + '" data-back="' + back + '">' +
      (refl.length ? '<div class="stack-sm"><div class="bold">' + esc(t("reflection")) + "</div>" + refl.map(function (rq, i) {
        return '<label class="field"><span class="label">' + esc(rq) + '</span><textarea name="r_' + i + '" rows="2" class="input">' + esc(answers[i] || "") + "</textarea></label>";
      }).join("") + "</div>" : "") +
      '<div class="panel-soft stack-sm"><div class="bold">' + esc(t("feedback_title")) + '</div><div class="stars" data-stars>' +
      [1, 2, 3, 4, 5].map(function (n) { return '<label><input type="radio" name="rating" value="' + n + '"' + (fb && fb.rating === n ? " checked" : "") + " required><span>★</span></label>"; }).join("") +
      '</div><textarea name="text" rows="2" class="input" placeholder="' + esc(t("feedback_placeholder")) + '">' + esc(fb ? fb.text : "") + "</textarea>" +
      '<div><button class="btn btn-teal" type="submit">' + (fb ? "✓ " + esc(t("feedback_update")) : esc(t("send_feedback"))) + "</button></div></div></form>";
  }

  function badgeChip(b, withCode) {
    const suffix = withCode ? " · " + esc(b.quest.access_code) : "";
    if (b.stage) return '<span class="badge-chip" title="' + esc(t("badge_stage_d")) + '">💻 ' + esc(b.stage.title) + "</span>";
    const icon = { first_step: "🚀", clean_code: "✨", finisher: "🏁", reflective: "💬" }[b.code];
    return '<span class="badge-chip" title="' + esc(t("badge_" + b.code + "_d")) + '">' + icon + " " + esc(t("badge_" + b.code)) + suffix + "</span>";
  }

  function myResults(u) {
    let done = 0, total = 0; const all = [];
    const rows = studentQuests(u).map(function (q) {
      const s = teamSummary(q, teamOf(q, u));
      const hasFb = db.feedback.some(function (f) { return f.questId === q.id && f.userId === u.id; });
      done += s.done; total += s.total;
      badges(s, hasFb).forEach(function (b) { if (b.earned) { b.quest = q; all.push(b); } });
      return '<tr><td><a class="bold" href="#/quest/' + q.id + '/intro">' + esc(q.title) + '</a><div class="xs muted mono">' + esc(q.access_code) + ' · <a href="#/results/' + q.id + '">' + esc(t("details")) + "</a></div></td>" +
        "<td>" + s.done + "/" + s.total + '</td><td class="num">' + s.auto + "/" + s.auto_max + '</td><td class="right">' +
        (s.grade ? '<span class="grade-chip">' + s.grade + " / 12</span>" : '<span class="xs muted">' + esc(t("awaiting_eval")) + "</span>") + "</td></tr>";
    }).join("") || '<tr><td colspan="4" class="muted">' + esc(t("no_quests")) + "</td></tr>";
    return { nav: "results", title: t("results") + " — " + t("app_name"), html:
      '<section class="stack-lg"><div class="grid-3"><div class="card stat"><div class="stat-label">' + esc(t("stages_done")) + '</div><div class="stat-value">' + done + " / " + total + "</div></div>" +
      '<div class="card stat"><div class="stat-label">' + esc(t("quests_count")) + '</div><div class="stat-value">' + studentQuests(u).length + "</div></div>" +
      '<div class="card stat"><div class="stat-label">' + esc(t("badges")) + '</div><div class="stat-value">' + all.length + "</div></div></div>" +
      '<div class="card card-lg"><h2 class="h3 mb">' + esc(t("results")) + '</h2><table class="table"><thead><tr><th>' + esc(t("webquest")) + "</th><th>" + esc(t("stages_title")) + '</th><th class="num">' + esc(t("points")) + '</th><th class="right">' + esc(t("grade")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      '<div class="card card-lg"><h2 class="h3 mb">' + esc(t("badges")) + '</h2><div class="badge-wrap">' + (all.map(function (b) { return badgeChip(b, true); }).join("") || '<span class="small muted">' + esc(t("no_badges")) + "</span>") + "</div></div></section>" };
  }

  function questResults(u, id) {
    const q = questById(id);
    if (!q || !canAccess(u, q)) return null;
    const team = teamOf(q, u);
    const s = teamSummary(q, team);
    const fb = db.feedback.some(function (f) { return f.questId === q.id && f.userId === u.id; });
    const rows = stageRows(s.stages, s.progress, false);
    return { nav: "results", title: t("results") + ": " + q.title + " — " + t("app_name"), html:
      '<section class="stack-lg"><div class="card card-row"><div><p class="xs muted"><a href="#/results">← ' + esc(t("results")) + '</a></p><h1 class="h1">' + esc(q.title) + '</h1><p class="small muted">' +
      (team ? esc(t("team")) + ": " + esc(team.name) : esc(t("no_team_yet"))) + '</p></div><a class="btn btn-light btn-sm" href="#/quest/' + q.id + '/intro">' + esc(t("open")) + "</a></div>" +
      '<div class="grid-3"><div class="card stat"><div class="stat-label">' + esc(t("stages_done")) + '</div><div class="stat-value">' + s.done + " / " + s.total + "</div></div>" +
      '<div class="card stat"><div class="stat-label">' + esc(t("points")) + '</div><div class="stat-value">' + s.auto + " / " + s.auto_max + "</div></div>" +
      '<div class="card stat"><div class="stat-label">' + esc(t("grade")) + '</div><div class="stat-value">' + (s.grade ? s.grade + " / 12" : '<span class="small muted">' + esc(t("awaiting_eval")) + "</span>") + "</div></div></div>" +
      '<div class="card card-lg"><h2 class="h3 mb">' + esc(t("stages_title")) + '</h2><table class="table"><thead><tr><th>' + esc(t("stage")) + "</th><th>" + esc(t("status")) + '</th><th class="num">' + esc(t("attempts")) + '</th><th class="num">' + esc(t("points")) + "</th></tr></thead><tbody>" +
      rows.map(function (r, i) {
        const state = r.state === "done" ? "✓ " + esc(t("done")) : r.state === "open" ? "● " + esc(t("active")) : "🔒 " + esc(t("locked_short"));
        return "<tr><td>" + (i + 1) + ". " + esc(r.stage.title) + "</td><td>" + state + '</td><td class="num">' + r.attempts + '</td><td class="num">' + r.best + " / " + r.stage.points + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="card card-lg"><h2 class="h3 mb">' + esc(t("badges")) + '</h2><div class="badge-wrap">' +
      (badges(s, fb).filter(function (b) { return b.earned; }).map(function (b) { return badgeChip(b, false); }).join("") || '<span class="small muted">' + esc(t("no_badges")) + "</span>") + "</div></div>" +
      '<div class="card card-lg stack"><h2 class="h3">' + esc(t("feedback_title")) + "</h2>" + feedbackForm(q, u, "results") + "</div></section>" };
  }

  // ------------------------------------------------------------------ учитель
  function statusChip(q) { return '<span class="status ' + q.status + '">' + esc(t("status_" + q.status)) + "</span>"; }

  function teacherHome(u) {
    const rows = teacherQuests(u).map(function (q) {
      return '<tr><td class="bold"><span class="qc-title"><span class="qc-mini cv-' + coverTheme(q) + '"><i data-lucide="' + coverIcon(q) + '" class="ic"></i></span>' + esc(q.title) + "</span></td>" +
        '<td class="xs">' + esc(taskTypeLabel(q.task_type)) + '</td><td class="xs">' + (q.classIds.map(className).join(", ") || "—") + '</td><td class="mono xs nowrap">' + esc(q.access_code) + "</td>" +
        "<td>" + statusChip(q) + '</td><td class="num">' + q.stages.length + '</td><td class="num">' + teamsOf(q).length + "</td>" +
        '<td class="actions"><a class="btn-mini" href="#/teacher/quest/' + q.id + '">' + esc(t("edit")) + '</a><a class="btn-mini" href="#/quest/' + q.id + '/intro">' + esc(t("preview")) + '</a><a class="btn-mini indigo" href="#/teacher/journal/' + q.id + '">' + esc(t("journal")) + "</a></td></tr>";
    }).join("") || '<tr><td colspan="8" class="muted">' + esc(t("empty")) + "</td></tr>";
    return { nav: "tquests", title: t("nav_tquests") + " — " + t("app_name"), html:
      '<section class="stack-lg"><div class="row-between wrap"><div><h1 class="h1">' + esc(t("teacher_quests_title")) + '</h1><p class="small muted">' + esc(t("teacher_cabinet")) + " • " + esc(t("classes")) + ": " + esc(db.classes.map(function (c) { return c.name; }).join(", ")) + "</p></div>" +
      '<a class="btn btn-gradient" href="#/teacher/new"><i data-lucide="plus" class="ic"></i>' + esc(t("new_quest")) + "</a></div>" +
      '<div class="card no-pad scroll-x"><table class="table"><thead><tr><th>' + esc(t("title_col")) + "</th><th>" + esc(t("dodge_type")) + "</th><th>" + esc(t("classes")) + "</th><th>" + esc(t("code")) + "</th><th>" + esc(t("status")) + '</th><th class="num">' + esc(t("stages_count")) + '</th><th class="num">' + esc(t("teams_count")) + "</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      '<div class="card card-lg stack-sm"><h2 class="h3">' + esc(t("data_title")) + '</h2><p class="small muted">' + esc(t("data_hint")) + '</p><div class="row wrap">' +
      '<button class="btn btn-light btn-sm" type="button" data-action="export-data"><i data-lucide="download" class="ic"></i>' + esc(t("export_data")) + "</button>" +
      '<label class="btn btn-light btn-sm"><i data-lucide="upload" class="ic"></i>' + esc(t("import_data")) + '<input type="file" accept=".json,application/json" data-action="import-data" hidden></label>' +
      '<button class="btn btn-light btn-sm" type="button" data-action="reset-data"><i data-lucide="rotate-ccw" class="ic"></i>' + esc(t("reset_data")) + "</button></div></div></section>" };
  }

  function field(label, input, tip) {
    return '<div class="field"><label class="label">' + esc(label) + "</label>" + (tip ? '<p class="tip">' + esc(tip) + "</p>" : "") + input + "</div>";
  }
  function inputText(name, value, extra) { return '<input class="input" type="text" name="' + name + '" value="' + esc(value) + '"' + (extra || "") + ">"; }
  function textarea(name, value, rows, cls) { return '<textarea class="' + (cls || "input") + '" name="' + name + '" rows="' + (rows || 4) + '"' + (cls === "code" ? ' spellcheck="false"' : "") + ">" + esc(value) + "</textarea>"; }
  function select(name, options, value) {
    return '<select class="input" name="' + name + '">' + options.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(value) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>";
  }
  function rowsEditor(kind, items, cols) {
    const rows = items.map(function (it) { return rowHtml(kind, it); }).join("");
    const label = { roles: "add_role", resources: "add_resource", criteria: "add_criterion" }[kind];
    return '<div class="fs-rows stack-sm" data-rows="' + kind + '">' + rows + '</div><button type="button" class="link-btn" data-action="add-row" data-kind="' + kind + '">+ ' + esc(t(label)) + "</button>";
  }
  function rowHtml(kind, it) {
    it = it || {};
    const del = '<button type="button" class="trash" data-action="del-row" title="' + esc(t("delete")) + '"><i data-lucide="trash-2" class="ic"></i></button>';
    const hid = '<input type="hidden" data-f="id" value="' + (it.id || "") + '">';
    if (kind === "roles") return '<div class="fs-row cols-2" data-row>' + hid + '<div><input class="input" data-f="name" placeholder="' + esc(t("role_name")) + '" value="' + esc(it.name) + '"></div><div><input class="input" data-f="duties" placeholder="' + esc(t("duties")) + '" value="' + esc(it.duties) + '"></div>' + del + "</div>";
    if (kind === "resources") return '<div class="fs-row cols-3" data-row>' + hid + '<div><input class="input" data-f="title" placeholder="' + esc(t("res_title")) + '" value="' + esc(it.title) + '"></div><div><input class="input" type="url" data-f="url" placeholder="https://" value="' + esc(it.url) + '"></div><div><input class="input" data-f="note" placeholder="' + esc(t("res_note")) + '" value="' + esc(it.note) + '"></div>' + del + "</div>";
    return '<div class="fs-row cols-3" data-row>' + hid + '<div><input class="input" data-f="name" placeholder="' + esc(t("crit_name")) + '" value="' + esc(it.name) + '"></div><div><input class="input" data-f="description" placeholder="' + esc(t("crit_desc")) + '" value="' + esc(it.description) + '"></div><div><input class="input" type="number" min="1" max="20" data-f="max_points" placeholder="' + esc(t("crit_max")) + '" value="' + (it.max_points || 3) + '"></div>' + del + "</div>";
  }

  function builder(u, id) {
    const isNew = !id;
    const q = isNew ? { id: 0, title: "", topic: "", grade: 10, task_type: "analytical", work_mode: "team", duration: 2, cover: "", icon: "",
      intro: "", task: "", conclusion: "", reflection_questions: "", teacher_page: "", access_code: "", status: "draft",
      classIds: [], participantIds: [], roles: [], stages: [], resources: [], criteria: [] } : questById(id);
    if (!q || (!isNew && !canEdit(u, q))) return null;
    const items = checklist(q), ready = readiness(items), canPub = canPublish(items);
    const stages = stagesOf(q);
    const block = function (n, icon, title, inner) {
      return '<div class="card card-lg stack"' + (n === 5 ? ' id="stages"' : "") + '><h2 class="block-title"><span class="num-badge">' + n + '</span><i data-lucide="' + icon + '" class="ic c-indigo"></i>' + esc(t(title)) + "</h2>" + inner + "</div>";
    };
    const passport = field(t("f_title") + " *", inputText("title", q.title, " required maxlength=\"200\"")) +
      '<div class="grid-2 gap-sm">' + field(t("f_topic"), inputText("topic", q.topic)) +
      field(t("f_grade"), select("grade", [[10, "10"], [11, "11"], [12, "12"]], q.grade)) +
      field(t("f_task_type"), select("task_type", LISTS.TASK_TYPES.map(function (x) { return [x[0], taskTypeLabel(x[0])]; }), q.task_type), t("tip_task_type")) +
      field(t("f_duration"), '<input class="input" type="number" name="duration" min="1" max="20" value="' + q.duration + '">') + "</div>" +
      field(t("f_mode"), select("work_mode", [["team", t("mode_team")], ["individual", t("mode_individual")]], q.work_mode)) +
      '<div class="field"><span class="label">' + esc(t("f_cover")) + '</span><div class="swatches">' +
      [["", t("auto")]].concat(LISTS.COVERS).map(function (c) { return '<label class="swatch cv-' + (c[0] || "auto") + '" title="' + esc(c[1]) + '"><input type="radio" name="cover" value="' + c[0] + '"' + (q.cover === c[0] ? " checked" : "") + "><span>" + (c[0] ? "" : esc(t("auto"))) + "</span></label>"; }).join("") + "</div></div>" +
      '<div class="field"><span class="label">' + esc(t("f_icon")) + '</span><div class="icon-pick">' +
      [["", t("auto")]].concat(LISTS.ICONS).map(function (c) { return '<label title="' + esc(c[1]) + '"><input type="radio" name="icon" value="' + c[0] + '"' + (q.icon === c[0] ? " checked" : "") + "><span>" + (c[0] ? '<i data-lucide="' + c[0] + '" class="ic-md"></i>' : esc(t("auto"))) + "</span></label>"; }).join("") +
      '</div><p class="tip">' + esc(t("tip_cover")) + "</p></div>" +
      '<div class="field"><span class="label">' + esc(t("f_classes")) + '</span><div class="chips">' +
      db.classes.map(function (c) { return '<label><input type="checkbox" name="classes" value="' + c.id + '"' + (q.classIds.indexOf(c.id) >= 0 ? " checked" : "") + "> " + esc(c.name) + "</label>"; }).join(" ") + "</div></div>";
    let stageBlock;
    if (isNew) stageBlock = '<p class="small muted">' + esc(t("save_first")) + "</p>";
    else stageBlock = '<div class="stack-sm">' + (stages.map(function (s, i) {
      return '<div class="stage-row"><span class="row"><span class="num-badge">' + (i + 1) + '</span><a class="bold small" href="#/teacher/quest/' + q.id + "/stage/" + s.id + '">' + esc(s.title) + '</a><span class="chip chip-white">' + esc(kindLabel(s.kind)) + "</span>" +
        (s.kind === "code" ? '<span class="xs muted">' + s.tests.length + " " + esc(t("tests_n")) + "</span>" : "") + '</span><span class="row"><span class="xs bold">' + s.points + " " + esc(t("points")) + "</span>" +
        (i ? '<button class="icon-btn" type="button" data-action="stage-up" data-stage="' + s.id + '" title="↑"><i data-lucide="arrow-up" class="ic"></i></button>' : "") +
        '<a class="icon-btn" href="#/teacher/quest/' + q.id + "/stage/" + s.id + '" title="' + esc(t("edit")) + '"><i data-lucide="pencil" class="ic"></i></a>' +
        '<button class="icon-btn danger" type="button" data-action="stage-del" data-stage="' + s.id + '" title="' + esc(t("delete")) + '"><i data-lucide="trash-2" class="ic"></i></button></span></div>';
    }).join("") || '<p class="small muted">' + esc(t("add_stages_below")) + "</p>") + "</div>" +
      '<div class="dashed-box stack-sm"><div class="bold small c-indigo-dark">' + esc(t("add_stage")) + '</div><div class="grid-new-stage"><input type="text" data-new-stage="title" placeholder="' + esc(t("stage_name")) + '">' +
      '<select data-new-stage="kind"><option value="code">' + esc(t("kind_code")) + '</option><option value="quiz">' + esc(t("kind_quiz")) + '</option><option value="open">' + esc(t("kind_open")) + "</option></select></div>" +
      '<div><button class="btn btn-primary btn-sm" type="button" data-action="stage-add">+ ' + esc(t("add_stage")) + "</button></div></div>";
    const publishBtn = q.status === "published" ? '<button class="btn btn-light" type="button" data-action="unpublish">' + esc(t("unpublish")) + "</button>" :
      '<button class="btn btn-gradient" type="submit" form="quest-form" name="then" value="publish"' + (!isNew && !canPub ? ' disabled title="' + esc(t("publish_blocked")) + '"' : "") + '><i data-lucide="send" class="ic"></i>' + esc(t("publish")) + "</button>";
    return { nav: "builder", title: t("builder_title") + " — " + t("app_name"), html:
      '<section class="stack-lg"><div class="card card-row"><div><h1 class="h1">' + esc(t("builder_title")) + (isNew ? "" : ': <span class="c-indigo">' + esc(q.title) + "</span>") + '</h1><p class="small muted">' + esc(t("builder_hint")) + "</p>" +
      (isNew ? "" : '<div class="row xs mt"><span class="chip chip-indigo mono">' + esc(q.access_code) + "</span>" + statusChip(q) + "</div>") + '</div><div class="row">' +
      (isNew ? "" : '<a class="btn btn-light" href="#/quest/' + q.id + '/intro"><i data-lucide="eye" class="ic"></i>' + esc(t("preview")) + "</a>") +
      '<button class="btn btn-light" type="submit" form="quest-form"><i data-lucide="save" class="ic"></i>' + esc(t("save")) + "</button>" + publishBtn + "</div></div>" +
      '<div class="builder"><div class="stack-lg"><form id="quest-form" class="stack-lg" data-form="quest" data-quest="' + (q.id || "") + '" novalidate>' +
      block(1, "settings-2", "b_passport", passport) +
      block(2, "book-open", "b_intro", '<p class="tip">' + esc(t("tip_intro")) + "</p>" + textarea("intro", q.intro, 5)) +
      block(3, "target", "b_task", '<p class="tip">' + esc(t("tip_task")) + "</p>" + textarea("task", q.task, 5)) +
      block(4, "users", "b_roles", '<p class="tip">' + esc(t("tip_roles")) + "</p>" + rowsEditor("roles", q.roles)) +
      block(5, "list-checks", "b_process", stageBlock) +
      block(6, "link", "b_resources", '<p class="tip">' + esc(t("tip_resources")) + "</p>" + rowsEditor("resources", q.resources)) +
      block(7, "clipboard-check", "b_rubric", '<p class="tip">' + esc(t("tip_rubric")) + "</p>" + rowsEditor("criteria", q.criteria)) +
      block(8, "flag", "b_conclusion", field(t("b_conclusion"), textarea("conclusion", q.conclusion, 4), t("tip_conclusion")) + field(t("f_reflection"), textarea("reflection_questions", q.reflection_questions, 3)) + field(t("f_teacher_page"), textarea("teacher_page", q.teacher_page, 3))) +
      '<div class="sticky-save"><button class="btn btn-light" type="submit"><i data-lucide="save" class="ic"></i>' + esc(t("save")) + "</button>" +
      (q.status !== "published" ? '<button class="btn btn-gradient" type="submit" name="then" value="publish"' + (!isNew && !canPub ? " disabled" : "") + '><i data-lucide="send" class="ic"></i>' + esc(t("publish")) + "</button>" : "") + "</div></form></div>" +
      '<aside class="builder-side stack"><div class="card card-lg stack-sm"><h3 class="h3">' + esc(t("checklist_title")) + "</h3>" +
      items.map(function (it) { return '<div class="check ' + (it[1] ? "ok" : "") + '"><span>' + (it[1] ? "✓" : "○") + "</span><span>" + esc(t(it[0])) + "</span></div>"; }).join("") +
      '<div class="small muted pt">' + esc(t("readiness")) + ": <b>" + ready + '%</b></div><div class="progress"><span style="width: ' + ready + '%"></span></div>' +
      (!isNew && !canPub ? '<p class="xs muted">' + esc(t("publish_blocked")) + "</p>" : "") + "</div>" +
      '<div class="tip-card"><b>' + esc(t("tip_title")) + "</b> " + esc(t("tip_text")) + "</div>" +
      (isNew ? "" : '<button class="link-btn danger" type="button" data-action="quest-del" data-quest="' + q.id + '"><i data-lucide="trash-2" class="ic"></i>' + esc(t("delete_quest")) + "</button>") +
      "</aside></div></section>",
      modal: parseHash().query.published && q.status === "published" ? publishedModal(q) : "" };
  }

  function publishedModal(q) {
    return '<div class="modal-backdrop" data-modal><div class="modal"><div class="row-between"><span class="chip chip-teal"><i data-lucide="radio" class="ic-sm"></i>' + esc(t("published")) + '</span><button class="icon-btn" type="button" data-action="close-modal"><i data-lucide="x" class="ic"></i></button></div>' +
      '<h3 class="h2">' + esc(q.title) + '</h3><p class="small muted">' + esc(t("publish_hint")) + '</p><div class="code-box"><div class="label upper">' + esc(t("access_code")) + '</div><div class="row center"><span class="code-big" id="access-code">' + esc(q.access_code) + "</span>" +
      '<button class="icon-btn indigo" type="button" data-action="copy-code"><i data-lucide="copy" class="ic-md"></i></button></div><div class="xs muted">' + esc(t("classes")) + ": " + (q.classIds.map(className).join(", ") || "—") + "</div></div>" +
      '<div class="row"><a class="btn btn-primary grow" href="#/quest/' + q.id + '/intro"><i data-lucide="eye" class="ic"></i>' + esc(t("preview_as_student")) + '</a><button class="btn btn-light" type="button" data-action="close-modal">' + esc(t("close")) + "</button></div></div></div>";
  }

  function stageEditor(u, qid, sid) {
    const q = questById(qid);
    if (!q || !canEdit(u, q)) return null;
    const s = byId(q.stages, sid);
    if (!s) return null;
    const testsText = s.tests.map(function (x) { return x.call + " => " + x.expected; }).join("\n");
    return { nav: "builder", title: t("stage_editor") + " — " + t("app_name"), html:
      '<section class="stack-lg narrow"><div class="card card-row"><div><a class="small" href="#/teacher/quest/' + q.id + '">← ' + esc(q.title) + '</a><h1 class="h1">' + esc(t("stage_editor")) + ": " + esc(s.title) + "</h1></div></div>" +
      '<form class="card card-lg stack" data-form="stage" data-quest="' + q.id + '" data-stage="' + s.id + '" novalidate><div class="grid-3">' +
      field(t("order"), '<input class="input" type="number" min="1" name="order" value="' + s.order + '">') +
      field(t("kind"), select("kind", [["quiz", t("kind_quiz")], ["code", t("kind_code")], ["open", t("kind_open")]], s.kind)) +
      field(t("points"), '<input class="input" type="number" min="1" max="100" name="points" value="' + s.points + '">') + "</div>" +
      field(t("stage_title") + " *", inputText("title", s.title, ' maxlength="200"')) + field(t("description"), textarea("description", s.description, 4)) +
      '<div class="kind-block stack" data-kind="quiz">' + field(t("options"), textarea("options", s.options, 4)) + field(t("correct_option"), '<input class="input" type="number" min="1" name="correct_option" value="' + (s.correct_option || "") + '">') + "</div>" +
      '<div class="kind-block stack" data-kind="code">' + field(t("starter_code"), textarea("starter_code", s.starter_code, 6, "code")) + field(t("tests_text"), textarea("tests_text", testsText, 4, "code"), "bubble_sort([3, 1, 2]) => [1, 2, 3]") + "</div>" +
      field(t("hint_label"), inputText("hint", s.hint)) + '<div class="field-error" data-errors></div>' +
      '<div class="row"><button class="btn btn-primary" type="submit"><i data-lucide="save" class="ic"></i>' + esc(t("save")) + '</button><a class="btn btn-light" href="#/teacher/quest/' + q.id + '">' + esc(t("cancel")) + "</a></div></form></section>",
      after: function () { syncKind(); } };
  }
  function syncKind() {
    const k = document.querySelector("form[data-form=stage] select[name=kind]");
    if (!k) return;
    document.querySelectorAll(".kind-block").forEach(function (b) { b.hidden = b.dataset.kind !== k.value; });
  }

  function journal(u, id, query) {
    const quests = teacherQuests(u);
    // Без вибору відкриваємо вебквест, у якому найбільше команд (там є що оцінювати)
    const q = id ? questById(id) : quests.slice().sort(function (a, b) { return teamsOf(b).length - teamsOf(a).length; })[0];
    if (!q) return { nav: "journal", title: t("journal_title"), html: '<p class="muted">' + esc(t("empty")) + "</p>" };
    if (!canEdit(u, q)) return null;
    let classId = query.class != null ? query.class : (q.classIds[0] ? String(q.classIds[0]) : "");
    const teams = teamsOf(q).filter(function (tm) { return !classId || String(tm.classId) === classId; });
    const stages = stagesOf(q), criteria = q.criteria;
    const m = questMetrics(q, teams);
    const stat = function (label, value, cls) { return '<div class="card stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value' + (cls ? " " + cls : "") + '">' + value + "</div></div>"; };
    const rows = teams.map(function (tm) {
      const s = teamSummary(q, tm);
      const members = tm.members.map(function (mm) { const st = byId(db.users, mm.userId); const r = mm.roleId ? byId(q.roles, mm.roleId) : null; return esc(displayName(st)) + (r ? " (" + esc(r.name) + ")" : ""); }).join(", ");
      const cells = stages.map(function (st) {
        const p = s.progress[st.id];
        if (!p.attempts) return '<td class="num"><span class="faint">—</span></td>';
        if (st.kind === "open") return '<td class="num"><input class="score" type="number" min="0" max="' + st.points + '" data-score="s" data-team="' + tm.id + '" data-stage="' + st.id + '" value="' + (p.last.details.graded ? p.last.score : "") + '">' +
          '<details class="answer"><summary>' + esc(t("view_answer")) + '</summary><div class="answer-text">' + urlize(p.last.answer) + "</div></details></td>";
        return '<td class="num"><span class="c-emerald bold">' + p.best + "</span></td>";
      }).join("");
      const rub = criteria.map(function (c) { const v = s.scores[c.id]; return '<td class="num"><input class="score" type="number" min="0" max="' + c.max_points + '" data-score="r" data-team="' + tm.id + '" data-crit="' + c.id + '" value="' + (v != null ? v : "") + '"></td>'; }).join("");
      return '<tr><td><div class="bold small">' + esc(tm.name) + (!classId && tm.classId ? ' <span class="xs muted">' + esc(className(tm.classId)) + "</span>" : "") + '</div><div class="xs muted">' + members + "</div></td>" + cells + rub +
        '<td class="num bold">' + (s.auto + s.rubric) + "/" + (s.auto_max + s.rubric_max) + '</td><td class="num">' + (s.grade ? '<span class="grade-chip">' + s.grade + "</span>" : '<span class="faint">—</span>') + "</td></tr>";
    }).join("") || '<tr><td colspan="99" class="muted pad">' + esc(t("no_teams")) + "</td></tr>";
    let withoutTeam = [];
    if (classId) {
      const inTeams = []; teamsOf(q).forEach(function (tm) { tm.members.forEach(function (mm) { inTeams.push(mm.userId); }); });
      withoutTeam = db.users.filter(function (x) { return x.role === "student" && String(x.classId) === classId && inTeams.indexOf(x.id) < 0; });
    }
    return { nav: "journal", title: t("journal_title") + " — " + q.title, html:
      '<section class="stack-lg"><div class="card card-row"><div><h1 class="h1">' + esc(t("journal_title")) + '</h1><p class="small muted">' + esc(t("journal_hint")) + "</p></div>" +
      '<div class="row"><select data-action="journal-quest">' + quests.map(function (x) { return '<option value="' + x.id + '"' + (x.id === q.id ? " selected" : "") + ">" + esc(x.title) + "</option>"; }).join("") + "</select>" +
      '<select data-action="journal-class" data-quest="' + q.id + '"><option value="">' + esc(t("all_classes")) + "</option>" + db.classes.map(function (c) { return '<option value="' + c.id + '"' + (String(c.id) === classId ? " selected" : "") + ">" + esc(c.name) + "</option>"; }).join("") + "</select>" +
      '<button class="btn btn-light btn-sm" type="button" data-action="csv" data-quest="' + q.id + '" data-class="' + esc(classId) + '"><i data-lucide="download" class="ic"></i>' + esc(t("export_csv")) + "</button></div></div>" +
      '<div class="card card-lg"><h2 class="h3 mb">' + esc(t("metrics_title")) + '</h2><div class="grid-3">' +
      stat(t("metrics_teams"), m.teams) + stat(t("metrics_first_try"), m.first_try_pct != null ? m.first_try_pct + " %" : "—") + stat(t("metrics_code_attempts"), fmt1(m.avg_code_attempts)) +
      stat(t("metrics_avg_grade"), fmt1(m.avg_grade)) + stat(t("metrics_avg_rating"), fmt1(m.avg_rating)) +
      stat(t("metrics_hardest"), m.hardest ? esc(m.hardest.title) + '<div class="small muted">' + esc(t("attempts")) + ": " + m.hardest_attempts + "</div>" : "—", "h3") +
      '</div><p class="xs muted mt">' + esc(t("metrics_hint")) + "</p></div>" +
      '<form class="stack" data-form="journal" data-quest="' + q.id + '"><div class="card no-pad scroll-x"><table class="table journal"><thead><tr><th>' + esc(t("team_members_roles")) + "</th>" +
      stages.map(function (s, i) { return '<th class="num" title="' + esc(s.title) + '">Е' + (i + 1) + '<div class="sub">/' + s.points + "</div></th>"; }).join("") +
      criteria.map(function (c, i) { return '<th class="num" title="' + esc(c.name) + '">К' + (i + 1) + '<div class="sub">/' + c.max_points + "</div></th>"; }).join("") +
      '<th class="num">' + esc(t("points")) + '</th><th class="num">' + esc(t("grade")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      (teams.length ? '<div><button class="btn btn-primary" type="submit"><i data-lucide="save" class="ic"></i>' + esc(t("save_rubric")) + "</button></div>" : "") + "</form>" +
      '<div class="xs muted legend">' + stages.map(function (s, i) { return "<div>Е" + (i + 1) + " — " + esc(s.title) + " (" + esc(t(s.kind === "code" ? "legend_code" : s.kind === "quiz" ? "legend_quiz" : "legend_open")) + ")</div>"; }).join("") +
      criteria.map(function (c, i) { return "<div>К" + (i + 1) + " — " + esc(c.name) + "</div>"; }).join("") + '<div class="mt">' + esc(t("grade_formula")) + "</div></div>" +
      (withoutTeam.length ? '<div class="card"><h3 class="h3">' + esc(t("without_team")) + '</h3><p class="small">' + withoutTeam.map(function (x) { return esc(displayName(x)); }).join(", ") + "</p></div>" : "") + "</section>" };
  }

  function journalCsv(q, classId) {
    const stages = stagesOf(q), criteria = q.criteria;
    const cell = function (v) { v = String(v == null ? "" : v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const lines = [["Клас", "Команда", "Учень", "Роль"].concat(stages.map(function (s, i) { return "Е" + (i + 1) + " " + s.title; }), ["Авто"],
      criteria.map(function (c, i) { return "К" + (i + 1) + " " + c.name; }), ["Рубрика", "Оцінка"])];
    teamsOf(q).filter(function (tm) { return !classId || String(tm.classId) === String(classId); }).forEach(function (tm) {
      const s = teamSummary(q, tm);
      const tail = stages.map(function (st) { return s.progress[st.id].attempts ? s.progress[st.id].best : ""; }).concat([s.auto],
        criteria.map(function (c) { return s.scores[c.id] != null ? s.scores[c.id] : ""; }), [s.rubric, s.grade != null ? s.grade : ""]);
      tm.members.forEach(function (mm) {
        const r = mm.roleId ? byId(q.roles, mm.roleId) : null;
        lines.push([className(tm.classId), tm.name, displayName(byId(db.users, mm.userId)), r ? r.name : ""].concat(tail));
      });
    });
    download("journal_" + q.access_code + ".csv", "﻿" + lines.map(function (l) { return l.map(cell).join(";"); }).join("\r\n"), "text/csv;charset=utf-8");
  }

  function feedbackOverview(u) {
    const blocks = teacherQuests(u).map(function (q) {
      const items = db.feedback.filter(function (f) { return f.questId === q.id; });
      const avg = items.length ? items.reduce(function (a, f) { return a + f.rating; }, 0) / items.length : null;
      return '<div class="card card-lg stack-sm"><div class="row-between"><h3 class="h3">' + esc(q.title) + '</h3><span class="c-amber bold nowrap">★ ' + fmt1(avg) + "</span></div>" +
        '<div class="xs muted">' + esc(t("avg_rating")) + ": " + fmt1(avg) + " • " + esc(t("feedback_count")) + ": " + items.length + "</div>" +
        (items.map(function (f) {
          const st = byId(db.users, f.userId);
          return '<div class="fb-item"><div class="row-between xs bold"><span>' + esc(displayName(st)) + (st && st.classId ? " (" + esc(className(st.classId)) + ")" : "") + '</span><span class="c-amber">' + "★".repeat(f.rating) + "</span></div>" +
            (f.text ? '<p class="small">' + esc(f.text).replace(/\n/g, "<br>") + "</p>" : "") +
            (f.answers.some(Boolean) ? '<details class="xs"><summary class="muted">' + esc(t("reflection")) + "</summary>" + f.answers.filter(Boolean).map(function (a) { return "<p>• " + esc(a) + "</p>"; }).join("") + "</details>" : "") + "</div>";
        }).join("") || '<p class="small muted">' + esc(t("no_feedback")) + "</p>") + "</div>";
    }).join("") || '<p class="muted">' + esc(t("empty")) + "</p>";
    return { nav: "feedback", title: t("feedback_list_title") + " — " + t("app_name"), html: '<section class="stack-lg"><h1 class="h1">' + esc(t("feedback_list_title")) + '</h1><div class="grid-2">' + blocks + "</div></section>" };
  }

  // ------------------------------------------------------------------ дії
  function processUrl(qid, index) { return "#/quest/" + qid + "/process?stage=" + index; }

  function recordSubmission(q, st, u, answer, score, passed, details) {
    const team = ensureTeam(q, u);
    const stages = stagesOf(q);
    const progress = teamProgress(team, stages);
    const firstTime = !progress[st.id].done;
    db.submissions.push({ id: newId(), stageId: st.id, teamId: team.id, userId: u.id, answer: answer, score: score,
      passed: passed, details: details, created: Date.now() });
    q.updated = q.updated || 0;
    save();
    const index = stages.findIndex(function (s) { return s.id === st.id; });
    if (passed && st.kind !== "open") {
      if (firstTime) toast(t("stage_done").replace("{score}", score), "success");
      if (index + 1 < stages.length) return go(processUrl(q.id, index + 1));
    }
    go(processUrl(q.id, index));
  }
  function guardStage(q, st, u) {
    const team = ensureTeam(q, u);
    if (!team) { toast(t("need_team"), "error"); return false; }
    const stages = stagesOf(q);
    if (!isUnlocked(st, stages, teamProgress(team, stages))) { toast(t("locked"), "error"); return false; }
    return true;
  }

  const forms = {
    login: function (f) {
      const name = f.username.value.trim().toLowerCase(), pass = f.password.value;
      const u = db.users.find(function (x) { return x.username === name && x.password === pass; });
      if (!u) return toast(t("login_error"), "error");
      session.userId = u.id; saveSession(); go(isTeacher(u) ? "#/teacher" : "#/student");
    },
    "join-code": function (f) {
      const u = me(); const code = f.code.value.trim().toUpperCase();
      const q = db.quests.find(function (x) { return x.access_code === code && x.status === "published"; });
      if (!q) return toast(t("code_not_found"), "error");
      if (q.participantIds.indexOf(u.id) < 0) { q.participantIds.push(u.id); save(); }
      go("#/quest/" + q.id + "/intro");
    },
    "team-join": function (f) {
      const u = me(); const q = questById(+f.dataset.quest);
      if (teamOf(q, u)) return go("#/quest/" + q.id + "/roles");
      const name = f.new_team_name.value.trim();
      let team = f.team.value ? byId(db.teams, +f.team.value) : null;
      if (!team && !name) return toast(t("team_needed"), "error");
      if (!team) {
        if (teamsOf(q).some(function (x) { return x.classId === u.classId && x.name === name; })) return toast(t("team_exists"), "error");
        team = { id: newId(), questId: q.id, classId: u.classId, name: name, members: [] };
        db.teams.push(team);
      }
      team.members.push({ userId: u.id, roleId: f.role.value ? +f.role.value : null });
      save(); toast(t("joined_team") + team.name, "success"); go("#/quest/" + q.id + "/roles");
    },
    code: function (f, submitter) {
      const u = me(); const q = questById(+f.dataset.quest); const st = byId(q.stages, +f.dataset.stage);
      if (!guardStage(q, st, u)) return;
      const code = f.code.value.slice(0, 20000);
      const tests = st.tests.map(function (x) { return { call: x.call, expected: x.expected }; });
      const out = f.querySelector(".console");
      if (submitter) { submitter.disabled = true; }
      out.hidden = false; out.textContent = worker ? t("checking") : t("loading_python");
      checkCode(code, tests).then(function (details) {
        const ok = details.results.filter(function (r) { return r.ok; }).length;
        const passed = tests.length > 0 && ok === tests.length && !details.error;
        const score = tests.length ? roundHalfUp(st.points * ok / tests.length) : 0;
        details.passed_count = ok; details.total = tests.length;
        if (!passed) toast(t("tests_passed").replace("{ok}", ok).replace("{total}", tests.length), "warning");
        recordSubmission(q, st, u, code, score, passed, details);
      }).catch(function () {
        out.textContent = t("python_unavailable");
        if (submitter) submitter.disabled = false;
      });
    },
    open: function (f) {
      const u = me(); const q = questById(+f.dataset.quest); const st = byId(q.stages, +f.dataset.stage);
      if (!guardStage(q, st, u)) return;
      const answer = f.answer.value.trim();
      if (!answer) return toast(t("answer_empty"), "warning");
      toast(t("sent_to_teacher"), "info");
      recordSubmission(q, st, u, answer, 0, true, { manual: true, graded: false });
    },
    feedback: function (f) {
      const u = me(); const q = questById(+f.dataset.quest);
      const rating = f.querySelector("input[name=rating]:checked");
      if (!rating) return toast(t("rate_stars"), "warning");
      let fb = db.feedback.find(function (x) { return x.questId === q.id && x.userId === u.id; });
      if (!fb) { fb = { questId: q.id, userId: u.id }; db.feedback.push(fb); }
      fb.rating = +rating.value; fb.text = f.text.value.trim().slice(0, 2000);
      fb.answers = reflectionList(q).map(function (_, i) { return (f["r_" + i] ? f["r_" + i].value : "").trim().slice(0, 2000); });
      fb.created = Date.now();
      save(); toast(t("feedback_sent"), "success");
      go(f.dataset.back === "results" ? "#/results/" + q.id : "#/quest/" + q.id + "/conclusion");
    },
    quest: function (f, submitter) {
      const u = me();
      const title = f.title.value.trim();
      if (!title) { toast(t("required"), "error"); f.title.focus(); return; }
      let q = f.dataset.quest ? questById(+f.dataset.quest) : null;
      if (!q) {
        q = { id: newId(), access_code: newAccessCode(), status: "draft", authorId: u.id, participantIds: [], roles: [], stages: [], resources: [], criteria: [] };
        db.quests.push(q);
      }
      q.title = title.slice(0, 200); q.topic = f.topic.value.trim(); q.grade = +f.grade.value; q.task_type = f.task_type.value;
      q.duration = Math.min(20, Math.max(1, +f.duration.value || 1)); q.work_mode = f.work_mode.value;
      q.cover = (f.querySelector("input[name=cover]:checked") || { value: "" }).value;
      q.icon = (f.querySelector("input[name=icon]:checked") || { value: "" }).value;
      q.classIds = Array.from(f.querySelectorAll("input[name=classes]:checked")).map(function (c) { return +c.value; });
      ["intro", "task", "conclusion", "reflection_questions", "teacher_page"].forEach(function (k) { q[k] = f[k].value; });
      const collect = function (kind, fields, required) {
        return Array.from(f.querySelectorAll('[data-rows="' + kind + '"] [data-row]')).map(function (row) {
          const it = {}; const idv = row.querySelector('[data-f="id"]').value;
          it.id = idv ? +idv : newId();
          fields.forEach(function (k) { it[k] = row.querySelector('[data-f="' + k + '"]').value.trim(); });
          return it;
        }).filter(function (it) { return it[required]; });
      };
      q.roles = collect("roles", ["name", "duties"], "name");
      q.resources = collect("resources", ["title", "url", "note"], "url").map(function (r) { r.title = r.title || r.url; return r; });
      q.criteria = collect("criteria", ["name", "description", "max_points"], "name").map(function (c) { c.max_points = Math.min(20, Math.max(1, +c.max_points || 3)); return c; });
      q.updated = Date.now();
      if (submitter && submitter.value === "publish") {
        const items = checklist(q);
        const missing = items.filter(function (i) { return !i[1]; }).map(function (i) { return t(i[0]); });
        if (!canPublish(items)) { save(); toast(t("publish_blocked") + " " + missing.join("; "), "error"); return go("#/teacher/quest/" + q.id); }
        q.status = "published"; save();
        if (missing.length) toast(t("published_missing") + missing.join("; "), "warning");
        return go("#/teacher/quest/" + q.id + "?published=1");
      }
      save(); toast(t("saved_ok"), "success"); go("#/teacher/quest/" + q.id);
    },
    stage: function (f) {
      const q = questById(+f.dataset.quest); const s = byId(q.stages, +f.dataset.stage);
      const errors = [];
      const kind = f.kind.value, title = f.title.value.trim();
      if (!title) errors.push(t("required"));
      const options = f.options.value.split("\n").map(function (o) { return o.trim(); }).filter(Boolean);
      const correct = parseInt(f.correct_option.value, 10);
      if (kind === "quiz") {
        if (options.length < 2) errors.push(t("options_needed"));
        if (!(correct >= 1 && correct <= Math.max(options.length, 1))) errors.push(t("correct_needed"));
      }
      const tests = [];
      f.tests_text.value.split("\n").forEach(function (line, i) {
        line = line.trim(); if (!line) return;
        const pos = line.indexOf("=>");
        const call = pos >= 0 ? line.slice(0, pos).trim() : "", exp = pos >= 0 ? line.slice(pos + 2).trim() : "";
        if (!call || !exp) { if (kind === "code") errors.push(t("tests_bad").replace("{n}", i + 1)); return; }
        tests.push({ call: call, expected: exp });
      });
      if (errors.length) { f.querySelector("[data-errors]").textContent = errors.join(" "); toast(t("form_errors"), "error"); return; }
      s.order = Math.max(1, +f.order.value || 1); s.kind = kind; s.points = Math.min(100, Math.max(1, +f.points.value || 1));
      s.title = title; s.description = f.description.value; s.hint = f.hint.value.trim();
      s.options = f.options.value; s.correct_option = isNaN(correct) ? null : correct;
      s.starter_code = f.starter_code.value; s.tests = kind === "code" ? tests : [];
      q.updated = Date.now(); save(); toast(t("saved_ok"), "success"); go("#/teacher/quest/" + q.id);
    },
    journal: function (f) {
      const q = questById(+f.dataset.quest);
      f.querySelectorAll("input[data-score]").forEach(function (inp) {
        const team = +inp.dataset.team, raw = inp.value.trim();
        if (inp.dataset.score === "s") {
          const st = byId(q.stages, +inp.dataset.stage);
          const subs = db.submissions.filter(function (s) { return s.teamId === team && s.stageId === st.id; }).sort(function (a, b) { return b.created - a.created || b.id - a.id; });
          if (subs[0] && /^\d+$/.test(raw)) { subs[0].score = Math.min(+raw, st.points); subs[0].details.graded = true; }
        } else {
          const c = byId(q.criteria, +inp.dataset.crit);
          db.rubricScores = db.rubricScores.filter(function (r) { return !(r.teamId === team && r.criterionId === c.id); });
          if (/^\d+$/.test(raw)) db.rubricScores.push({ teamId: team, criterionId: c.id, score: Math.min(+raw, c.max_points) });
        }
      });
      save(); toast(t("saved_ok"), "success"); render();
    },
  };

  const actions = {
    logout: function () { session.userId = null; saveSession(); location.hash = "#/login"; render(); },
    quiz: function (el) {
      const u = me(); const q = questById(+el.dataset.quest); const st = byId(q.stages, +el.dataset.stage);
      if (!guardStage(q, st, u)) return;
      const choice = +el.dataset.choice; const opts = optionList(st);
      const passed = choice + 1 === st.correct_option;
      if (!passed) toast(t("incorrect"), "error");
      recordSubmission(q, st, u, opts[choice], passed ? st.points : 0, passed, { choice: choice });
    },
    "try-run": function (el) {
      const f = el.closest("form"); const out = f.querySelector(".console");
      out.hidden = false; out.textContent = worker ? t("running") : t("loading_python"); el.disabled = true;
      runPython("try", f.code.value, []).then(function (r) {
        out.textContent = r && r.timeout ? t("timeout") : (r || t("no_output"));
      }).catch(function () { out.textContent = t("python_unavailable"); }).then(function () { el.disabled = false; });
    },
    "add-row": function (el) {
      const box = document.querySelector('[data-rows="' + el.dataset.kind + '"]');
      const wrap = document.createElement("div"); wrap.innerHTML = rowHtml(el.dataset.kind, null);
      box.appendChild(wrap.firstElementChild);
      if (window.lucide) window.lucide.createIcons();
      box.lastElementChild.querySelector("input:not([type=hidden])").focus();
    },
    "del-row": function (el) { el.closest("[data-row]").remove(); },
    "stage-add": function () {
      const form = document.getElementById("quest-form");
      const q = questById(+form.dataset.quest);
      const title = document.querySelector('[data-new-stage="title"]').value.trim();
      const kind = document.querySelector('[data-new-stage="kind"]').value;
      if (!title) return toast(t("stage_title_needed"), "warning");
      const defaults = { code: { points: 20, starter_code: "def solve(x):\n    return x\n" }, quiz: { points: 10 }, open: { points: 20 } }[kind];
      const st = Object.assign({ id: newId(), order: q.stages.length + 1, title: title, kind: kind, description: "", hint: "", points: 10,
        options: "", correct_option: null, starter_code: "", tests: [] }, defaults);
      q.stages.push(st); q.updated = Date.now(); save();
      go("#/teacher/quest/" + q.id + "/stage/" + st.id);
    },
    "stage-up": function (el) {
      const q = questById(+document.getElementById("quest-form").dataset.quest);
      const list = stagesOf(q); const i = list.findIndex(function (s) { return s.id === +el.dataset.stage; });
      if (i > 0) { const tmp = list[i - 1]; list[i - 1] = list[i]; list[i] = tmp; list.forEach(function (s, k) { s.order = k + 1; }); save(); render(); }
    },
    "stage-del": function (el) {
      if (!confirm(t("confirm_delete"))) return;
      const q = questById(+document.getElementById("quest-form").dataset.quest); const sid = +el.dataset.stage;
      q.stages = q.stages.filter(function (s) { return s.id !== sid; });
      stagesOf(q).forEach(function (s, k) { s.order = k + 1; });
      db.submissions = db.submissions.filter(function (s) { return s.stageId !== sid; });
      save(); toast(t("deleted_ok"), "success"); render();
    },
    "quest-del": function (el) {
      if (!confirm(t("confirm_delete"))) return;
      const id = +el.dataset.quest; const q = questById(id);
      const stageIds = q.stages.map(function (s) { return s.id; });
      const teamIds = teamsOf(q).map(function (tm) { return tm.id; });
      db.quests = db.quests.filter(function (x) { return x.id !== id; });
      db.teams = db.teams.filter(function (x) { return x.questId !== id; });
      db.submissions = db.submissions.filter(function (s) { return stageIds.indexOf(s.stageId) < 0; });
      db.rubricScores = db.rubricScores.filter(function (r) { return teamIds.indexOf(r.teamId) < 0; });
      db.feedback = db.feedback.filter(function (fb) { return fb.questId !== id; });
      save(); toast(t("deleted_ok"), "success"); go("#/teacher");
    },
    unpublish: function () {
      const q = questById(+document.getElementById("quest-form").dataset.quest);
      q.status = "draft"; save(); toast(t("unpublished_ok"), "info"); render();
    },
    "close-modal": function () { document.getElementById("modal").innerHTML = ""; },
    "copy-code": function () {
      const text = document.getElementById("access-code").textContent.trim();
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast(t("copied"), "success"); });
    },
    csv: function (el) { journalCsv(questById(+el.dataset.quest), el.dataset.class); },
    "export-data": function () { download("infoquest-data.json", JSON.stringify(db, null, 1), "application/json"); },
    "reset-data": function () {
      if (!confirm(t("reset_confirm"))) return;
      db = clone(window.IQ_SEED); save(); toast(t("reset_ok"), "success"); render();
    },
  };

  // ------------------------------------------------------------------ обробники подій
  document.addEventListener("submit", function (e) {
    const f = e.target.closest("form[data-form]");
    if (!f || !forms[f.dataset.form]) return;
    e.preventDefault();
    forms[f.dataset.form](f, e.submitter);
  });
  document.addEventListener("click", function (e) {
    const lang = e.target.closest("[data-lang]");
    if (lang) {
      e.preventDefault(); session.lang = lang.dataset.lang; saveSession(); render(); return;
    }
    const el = e.target.closest("[data-action]");
    if (el && el.tagName !== "SELECT" && el.tagName !== "INPUT" && actions[el.dataset.action]) {
      e.preventDefault(); actions[el.dataset.action](el);
    }
  });
  document.addEventListener("change", function (e) {
    const el = e.target;
    if (el.matches("[data-action=journal-quest]")) go("#/teacher/journal/" + el.value);
    else if (el.matches("[data-action=journal-class]")) go("#/teacher/journal/" + el.dataset.quest + "?class=" + el.value);
    else if (el.matches("[data-action=import-data]") && el.files[0]) {
      el.files[0].text().then(function (text) {
        const data = JSON.parse(text);
        if (!data || data.version !== 1 || !Array.isArray(data.quests) || !Array.isArray(data.users)) throw new Error("bad");
        db = data; save(); toast(t("import_ok"), "success"); render();
      }).catch(function () { toast(t("import_bad"), "error"); });
    } else if (el.matches("form[data-form=stage] select[name=kind]")) syncKind();
    else if (el.closest("[data-stars]")) paintStars();
  });
  document.addEventListener("keydown", function (e) {
    const ta = e.target;
    if (e.key !== "Tab" || !ta.matches || !ta.matches("textarea.code-editor, textarea.code")) return;
    e.preventDefault();
    const s = ta.selectionStart, en = ta.selectionEnd;
    ta.value = ta.value.slice(0, s) + "    " + ta.value.slice(en);
    ta.selectionStart = ta.selectionEnd = s + 4;
  });
  function paintStars() {
    document.querySelectorAll("[data-stars]").forEach(function (box) {
      const labels = Array.from(box.querySelectorAll("label"));
      const checked = labels.findIndex(function (l) { return l.querySelector("input").checked; });
      labels.forEach(function (l, i) { l.classList.toggle("lit", i <= checked); });
    });
  }
  window.addEventListener("hashchange", render);
  window.addEventListener("storage", function (e) { if (e.key === STORE_KEY) { db = load(); render(); } });

  // Для автоматичних перевірок у браузері (tools/check_static.py)
  window.IQ_TEST = { grading: { toTwelve: toTwelve, checklist: checklist, canPublish: canPublish, questMetrics: questMetrics }, db: function () { return db; } };
  render();
})();
