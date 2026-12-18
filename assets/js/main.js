/* ==========================================================================
   Xinyi Li - personal academic site
   One shared script for all pages. Each feature checks that its markup
   exists before doing anything, so the same file runs everywhere.
   ========================================================================== */

(function () {
  "use strict";

  var reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  function reduceMotion() { return reduceMotionQuery.matches; }
  function scrollBehavior() { return reduceMotion() ? "auto" : "smooth"; }

  document.documentElement.classList.remove("no-js");
  document.documentElement.classList.add("js");

  /* ------------------------------------------------------------------------
     Bottom pill navigation
     - Section mode: one button per section[data-pill], click scrolls there,
       IntersectionObserver highlights the section in view.
     - Filter mode (Publications): buttons are authored in HTML with
       data-filter and are handled by the filter code below.
     ------------------------------------------------------------------------ */
  function initPillNav() {
    var nav = document.querySelector(".pillnav");
    if (!nav || nav.dataset.mode === "filter") return;

    var sections = Array.prototype.slice.call(document.querySelectorAll("section[data-pill]"));
    if (!sections.length) { nav.remove(); return; }

    var track = nav.querySelector(".pillnav__track");
    var buttons = {};

    sections.forEach(function (section) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pill__btn";
      btn.textContent = section.dataset.pill;
      btn.setAttribute("aria-controls", section.id);
      btn.addEventListener("click", function () {
        section.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
        setActive(section.id);
      });
      track.appendChild(btn);
      buttons[section.id] = btn;
    });

    function setActive(id) {
      Object.keys(buttons).forEach(function (key) {
        var on = key === id;
        buttons[key].classList.toggle("is-active", on);
        if (on) {
          buttons[key].setAttribute("aria-current", "true");
          var b = buttons[key];
          var t = track;
          var left = b.offsetLeft - (t.clientWidth - b.offsetWidth) / 2;
          t.scrollTo({ left: left, behavior: scrollBehavior() });
        } else {
          buttons[key].removeAttribute("aria-current");
        }
      });
    }

    // A thin band across the middle of the viewport decides the active section.
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setActive(entry.target.id);
      });
    }, { rootMargin: "-45% 0px -54% 0px", threshold: 0 });

    sections.forEach(function (s) { observer.observe(s); });
    setActive(sections[0].id);
  }

  /* ------------------------------------------------------------------------
     Home: scroll relay animation (GSAP 3 + ScrollTrigger)
     One timeline, one scrubbed ScrollTrigger. Desktop + motion allowed only.
     ------------------------------------------------------------------------ */
  function initRelay() {
    var relay = document.querySelector(".relay");
    var chip = document.querySelector(".relay__chip");
    if (!relay || !chip) return;
    if (!window.gsap || !window.ScrollTrigger) return; // CDN failed: chip stays static

    var gsap = window.gsap;
    gsap.registerPlugin(window.ScrollTrigger);

    var slot2 = document.querySelector('[data-relay-slot="2"]');
    var slot3 = document.querySelector('[data-relay-slot="3"]');
    var anchor = document.querySelector(".relay__anchor");

    function centerX(el) {
      var r = el.getBoundingClientRect();
      return r.left + r.width / 2;
    }
    // Offsets are measured from the untransformed anchor, so they stay
    // correct after resizes (invalidateOnRefresh re-runs these functions).
    function dx(slot) { return function () { return slot ? centerX(slot) - centerX(anchor) : 0; }; }

    var mm = gsap.matchMedia();
    mm.add("(min-width: 861px) and (prefers-reduced-motion: no-preference)", function () {
      document.documentElement.classList.add("relay-active");

      // Timeline time is measured in pixels of scroll, so each move lines up
      // with the real section boundaries: the chip reaches the left as
      // Research Interests arrives and returns right as At a Glance arrives.
      var vh = window.innerHeight;
      var s2 = slot2 ? slot2.closest("section").offsetTop - relay.offsetTop : vh;
      var s3 = slot3 ? slot3.closest("section").offsetTop - relay.offsetTop : 2 * vh;
      var total = Math.max(relay.offsetHeight - vh, s3 + 1);
      var move1 = Math.max(1, s2 * 0.8);
      var start2 = Math.max(move1, s3 - vh * 0.5);
      var move2 = Math.max(1, Math.min(total, s3 + vh * 0.05) - start2);

      var tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: relay,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
          invalidateOnRefresh: true
        }
      });

      // Screen 1 (hero): right, full size  ->  Screen 2: left, scale 0.6
      tl.to(chip, { x: dx(slot2), scale: 0.6, rotation: 0, duration: move1 }, 0)
        // Screen 2 -> Screen 3: back to the right, rotated 15deg
        .to(chip, { x: dx(slot3), scale: 1, rotation: 15, duration: move2 }, start2)
        // Hold until the relay ends so progress maps 1:1 to scroll.
        .to({}, { duration: Math.max(0.001, total - start2 - move2) });

      window.ScrollTrigger.refresh();

      return function () {
        document.documentElement.classList.remove("relay-active");
        gsap.set(chip, { clearProps: "transform" });
      };
    });
  }

  /* ------------------------------------------------------------------------
     Publications: filter (header buttons and pill nav stay in sync)
     ------------------------------------------------------------------------ */
  function initPublications() {
    var groups = Array.prototype.slice.call(document.querySelectorAll(".pub-group"));
    if (!groups.length) return;

    var filterButtons = Array.prototype.slice.call(document.querySelectorAll("[data-filter]"));

    // Counts come from the list itself, so they never drift from the content.
    var counts = { all: 0 };
    groups.forEach(function (g) {
      var n = g.querySelectorAll(".pub").length;
      counts[g.dataset.type] = n;
      counts.all += n;
    });
    document.querySelectorAll("[data-count-for]").forEach(function (el) {
      var key = el.dataset.countFor;
      var n = counts[key] || 0;
      el.textContent = el.classList.contains("pill__count") ? String(n) : n + (n === 1 ? " paper" : " papers");
    });

    var status = document.getElementById("filter-status");

    function setFilter(type) {
      groups.forEach(function (g) {
        g.hidden = !(type === "all" || g.dataset.type === type);
      });
      filterButtons.forEach(function (b) {
        b.setAttribute("aria-pressed", b.dataset.filter === type ? "true" : "false");
      });
      if (status) {
        var label = type === "all" ? "all categories" : type;
        status.textContent = "Showing " + counts[type] + " of " + counts.all + " (" + label + ").";
      }
    }

    filterButtons.forEach(function (b) {
      b.addEventListener("click", function () {
        setFilter(b.dataset.filter);
        // The pill bar also brings the list into view.
        if (b.classList.contains("pill__btn")) {
          var first = groups.filter(function (g) { return !g.hidden; })[0];
          if (first) first.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
        }
      });
    });

    setFilter("all");
  }

  /* ------------------------------------------------------------------------
     Publications: title assembled from coloured pixels
     The real heading is always in the DOM (selectable, readable). A canvas
     samples it into small pixels that fly in from the left while the text
     is revealed behind them, line by line. When done, the canvas is removed
     and nothing keeps drawing.
     ------------------------------------------------------------------------ */
  function initPixelTitle() {
    var hero = document.querySelector(".pixelhero");
    if (!hero) return;
    var canvas = hero.querySelector(".pixelhero__canvas");
    var lines = Array.prototype.slice.call(hero.querySelectorAll(".pixelhero__line"));
    if (!canvas || !lines.length || reduceMotion()) { if (canvas) canvas.remove(); return; }

    var ctx = canvas.getContext("2d");
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var colors = ["#f2c3cc", "#b3283a", "#d8b257", "#b7c995", "#7f9cbf", "#fbf3e6"];
    var SWEEP = 1200;   // ms for the formation front to cross a line
    var FLY = 650;      // ms each pixel takes to land
    var LINE_GAP = 500; // the second line starts a little later

    function run() {
      var box = hero.getBoundingClientRect();
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var particles = [];
      var lineInfo = [];
      var off = document.createElement("canvas");
      var octx = off.getContext("2d", { willReadFrequently: true });

      lines.forEach(function (line, li) {
        var r = line.getBoundingClientRect();
        var range = document.createRange();
        range.selectNodeContents(line);
        var tr = range.getBoundingClientRect();
        var cs = getComputedStyle(line);
        var fontSize = parseFloat(cs.fontSize);
        var x0 = tr.left - box.left, y0 = r.top - box.top;
        var w = Math.ceil(tr.width) + 6, h = Math.ceil(r.height) + 4;
        off.width = w; off.height = h;
        octx.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
        octx.textBaseline = "alphabetic";
        octx.fillStyle = "#fff";
        var m = octx.measureText(line.textContent);
        var ascent = m.fontBoundingBoxAscent || fontSize * 0.89;
        var descent = m.fontBoundingBoxDescent || fontSize * 0.22;
        var base = (r.height - (ascent + descent)) / 2 + ascent;
        octx.fillText(line.textContent, 0, base);
        var data = octx.getImageData(0, 0, w, h).data;
        var step = Math.max(3, Math.round(fontSize / 18));
        var start = li * (SWEEP * 0.35 + LINE_GAP);
        lineInfo.push({ el: line, start: start });
        for (var y = 0; y < h; y += step) {
          for (var x = 0; x < w; x += step) {
            if (data[(y * w + x) * 4 + 3] > 140) {
              var tx = x0 + x, ty = y0 + y;
              particles.push({
                tx: tx, ty: ty,
                sx: tx - 120 - Math.random() * 260,
                sy: ty + (Math.random() - 0.5) * 140,
                delay: start + (x / w) * SWEEP + Math.random() * 120,
                size: step - 0.6,
                color: colors[(Math.random() * colors.length) | 0]
              });
            }
          }
        }
      });

      var t0 = performance.now();
      var end = 0;
      particles.forEach(function (p) { if (p.delay > end) end = p.delay; });
      end += FLY;

      function frame(now) {
        var t = now - t0;
        ctx.clearRect(0, 0, box.width, box.height);
        // Clear text trails the front: everything left of it is finished.
        lineInfo.forEach(function (L) {
          var k = Math.max(0, Math.min(1, (t - L.start - FLY * 0.8) / SWEEP));
          L.el.style.setProperty("--reveal", (k * 100).toFixed(1) + "%");
        });
        for (var i = 0; i < particles.length; i++) {
          var p = particles[i];
          var u = (t - p.delay) / FLY;
          if (u <= 0 || u >= 1) continue; // not formed yet, or the text has taken over
          var e = 1 - Math.pow(1 - u, 3);
          ctx.globalAlpha = Math.min(1, u * 3);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.sx + (p.tx - p.sx) * e, p.sy + (p.ty - p.sy) * e, p.size, p.size);
        }
        ctx.globalAlpha = 1;
        if (t < end + 60) { requestAnimationFrame(frame); return; }
        // Hand over to the real, selectable text and stop drawing.
        hero.classList.remove("is-assembling");
        lines.forEach(function (l) { l.style.removeProperty("--reveal"); });
        canvas.remove();
      }
      requestAnimationFrame(frame);
    }

    hero.classList.add("is-assembling");
    // Safety net: if frames never run (e.g. a background tab), show the text anyway.
    window.setTimeout(function () {
      if (!hero.classList.contains("is-assembling")) return;
      hero.classList.remove("is-assembling");
      lines.forEach(function (l) { l.style.removeProperty("--reveal"); });
      if (canvas.parentNode) canvas.remove();
    }, 6000);
    // Wait for fonts so the pixels match the real glyphs.
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(function () { requestAnimationFrame(run); });
  }

  /* ------------------------------------------------------------------------
     Life: scroll-snap carousel
     ------------------------------------------------------------------------ */
  function initCarousel() {
    var root = document.querySelector(".carousel");
    if (!root) return;
    var track = root.querySelector(".carousel__track");
    var slides = Array.prototype.slice.call(root.querySelectorAll(".carousel__slide"));
    var prev = root.querySelector(".carousel__arrow--prev");
    var next = root.querySelector(".carousel__arrow--next");
    var count = root.querySelector(".carousel__count");
    var index = 0;

    function update(i) {
      index = i;
      if (count) count.textContent = (i + 1) + " / " + slides.length;
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === slides.length - 1;
      slides.forEach(function (s, k) {
        s.setAttribute("aria-hidden", k === i ? "false" : "true");
        s.querySelectorAll("a, button").forEach(function (el) {
          if (k === i) el.removeAttribute("tabindex"); else el.setAttribute("tabindex", "-1");
        });
      });
    }

    function go(i) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      var left = slides[i].offsetLeft - (track.clientWidth - slides[i].offsetWidth) / 2;
      track.scrollTo({ left: left, behavior: scrollBehavior() });
    }

    // The slide closest to the centre becomes current (works for swipes too).
    // Measured from layout, not from intersection, because slides are tilted in 3D.
    var pending = 0;
    function nearest() {
      pending = 0;
      var tc = track.scrollLeft + track.clientWidth / 2, best = 0, bestD = Infinity;
      slides.forEach(function (s, k) {
        var d = Math.abs(s.offsetLeft + s.offsetWidth / 2 - tc);
        if (d < bestD) { bestD = d; best = k; }
      });
      if (best !== index) update(best);
    }
    track.addEventListener("scroll", function () { if (!pending) pending = requestAnimationFrame(nearest); }, { passive: true });

    if (prev) prev.addEventListener("click", function () { go(index - 1); });
    if (next) next.addEventListener("click", function () { go(index + 1); });

    root.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
    });

    index = -1;
    update(0);
    curveCarousel(track, slides);
  }

  /* ------------------------------------------------------------------------
     Life: draggable stickers on the studio hero
     - only a sticker starts a drag, so the page still scrolls normally
     - the sticker keeps the exact point you grabbed
     - it lifts above the others while dragged and settles when dropped
     - it moves out of the way of the main buttons
     - at least a corner always stays inside the frame
     ------------------------------------------------------------------------ */
  function initStickers() {
    var stage = document.querySelector(".studio");
    if (!stage) return;
    var stickers = Array.prototype.slice.call(stage.querySelectorAll(".sticker"));
    var actions = stage.querySelector(".studio__actions");
    var KEEP = 48; // px of a sticker that must stay visible
    var top = 10;

    function stageRect() { return stage.getBoundingClientRect(); }

    function place(el, left, topPx) {
      var s = stageRect();
      var w = el.offsetWidth, h = el.offsetHeight;
      left = Math.max(KEEP - w, Math.min(s.width - KEEP, left));
      topPx = Math.max(KEEP - h, Math.min(s.height - KEEP, topPx));
      el.style.left = left + "px";
      el.style.top = topPx + "px";
    }

    // Push the sticker off the main buttons along the shortest way out.
    function avoidButtons(el) {
      if (!actions) return;
      var s = stageRect();
      var a = actions.getBoundingClientRect();
      var pad = 14;
      var ax1 = a.left - s.left - pad, ay1 = a.top - s.top - pad, ax2 = a.right - s.left + pad, ay2 = a.bottom - s.top + pad;
      var x = el.offsetLeft, y = el.offsetTop, w = el.offsetWidth, h = el.offsetHeight;
      if (x + w <= ax1 || x >= ax2 || y + h <= ay1 || y >= ay2) return;
      var moves = [
        { dx: ax1 - (x + w), dy: 0 }, { dx: ax2 - x, dy: 0 },
        { dx: 0, dy: ay1 - (y + h) }, { dx: 0, dy: ay2 - y }
      ].sort(function (m1, m2) { return Math.abs(m1.dx + m1.dy) - Math.abs(m2.dx + m2.dy); });
      el.classList.add("is-settling");
      place(el, x + moves[0].dx, y + moves[0].dy);
      window.setTimeout(function () { el.classList.remove("is-settling"); }, 300);
    }

    stickers.forEach(function (el) {
      var dragging = false, gx = 0, gy = 0;

      el.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        dragging = true;
        var r = el.getBoundingClientRect();
        // Grab offset measured against the untransformed box.
        gx = e.clientX - (r.left + r.width / 2) + el.offsetWidth / 2;
        gy = e.clientY - (r.top + r.height / 2) + el.offsetHeight / 2;
        el.style.zIndex = String(++top);
        el.classList.add("is-lifted");
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        e.preventDefault();
      });
      el.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        var s = stageRect();
        place(el, e.clientX - s.left - gx, e.clientY - s.top - gy);
      });
      function drop(e) {
        if (!dragging) return;
        dragging = false;
        el.classList.remove("is-lifted");
        try { el.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        avoidButtons(el);
      }
      el.addEventListener("pointerup", drop);
      el.addEventListener("pointercancel", drop);

      el.addEventListener("keydown", function (e) {
        var step = e.shiftKey ? 40 : 12;
        var d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
        if (!d) return;
        e.preventDefault();
        el.style.zIndex = String(++top);
        place(el, el.offsetLeft + d[0], el.offsetTop + d[1]);
        avoidButtons(el);
      });
    });

    // Keep stickers inside the frame when the window changes size.
    window.addEventListener("resize", function () {
      stickers.forEach(function (el) { if (el.style.left) place(el, el.offsetLeft, el.offsetTop); });
    });
  }

  /* ------------------------------------------------------------------------
     Life: vortex gallery
     Cards sit on a spiral tunnel; scrolling pulls them toward the viewer one
     by one. Desktop with motion only; otherwise the plain grid is used.
     ------------------------------------------------------------------------ */
  function initVortex() {
    var wrap = document.querySelector(".vortex");
    if (!wrap) return;
    var stage = wrap.querySelector(".vortex__stage");
    var cards = Array.prototype.slice.call(wrap.querySelectorAll(".work"));
    var n = cards.length;
    if (!n) return;
    var mq = window.matchMedia("(min-width: 861px) and (prefers-reduced-motion: no-preference)");
    var on = false, ticking = false;
    var DEPTH = 560;

    function progress() {
      var r = wrap.getBoundingClientRect();
      var stickTop = parseFloat(getComputedStyle(stage).top) || 0;
      var range = wrap.offsetHeight - stage.offsetHeight;
      return Math.max(0, Math.min(1, (stickTop - r.top) / Math.max(1, range)));
    }

    function render() {
      ticking = false;
      if (!on) return;
      var p = progress() * (n - 1);
      var R = Math.min(stage.clientWidth, stage.clientHeight) * 0.42;
      cards.forEach(function (card, i) {
        var d = p - i; // 0 = front and centre, negative = deeper in the tunnel
        var a = i * 2.2 + d * 1.15;
        var r = R * Math.min(2.6, Math.abs(d) * 1.35);
        var x = Math.cos(a) * r;
        var y = Math.sin(a) * r * 0.75;
        var z = d * DEPTH;
        var rot = d * 18;
        var o = d > 0 ? Math.max(0, 1 - d * 1.6) : Math.max(0, 1 + (d + 3) * 0.5);
        card.style.setProperty("--t", "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px," + z.toFixed(1) + "px) rotateZ(" + rot.toFixed(2) + "deg)");
        card.style.setProperty("--o", Math.min(1, o).toFixed(3));
        card.style.zIndex = String(1000 + Math.round(d * 100));
        card.classList.toggle("is-far", o < 0.35 || Math.abs(d) > 0.6);
      });
    }

    function onScroll() {
      if (!ticking) { ticking = true; requestAnimationFrame(render); }
    }

    function enable() {
      on = true;
      document.documentElement.classList.add("vortex-on");
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      render();
    }
    function disable() {
      on = false;
      document.documentElement.classList.remove("vortex-on");
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cards.forEach(function (c) { c.style.removeProperty("--t"); c.style.removeProperty("--o"); c.style.zIndex = ""; c.classList.remove("is-far"); });
    }
    function apply() { if (mq.matches) enable(); else disable(); }
    apply();
    if (mq.addEventListener) mq.addEventListener("change", apply);

    // Links to a work (carousel, gift card) scroll the vortex to that card.
    document.addEventListener("click", function (e) {
      if (!on) return;
      var a = e.target.closest && e.target.closest('a[href^="#work-"]');
      if (!a) return;
      var card = document.getElementById(a.getAttribute("href").slice(1));
      var i = cards.indexOf(card);
      if (i < 0) return;
      e.preventDefault();
      var stickTop = parseFloat(getComputedStyle(stage).top) || 0;
      var range = wrap.offsetHeight - stage.offsetHeight;
      var y = window.scrollY + wrap.getBoundingClientRect().top - stickTop + (i / Math.max(1, n - 1)) * range;
      window.scrollTo({ top: y, behavior: scrollBehavior() });
      history.replaceState(null, "", "#" + card.id);
    });
  }

  /* Curved carousel: slides bend and shrink away from the centre */
  function curveCarousel(track, slides) {
    var lastX = track.scrollLeft, skew = 0, raf = 0;
    function frame() {
      raf = 0;
      var tc = track.scrollLeft + track.clientWidth / 2;
      var v = track.scrollLeft - lastX;
      lastX = track.scrollLeft;
      skew = Math.max(-6, Math.min(6, skew * 0.8 + v * 0.06));
      slides.forEach(function (s) {
        var c = s.offsetLeft + s.offsetWidth / 2;
        var d = Math.max(-1.6, Math.min(1.6, (c - tc) / s.offsetWidth));
        var ad = Math.min(1, Math.abs(d));
        s.style.setProperty("--ry", (-d * 26).toFixed(2) + "deg");
        s.style.setProperty("--s", (1 - ad * 0.16).toFixed(3));
        s.style.setProperty("--sat", (1 - ad * 0.6).toFixed(3));
        s.style.setProperty("--br", (1 - ad * 0.35).toFixed(3));
        s.style.setProperty("--skew", (-skew).toFixed(2) + "deg");
      });
      if (Math.abs(skew) > 0.05) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    if (reduceMotion()) { frame(); return; }
    track.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    frame();
  }

  /* ------------------------------------------------------------------------
     Life: 3D gift box with a draggable lid and a damped spring
     ------------------------------------------------------------------------ */
  function initGift() {
    var gift = document.querySelector(".gift");
    if (!gift) return;

    var lid = gift.querySelector(".gift__lid");
    var handle = gift.querySelector(".gift__scene"); // lid and body both grab
    var card = gift.querySelector(".gift__card");
    var closeBtn = gift.querySelector(".gift__close");
    var cardImg = card.querySelector("img");
    var cardTitle = card.querySelector("h3");
    var cardText = card.querySelector("p");
    var cardLink = card.querySelector(".gift__card-link");
    var live = document.getElementById("gift-live");
    var swatches = Array.prototype.slice.call(document.querySelectorAll(".swatch"));

    var MAX = 112;       // fully open
    var THRESHOLD = 42;  // release past this to open
    var DRAG_GAIN = 0.55; // degrees per pixel dragged

    var angle = 0;
    var velocity = 0;
    var target = 0;
    var rafId = 0;
    var dragging = false;
    var startY = 0;
    var startAngle = 0;
    var popped = false;

    function render() {
      gift.style.setProperty("--lid", angle.toFixed(2));
      lid.setAttribute("aria-valuenow", String(Math.round(angle)));
    }

    // Damped spring: a = -k (x - target) - c v. Integrated per frame.
    function animate(to, onDone) {
      target = to;
      cancelAnimationFrame(rafId);
      if (reduceMotion()) {
        angle = to; velocity = 0; render();
        if (onDone) onDone();
        return;
      }
      var k = 170;   // stiffness
      var c = 16;    // damping (under-damped: a little bounce)
      var last = performance.now();
      function step(now) {
        var dt = Math.min(0.032, (now - last) / 1000);
        last = now;
        var a = -k * (angle - target) - c * velocity;
        velocity += a * dt;
        angle += velocity * dt;
        // Hard stops at the hinge limits.
        if (angle > MAX) { angle = MAX; velocity = -velocity * 0.25; }
        if (angle < 0) { angle = 0; velocity = -velocity * 0.25; }
        render();
        if (Math.abs(angle - target) < 0.05 && Math.abs(velocity) < 0.05) {
          angle = target; velocity = 0; render();
          if (onDone) onDone();
          return;
        }
        rafId = requestAnimationFrame(step);
      }
      rafId = requestAnimationFrame(step);
    }

    function open() {
      gift.classList.add("is-open");
      animate(MAX, pop);
    }

    function pop() {
      if (popped) return;
      popped = true;
      gift.classList.add("is-popped");
      card.removeAttribute("aria-hidden");
      card.removeAttribute("inert");
      if (live) live.textContent = "The box is open: " + cardTitle.textContent + ".";
      closeBtn.focus({ preventScroll: true });
    }

    function closeCard() {
      if (!popped && !gift.classList.contains("is-open")) return;
      popped = false;
      gift.classList.remove("is-popped", "is-open");
      card.setAttribute("aria-hidden", "true");
      card.setAttribute("inert", "");
      if (live) live.textContent = "The box is closed.";
      animate(0);
      lid.focus({ preventScroll: true });
    }

    function release() {
      if (angle >= THRESHOLD) open();
      else { gift.classList.remove("is-open"); animate(0); }
    }

    handle.addEventListener("pointerdown", function (e) {
      if (popped) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      dragging = true;
      cancelAnimationFrame(rafId);
      velocity = 0;
      startY = e.clientY;
      startAngle = angle;
      gift.classList.add("is-dragging");
      try { handle.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      e.preventDefault();
    });
    handle.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var next = startAngle + (startY - e.clientY) * DRAG_GAIN;
      angle = Math.max(0, Math.min(MAX, next));
      render();
    });
    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      gift.classList.remove("is-dragging");
      if (handle.hasPointerCapture(e.pointerId)) handle.releasePointerCapture(e.pointerId);
      release();
    }
    handle.addEventListener("pointerup", endDrag);
    handle.addEventListener("pointercancel", endDrag);

    // Keyboard: Enter / Space opens, arrows nudge the lid.
    lid.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!popped) open(); }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        if (popped) return;
        angle = Math.max(0, Math.min(MAX, angle + (e.key === "ArrowUp" ? 10 : -10)));
        render();
        if (angle >= THRESHOLD) open();
      }
    });

    closeBtn.addEventListener("click", closeCard);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && popped) {
        // A lightbox on top handles its own Escape.
        var lb = document.querySelector("dialog[open]");
        if (lb) return;
        closeCard();
      }
    });

    function choose(sw) {
      swatches.forEach(function (s) { s.setAttribute("aria-pressed", s === sw ? "true" : "false"); });
      gift.style.setProperty("--gift", sw.dataset.color);
      cardImg.src = sw.dataset.img;
      cardImg.alt = sw.dataset.alt || sw.dataset.title;
      cardTitle.textContent = sw.dataset.title;
      cardText.textContent = sw.dataset.text;
      if (cardLink) cardLink.setAttribute("href", sw.dataset.href);
    }
    swatches.forEach(function (sw) {
      sw.addEventListener("click", function () { choose(sw); });
    });
    var initial = swatches.filter(function (s) { return s.getAttribute("aria-pressed") === "true"; })[0] || swatches[0];
    if (initial) choose(initial);

    card.setAttribute("inert", "");
    render();
  }

  /* ------------------------------------------------------------------------
     Life: lightbox on native <dialog>
     ------------------------------------------------------------------------ */
  function initLightbox() {
    var dialog = document.getElementById("lightbox");
    if (!dialog || typeof dialog.showModal !== "function") return; // links still open the image
    var img = dialog.querySelector(".lightbox__img");
    var cap = dialog.querySelector(".lightbox__cap");
    var close = dialog.querySelector(".lightbox__close");

    document.addEventListener("click", function (e) {
      var trigger = e.target.closest && e.target.closest("a.js-lightbox");
      if (!trigger) return;
      // Ctrl/Cmd/Shift/middle click: let the browser open the image in a new tab.
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      var thumb = trigger.querySelector("img");
      img.src = trigger.getAttribute("href");
      img.alt = thumb ? thumb.alt : "";
      cap.textContent = trigger.dataset.caption || (thumb ? thumb.alt : "");
      dialog.showModal();
    });

    close.addEventListener("click", function () { dialog.close(); });

    // A click on the backdrop lands on the dialog element itself.
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) dialog.close();
    });

    dialog.addEventListener("close", function () { img.removeAttribute("src"); });
  }

  /* ------------------------------------------------------------------------
     Life: the squeeze clip plays only when motion is welcome
     ------------------------------------------------------------------------ */
  function initClip() {
    var v = document.querySelector(".clip video");
    if (!v) return;
    function apply() {
      if (reduceMotion()) { v.pause(); v.removeAttribute("autoplay"); v.controls = true; }
      else { v.controls = false; var p = v.play(); if (p && p.catch) p.catch(function () { v.controls = true; }); }
    }
    apply();
    if (reduceMotionQuery.addEventListener) reduceMotionQuery.addEventListener("change", apply);
  }

  /* ------------------------------------------------------------------------ */

  function boot() {
    initPillNav();
    initRelay();
    initPublications();
    initPixelTitle();
    initStickers();
    initCarousel();
    initVortex();
    initGift();
    initLightbox();
    initClip();
    var y = document.getElementById("year");
    if (y) y.textContent = String(new Date().getFullYear());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
