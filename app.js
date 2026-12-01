// ІнфоКвест — покращення інтерфейсу. Основні сценарії працюють і без JavaScript.
(function () {
  const script = document.currentScript;
  const TXT = {
    running: script.dataset.running || "…",
    noOutput: script.dataset.noOutput || "(no output)",
    confirm: script.dataset.confirmText || "Delete?",
    copied: script.dataset.copied || "Copied",
  };

  // Піктограми Lucide (якщо бібліотека завантажилася)
  function icons() { if (window.lucide) window.lucide.createIcons(); }
  icons();

  // Сповіщення: зникають через 4 секунди
  function hideToast(el) { el.classList.add("hide"); setTimeout(function () { el.remove(); }, 300); }
  document.querySelectorAll(".toast").forEach(function (el, i) {
    setTimeout(function () { hideToast(el); }, 4000 + i * 400);
    el.addEventListener("click", function () { hideToast(el); });
  });
  function toast(text, kind) {
    const box = document.getElementById("toasts");
    const el = document.createElement("div");
    el.className = "toast " + (kind || "");
    el.textContent = text;
    box.appendChild(el);
    setTimeout(function () { hideToast(el); }, 3000);
  }

  // Tab у редакторі коду вставляє 4 пробіли
  document.querySelectorAll("textarea.code-editor, textarea.code").forEach(function (ta) {
    ta.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      e.preventDefault();
      const s = ta.selectionStart, en = ta.selectionEnd;
      ta.value = ta.value.slice(0, s) + "    " + ta.value.slice(en);
      ta.selectionStart = ta.selectionEnd = s + 4;
    });
  });

  // Підтвердження видалення
  document.querySelectorAll("[data-confirm]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      if (!window.confirm(TXT.confirm)) e.preventDefault();
    });
  });

  // Пробний запуск коду в браузері через Pyodide (бали — лише після перевірки на сервері)
  let pyodidePromise = null;
  function loadPython() {
    if (!pyodidePromise) {
      pyodidePromise = new Promise(function (resolve, reject) {
        const s = document.createElement("script");
        s.src = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
        s.onload = function () { window.loadPyodide().then(resolve, reject); };
        s.onerror = function () { pyodidePromise = null; reject(new Error("Pyodide недоступний (немає інтернету?)")); };
        document.head.appendChild(s);
      });
    }
    return pyodidePromise;
  }
  document.querySelectorAll("[data-run]").forEach(function (btn) {
    btn.addEventListener("click", async function () {
      const form = btn.closest("form");
      const out = form.querySelector(".console");
      const code = form.querySelector("textarea").value;
      out.hidden = false;
      out.textContent = TXT.running;
      btn.disabled = true;
      try {
        const py = await loadPython();
        let buf = "";
        py.setStdout({ batched: function (s) { buf += s + "\n"; } });
        py.setStderr({ batched: function (s) { buf += s + "\n"; } });
        await py.runPythonAsync(code);
        out.textContent = buf || TXT.noOutput;
      } catch (err) {
        out.textContent = String((err && err.message) || err);
      } finally {
        btn.disabled = false;
      }
    });
  });

  // Оцінка зірками
  document.querySelectorAll("[data-stars]").forEach(function (box) {
    const labels = Array.from(box.querySelectorAll("label"));
    function paint() {
      const checked = labels.findIndex(function (l) { return l.querySelector("input").checked; });
      labels.forEach(function (l, i) { l.classList.toggle("lit", i <= checked); });
    }
    labels.forEach(function (l) { l.querySelector("input").addEventListener("change", paint); });
    paint();
  });

  // Додавання рядків у набори форм (ролі, ресурси, критерії)
  document.querySelectorAll("[data-add-form]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const prefix = btn.dataset.addForm;
      const total = document.getElementById("id_" + prefix + "-TOTAL_FORMS");
      const tpl = document.getElementById(prefix + "-empty");
      const rows = document.getElementById(prefix + "-rows");
      const n = parseInt(total.value, 10);
      const wrap = document.createElement("div");
      wrap.innerHTML = tpl.innerHTML.replace(/__prefix__/g, n).trim();
      const row = wrap.firstElementChild;
      rows.appendChild(row);
      total.value = n + 1;
      icons();
      const first = row.querySelector("input[type=text], input[type=url]");
      if (first) first.focus();
    });
  });

  // Модальне вікно з кодом доступу
  document.querySelectorAll("[data-close-modal]").forEach(function (b) {
    b.addEventListener("click", function () { b.closest("[data-modal]").remove(); });
  });
  document.querySelectorAll("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      const text = document.querySelector(b.dataset.copy).textContent.trim();
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast(TXT.copied, "success"); });
    });
  });

  // Перемикач вебквесту в журналі
  document.querySelectorAll("[data-nav-select]").forEach(function (sel) {
    sel.addEventListener("change", function () { window.location = sel.value; });
  });

  // Редактор етапу: показуємо лише поля, потрібні для обраного типу
  const kind = document.querySelector("select[name=kind]:not([form])");
  if (kind && document.querySelector(".kind-block")) {
    const blocks = document.querySelectorAll(".kind-block");
    const sync = function () {
      blocks.forEach(function (b) { b.hidden = b.dataset.kind !== kind.value; });
    };
    kind.addEventListener("change", sync);
    sync();
  }
})();
