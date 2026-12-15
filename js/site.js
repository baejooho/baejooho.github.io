/* 홈 타이핑: 문구를 자모 단위로 치고, 지우고, 다음 문구로 넘어가기를 반복 */
(function () {
  var el = document.querySelector(".typed");
  if (!el) return;
  var phrases = (el.getAttribute("data-phrases") || "").split("|").filter(Boolean);
  if (!phrases.length) return;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.textContent = phrases[0];
    var still = document.querySelector(".caret");
    if (still) still.style.animation = "none";
    return;
  }

  var CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
  // 겹모음, 겹받침은 앞 글자만 먼저 친 상태를 거친다
  var JUNG_FIRST = { 9: 8, 10: 8, 11: 8, 14: 13, 15: 13, 16: 13, 19: 18 };
  var JONG_FIRST = { 3: 1, 5: 4, 6: 4, 9: 8, 10: 8, 11: 8, 12: 8, 13: 8, 14: 8, 15: 8, 18: 17 };

  function compose(cho, jung, jong) {
    return String.fromCharCode(0xAC00 + (cho * 21 + jung) * 28 + jong);
  }

  function buildStates(text) {
    var states = [""];
    for (var i = 0; i < text.length; i++) {
      var base = text.slice(0, i);
      var c = text.charAt(i);
      var code = c.charCodeAt(0) - 0xAC00;
      if (code < 0 || code > 11171) {
        states.push(base + c);
        continue;
      }
      var cho = Math.floor(code / 588);
      var jung = Math.floor((code % 588) / 28);
      var jong = code % 28;
      states.push(base + CHO[cho]);
      if (JUNG_FIRST[jung] !== undefined) states.push(base + compose(cho, JUNG_FIRST[jung], 0));
      states.push(base + compose(cho, jung, 0));
      if (jong) {
        if (JONG_FIRST[jong] !== undefined) states.push(base + compose(cho, jung, JONG_FIRST[jong]));
        states.push(base + c);
      }
    }
    return states;
  }

  var heading = el.closest("h1");
  function measure() {
    if (!heading) return;
    var keep = el.textContent;
    var longest = phrases.reduce(function (a, b) { return b.length > a.length ? b : a; }, "");
    heading.style.minHeight = "";
    el.textContent = longest;
    heading.style.minHeight = heading.offsetHeight + "px";
    el.textContent = keep;
  }

  var idx = 0, states = [], pos = 0;
  var timerId = 0;
  var printing = false;
  var caret = document.querySelector(".caret");

  function later(fn, ms) {
    clearTimeout(timerId);
    if (printing) return;
    timerId = setTimeout(fn, ms);
  }

  function typeStep() {
    if (printing) return;
    el.textContent = states[pos];
    if (pos < states.length - 1) {
      pos++;
      later(typeStep, 120);
    } else {
      later(deleteStep, 1700);
    }
  }

  function deleteStep() {
    if (printing) return;
    if (pos > 0) {
      pos--;
      el.textContent = states[pos];
      later(deleteStep, 60);
    } else {
      idx = (idx + 1) % phrases.length;
      later(run, 380);
    }
  }

  function run() {
    if (printing) return;
    states = buildStates(phrases[idx]);
    pos = 0;
    typeStep();
  }

  function freezeForPrint() {
    printing = true;
    clearTimeout(timerId);
    el.textContent = phrases[0];
    if (caret) caret.style.visibility = "hidden";
    if (heading) heading.style.minHeight = "";
  }

  function resumeAfterPrint() {
    if (!printing) return;
    printing = false;
    if (caret) caret.style.visibility = "";
    measure();
    run();
  }

  window.addEventListener("beforeprint", freezeForPrint);
  window.addEventListener("afterprint", resumeAfterPrint);

  function start() {
    measure();
    el.textContent = "";
    var timer = 0;
    window.addEventListener("resize", function () {
      clearTimeout(timer);
      timer = setTimeout(measure, 150);
    });
    setTimeout(run, 500);
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(start);
  } else {
    start();
  }
})();

/* 프로젝트 카드 모달, PDF 저장 */
(function () {
  var modal = document.querySelector("#project-modal");
  var printBtn = document.querySelector("#save-pdf");
  if (printBtn) {
    printBtn.addEventListener("click", function () {
      if (typeof html2pdf === "undefined") {
        window.print();
        return;
      }
      var target = document.querySelector("main");
      if (!target) return;

      window.dispatchEvent(new Event("beforeprint"));
      document.body.classList.add("is-pdf");
      printBtn.disabled = true;

      var opt = {
        margin: [12, 12, 16, 12],
        filename: "배주호_기술영업_포트폴리오.pdf",
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"], avoid: [".project", "#about", "#skills"] }
      };

      function footerImage() {
        var canvas = document.createElement("canvas");
        canvas.width = 1200;
        canvas.height = 48;
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#64748b";
        ctx.font = "22px Pretendard, Malgun Gothic, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("배주호 기술영업 포토폴리오", canvas.width / 2, canvas.height / 2);
        return canvas.toDataURL("image/png");
      }

      html2pdf()
        .set(opt)
        .from(target)
        .toPdf()
        .get("pdf")
        .then(function (pdf) {
          var img = footerImage();
          var total = pdf.internal.getNumberOfPages();
          var pageW = pdf.internal.pageSize.getWidth();
          var pageH = pdf.internal.pageSize.getHeight();
          for (var i = 1; i <= total; i++) {
            pdf.setPage(i);
            pdf.addImage(img, "PNG", 0, pageH - 10, pageW, 6);
          }
        })
        .save()
        .then(function () {
          document.body.classList.remove("is-pdf");
          printBtn.disabled = false;
          window.dispatchEvent(new Event("afterprint"));
        })
        .catch(function () {
          document.body.classList.remove("is-pdf");
          printBtn.disabled = false;
          window.dispatchEvent(new Event("afterprint"));
          window.print();
        });
    });
  }
  if (!modal) return;

  var title = document.querySelector("#modal-title");
  var body = modal.querySelector(".modal-body");
  var panel = modal.querySelector(".modal-panel");
  var lastFocus = null;

  function openModal(card) {
    var detail = card.parentElement && card.parentElement.querySelector(".card-detail");
    if (!detail) return;
    lastFocus = document.activeElement;
    title.textContent = card.getAttribute("data-title") || "";
    body.replaceChildren(detail.cloneNode(true));
    modal.hidden = false;
    document.body.classList.add("modal-open");
    panel.focus();
  }

  function closeModal() {
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.querySelectorAll("[data-modal]").forEach(function (card) {
    card.addEventListener("click", function () { openModal(card); });
  });

  modal.addEventListener("click", function (event) {
    if (event.target.closest("[data-close]")) closeModal();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeModal();
  });
})();

/* 탭 (data-tabs 안에서 role=tab, data-state, data-panel로 연결) */
(function () {
  document.querySelectorAll("[data-tabs]").forEach(function (box) {
    var tabs = box.querySelectorAll("[role='tab']");
    var panels = box.querySelectorAll("[data-panel]");

    function select(id) {
      tabs.forEach(function (tab) {
        var on = tab.getAttribute("data-state") === id;
        tab.setAttribute("aria-selected", String(on));
        tab.tabIndex = on ? 0 : -1;
      });
      panels.forEach(function (panel) {
        panel.hidden = panel.getAttribute("data-panel") !== id;
      });
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        select(tab.getAttribute("data-state"));
      });

      tab.addEventListener("keydown", function (event) {
        var next = index;
        if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
        if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
        if (next === index) return;
        event.preventDefault();
        tabs[next].focus();
        select(tabs[next].getAttribute("data-state"));
      });
    });
  });
})();
