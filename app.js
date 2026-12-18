/* 901 Face Off sign-up page. Settings live in config.js; you shouldn't need to edit this file. */
(function () {
  "use strict";

  var CFG = window.FACEOFF_CONFIG || {};
  var PREVIEW = !CFG.appsScriptUrl;
  var TZ = "America/Chicago";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DOWS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var DOWS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  var counts = null;          // { sessionId: number } from the sheet; null until loaded
  var countsFailed = false;
  var previewCounts = {};     // pretend counts in preview mode

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "html") n.innerHTML = attrs[k]; // only used with our own static markup
      else if (k === "className") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function isTBD(v) {
    if (v === null || v === undefined) return true;
    var s = String(v).trim();
    return s === "" || /^tb[ad]\.?$/i.test(s);
  }
  function show(v, fallback) { return isTBD(v) ? fallback : String(v); }

  function parseTime(s) {
    var m = String(s).trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?$/);
    if (!m) return null;
    var h = +m[1], min = +(m[2] || 0), ap = m[3] ? m[3][0] : null;
    if (min > 59 || h > 23) return null;
    if (ap) { if (h < 1 || h > 12) return null; if (ap === "p" && h !== 12) h += 12; if (ap === "a" && h === 12) h = 0; }
    else if (!m[2]) return null; // "4" alone is ambiguous
    return h * 60 + min;
  }
  function fmtTime(mins, withAmPm) {
    mins = ((mins % 1440) + 1440) % 1440;
    var h = Math.floor(mins / 60), m = mins % 60, ap = h >= 12 ? "PM" : "AM";
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ":" + (m < 10 ? "0" : "") + m + (withAmPm ? " " + ap : "");
  }
  function timeLabel(start, length) {
    if (isTBD(start)) return "Time TBA";
    var t = parseTime(start);
    if (t === null) return String(start);
    var end = t + length;
    var sameHalf = (t < 720) === ((end % 1440) < 720);
    return fmtTime(t, !sameHalf) + " – " + fmtTime(end, true);
  }
  function parseDate(iso) {
    var p = String(iso).split("-");
    return { y: +p[0], m: +p[1] - 1, d: +p[2], dow: new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay() };
  }
  function todayISO() {
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
    catch (e) { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  }
  function toCapacity(v) {
    if (isTBD(v)) return null;
    var n = parseInt(v, 10);
    return isFinite(n) && n > 0 ? n : null;
  }

  // ---------- sessions ----------
  var defaults = CFG.defaults || {};
  var SESSIONS = (CFG.sessions || []).map(function (s) {
    var len = +(s.lengthMinutes || defaults.lengthMinutes || 60);
    var d = parseDate(s.date);
    var o = {
      id: String(s.id),
      date: s.date,
      d: d,
      start: s.start,
      location: s.location !== undefined ? s.location : defaults.location,
      price: s.price !== undefined ? s.price : defaults.price,
      capacity: toCapacity(s.capacity !== undefined ? s.capacity : defaults.capacity),
      length: len
    };
    var title = s.title !== undefined ? s.title : defaults.title;
    o.title = isTBD(title) ? "" : String(title).trim();
    o.time = timeLabel(o.start, len);
    o.dateLong = DOWS_LONG[d.dow] + ", " + MONTHS[d.m] + " " + d.d;
    o.label = [o.dateLong, o.time, o.title].filter(Boolean).join(" · ");
    // How a session is named inside a sentence, e.g. "the Face Off Session on Monday, Dec 21".
    o.name = o.title ? "the " + o.title + " on " + o.dateLong : o.dateLong;
    return o;
  }).sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    var ta = parseTime(a.start), tb = parseTime(b.start);
    return (ta === null ? 9999 : ta) - (tb === null ? 9999 : tb);
  });
  var byId = {};
  SESSIONS.forEach(function (s) { byId[s.id] = s; });

  function taken(s) {
    if (PREVIEW) return previewCounts[s.id] || 0;
    return counts ? (counts[s.id] || 0) : null;
  }
  function status(s) {
    if (CFG.signupsOpen === false || s.date < todayISO()) return "closed";
    var t = taken(s);
    if (s.capacity && t !== null && t >= s.capacity) return "full";
    return "open";
  }
  function spotsText(s) {
    var t = taken(s);
    if (!s.capacity) return "Open";
    if (t === null) return countsFailed ? s.capacity + " spots" : "Checking spots…";
    var left = Math.max(0, s.capacity - t);
    return left + " of " + s.capacity + " spots left";
  }

  // ---------- icons ----------
  var ICON = {
    clock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    pin: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    tag: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  function metaItem(icon, text) {
    var li = el("li");
    li.innerHTML = ICON[icon];
    li.appendChild(el("span", { text: text }));
    return li;
  }

  // ---------- render: session cards ----------
  function renderSessionList() {
    var list = $("session-list");
    list.innerHTML = "";
    if (!SESSIONS.length) { list.appendChild(el("p", { className: "muted", text: "Sessions coming soon." })); return; }
    SESSIONS.forEach(function (s) {
      var st = status(s);
      var badge = el("div", { className: "date-badge", "aria-hidden": "true" }, [
        el("span", { className: "dow", text: DOWS[s.d.dow] }),
        el("span", { className: "day", text: String(s.d.d) }),
        el("span", { className: "mon", text: MONTHS[s.d.m] })
      ]);
      var meta = el("ul", { className: "meta" }, [
        metaItem("clock", s.time),
        metaItem("pin", show(s.location, "Location TBA")),
        metaItem("tag", show(s.price, "Price TBA"))
      ]);

      var foot = el("div", { className: "session-foot" });
      if (st === "full") foot.appendChild(el("span", { className: "pill pill-full", text: "Full" }));
      else if (st === "closed") foot.appendChild(el("span", { className: "pill pill-closed", text: "Closed" }));
      else {
        var t = taken(s);
        var left = s.capacity && t !== null ? s.capacity - t : null;
        var sp = el("div", {}, [el("span", { className: "spots" + (left !== null && left <= 3 && t > 0 ? " low" : ""), text: spotsText(s) })]);
        if (s.capacity && t !== null) {
          var bar = el("div", { className: "bar", "aria-hidden": "true" }, [el("i")]);
          bar.firstChild.style.width = Math.min(100, (t / s.capacity) * 100) + "%";
          sp.appendChild(bar);
        }
        foot.appendChild(sp);
        var cb = document.querySelector('#session-checkboxes input[value="' + cssEscape(s.id) + '"]');
        var picked = cb && cb.checked;
        var btn = el("button", { type: "button", className: "btn btn-sm " + (picked ? "btn-primary" : "btn-outline"), "data-pick": s.id,
          "aria-label": (picked ? "Selected: " : "Choose ") + s.label, text: picked ? "Selected ✓" : "Choose" });
        foot.appendChild(btn);
      }

      // The date badge is hidden from screen readers, so the heading carries the date for them.
      var heading = el("h3", {}, s.title ? [el("span", { className: "sr-only", text: s.dateLong + ": " }), s.title] : [s.dateLong]);
      list.appendChild(el("article", { className: "session-card is-" + st }, [
        badge,
        el("div", { className: "session-body" }, [heading, meta, foot])
      ]));
    });
  }

  function cssEscape(s) { return String(s).replace(/["\\]/g, "\\$&"); }

  // ---------- render: session checkboxes ----------
  function renderSessionChecks() {
    var wrap = $("session-checkboxes");
    var checked = {};
    wrap.querySelectorAll("input:checked").forEach(function (i) { checked[i.value] = true; });
    wrap.innerHTML = "";
    var lastDate = null;
    SESSIONS.forEach(function (s) {
      // Group the checkboxes under a heading for each day.
      if (s.date !== lastDate) {
        lastDate = s.date;
        wrap.appendChild(el("p", { className: "scheck-day", "aria-hidden": "true", text: s.dateLong }));
      }
      var st = status(s);
      var input = el("input", { type: "checkbox", name: "sessions", value: s.id });
      if (st !== "open") input.disabled = true;
      else if (checked[s.id]) input.checked = true;
      var statusText = st === "full" ? "Full" : st === "closed" ? "Closed" : (s.capacity ? spotsText(s).replace(" of " + s.capacity + " spots", taken(s) !== null && s.capacity - taken(s) === 1 ? " spot" : " spots") : "");
      var price = show(s.price, "");
      var box = el("span", { className: "box" }); box.innerHTML = ICON.check;
      wrap.appendChild(el("label", { className: "scheck" }, [
        input, box,
        el("span", { className: "scheck-main" }, [
          el("span", { className: "sr-only", text: s.dateLong + ", " }),
          el("span", { className: "scheck-title", text: s.title || s.time }),
          s.title ? el("span", { className: "scheck-sub", text: s.time }) : null
        ]),
        price || statusText ? el("span", { className: "scheck-right" }, [
          price ? el("span", { className: "scheck-price", text: price }) : null,
          statusText ? el("span", { className: st === "full" ? "pill pill-full" : "scheck-status", text: statusText }) : null
        ]) : null
      ]));
    });
  }

  function renderAllSessions() {
    renderSessionChecks();
    renderSessionList();
    var anyOpen = SESSIONS.some(function (s) { return status(s) === "open"; });
    $("submit-btn").hidden = !anyOpen;
    $("closed-note").hidden = anyOpen;
    if (!anyOpen) $("closed-note").textContent = CFG.signupsOpen === false || !SESSIONS.length
      ? "Sign-ups are closed right now." : "All sessions are full or closed. Follow @" + (CFG.instagram || "901faceoff") + " for new dates.";
  }

  // ---------- static content ----------
  function renderStatic() {
    if (PREVIEW) $("preview-banner").hidden = false;
    if (CFG.businessName) { $("business-name").textContent = CFG.businessName; }
    $("tagline").textContent = CFG.tagline || "";
    // The page already shows the logo named in index.html. Only swap if config.js names a
    // different file, and fall back to the original if that file can't be loaded.
    var logo = $("logo"), defaultLogo = logo.getAttribute("src");
    if (CFG.logo && CFG.logo !== defaultLogo) {
      logo.onerror = function () { logo.onerror = null; logo.src = defaultLogo; };
      logo.src = CFG.logo;
    }
    var gradeSel = $("grade");
    (CFG.grades || []).forEach(function (g) { gradeSel.appendChild(el("option", { value: g, text: g })); });

    var schools = (CFG.schools || []).concat([{ value: "Other", label: "Other" }]);
    var sw = $("school-options");
    schools.forEach(function (s) {
      sw.appendChild(el("label", { className: "choice" }, [
        el("input", { type: "radio", name: "school", value: s.value }),
        el("span", { className: "dot", "aria-hidden": "true" }),
        el("span", { text: s.label })
      ]));
    });
    var ew = $("experience-options");
    (CFG.experienceLevels || []).forEach(function (x) {
      ew.appendChild(el("label", { className: "seg" }, [el("input", { type: "radio", name: "experience", value: x }), el("span", { text: x })]));
    });

    $("waiver-text").textContent = CFG.waiverText || "";
    $("waiver-label").textContent = CFG.waiverCheckboxLabel || "I agree to the statement above.";

    var ig = CFG.instagram || "901faceoff";
    $("ig-link").href = "https://instagram.com/" + encodeURIComponent(ig);
    $("ig-link").textContent = "@" + ig;
    $("footer-coaches").textContent = CFG.coaches ? "Coached by " + CFG.coaches : "";
    if (CFG.contactEmail) {
      var a = el("a", { href: "mailto:" + CFG.contactEmail, text: CFG.contactEmail });
      $("footer-email").appendChild(a);
    }
  }

  // ---------- counts from the sheet ----------
  function fetchWithTimeout(url, opts, ms) {
    var ctl = "AbortController" in window ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 20000);
    opts = opts || {};
    if (ctl) opts.signal = ctl.signal;
    return fetch(url, opts).finally(function () { clearTimeout(timer); });
  }

  function loadCounts() {
    if (PREVIEW) { renderAllSessions(); return Promise.resolve(); }
    var url = CFG.appsScriptUrl + (CFG.appsScriptUrl.indexOf("?") > -1 ? "&" : "?") + "action=counts&t=" + Date.now();
    return fetchWithTimeout(url, { method: "GET", redirect: "follow" }, 15000)
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.ok) throw new Error("bad response");
        counts = data.counts || {};
        countsFailed = false;
        $("counts-note").hidden = true;
      })
      .catch(function () {
        countsFailed = true;
        $("counts-note").textContent = "Couldn't load live spot counts. You can still sign up; we'll confirm your spot.";
        $("counts-note").hidden = false;
      })
      .then(renderAllSessions);
  }

  // ---------- validation ----------
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function phoneDigits(v) {
    var d = String(v || "").replace(/\D/g, "");
    if (d.length === 11 && d[0] === "1") d = d.slice(1);
    return d;
  }
  function formatPhone(d) { return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6); }

  function radioVal(name) {
    var c = document.querySelector('input[name="' + name + '"]:checked');
    return c ? c.value : "";
  }

  function setErr(key, msg, fieldEl) {
    var e = $(key + "-error");
    if (e) e.textContent = msg || "";
    var f = fieldEl || (e && e.closest(".field"));
    if (f) f.classList.toggle("invalid", !!msg);
  }

  function collect() {
    var f = $("signup-form");
    var school = radioVal("school");
    return {
      playerFirst: f.playerFirst.value.trim(),
      playerLast: f.playerLast.value.trim(),
      grade: f.grade.value,
      school: school,
      schoolOther: school === "Other" ? f.schoolOther.value.trim() : "",
      experience: radioVal("experience"),
      parentName: f.parentName.value.trim(),
      parentEmail: f.parentEmail.value.trim(),
      parentPhone: f.parentPhone.value.trim(),
      sessions: Array.prototype.map.call(f.querySelectorAll('input[name="sessions"]:checked'), function (i) { return i.value; }),
      notes: f.notes.value.trim(),
      waiver: f.waiver.checked,
      website: f.website.value
    };
  }

  function validate(d) {
    var errors = [];
    function req(key, ok, msg, focusEl) { setErr(key, ok ? "" : msg); if (!ok) errors.push(focusEl || $(key)); }
    req("playerFirst", !!d.playerFirst, "Enter the player's first name.");
    req("playerLast", !!d.playerLast, "Enter the player's last name.");
    req("grade", !!d.grade, "Choose a grade.");
    if (!d.school) req("school", false, "Choose a school.", document.querySelector('input[name="school"]'));
    else if (d.school === "Other" && !d.schoolOther) req("school", false, "Type the school name.", $("schoolOther"));
    else setErr("school", "");
    req("experience", !!d.experience, "Choose an experience level.", document.querySelector('input[name="experience"]'));
    req("parentName", !!d.parentName, "Enter a parent or guardian name.");
    if (!d.parentEmail) req("parentEmail", false, "Enter an email address.");
    else req("parentEmail", EMAIL_RE.test(d.parentEmail), "That email doesn't look right. Check for typos.");
    var pd = phoneDigits(d.parentPhone);
    if (!d.parentPhone) req("parentPhone", false, "Enter a phone number.");
    else req("parentPhone", pd.length === 10, "Enter a 10-digit phone number, like (901) 555-1234.");
    req("sessions", d.sessions.length > 0, "Choose at least one session.", document.querySelector('input[name="sessions"]:not(:disabled)'));
    req("waiver", d.waiver, "Please check the box to agree.");
    return errors;
  }

  function showFormError(msg) {
    var box = $("form-error");
    box.textContent = msg;
    box.hidden = false;
  }
  function hideFormError() { $("form-error").hidden = true; }

  // ---------- submit ----------
  function setSubmitting(on) {
    var b = $("submit-btn");
    b.disabled = on;
    b.innerHTML = "";
    if (on) { b.appendChild(el("span", { className: "spinner", "aria-hidden": "true" })); b.appendChild(document.createTextNode("Saving…")); }
    else b.textContent = "Complete sign-up";
  }

  function submit(e) {
    e.preventDefault();
    hideFormError();
    var d = collect();
    var errors = validate(d);
    if (errors.length) {
      showFormError("Almost there. Please fix the " + (errors.length === 1 ? "field" : errors.length + " fields") + " marked in red.");
      var first = errors[0];
      (first.closest(".field") || first.closest("fieldset") || first).scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (x) {} }, 350);
      return;
    }
    d.parentPhone = formatPhone(phoneDigits(d.parentPhone));
    $("parentPhone").value = d.parentPhone;
    setSubmitting(true);

    var request = PREVIEW ? previewSubmit(d) :
      fetchWithTimeout(CFG.appsScriptUrl, {
        method: "POST",
        // text/plain avoids a CORS preflight, which Apps Script can't answer.
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "signup", data: d }),
        redirect: "follow"
      }, 30000).then(function (r) { return r.json(); });

    request.then(function (res) {
      setSubmitting(false);
      if (res && res.ok) { showConfirmation(d, res); return; }
      if (res && res.counts) counts = res.counts;
      renderAllSessions();
      showFormError((res && res.error) || "Something went wrong saving your sign-up. Please try again.");
      $("form-error").scrollIntoView({ behavior: "smooth", block: "center" });
    }).catch(function () {
      setSubmitting(false);
      showFormError("We couldn't reach the sign-up server. Check your connection and try again. If it keeps happening, DM us on Instagram @" + (CFG.instagram || "901faceoff") + ".");
      $("form-error").scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function previewSubmit(d) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        var full = d.sessions.filter(function (id) { var s = byId[id]; return s && s.capacity && (previewCounts[id] || 0) >= s.capacity; });
        if (full.length) { resolve({ ok: false, error: "Sorry, " + full.map(function (id) { return byId[id].name; }).join(" and ") + " just filled up. Please uncheck it and try again." }); return; }
        d.sessions.forEach(function (id) { previewCounts[id] = (previewCounts[id] || 0) + 1; });
        resolve({ ok: true, emailSent: false, preview: true });
      }, 700);
    });
  }

  function showConfirmation(d, res) {
    $("confirm-intro").textContent = d.playerFirst + " " + d.playerLast + " is registered for " +
      (d.sessions.length === 1 ? "1 session" : d.sessions.length + " sessions") + ".";
    var ul = $("confirm-sessions");
    ul.innerHTML = "";
    d.sessions.map(function (id) { return byId[id]; }).filter(Boolean).forEach(function (s) {
      ul.appendChild(el("li", {}, [
        el("strong", { text: s.dateLong + " · " + s.time }), el("br"),
        s.title ? el("span", { text: s.title }) : null, s.title ? el("br") : null,
        el("span", { className: "muted", text: show(s.location, "Location TBA") })
      ]));
    });
    var payText = isTBD(CFG.paymentInstructions) ? "" : String(CFG.paymentInstructions);
    $("confirm-payment").textContent = payText;
    $("confirm-payment").hidden = !payText;
    // Optional "Pay with Venmo" style button. It opens in a new tab so this confirmation stays put.
    var pl = CFG.paymentLink || {}, payLink = $("confirm-pay-link");
    var hasLink = typeof pl.url === "string" && /^https?:\/\//i.test(pl.url.trim());
    payLink.hidden = !hasLink;
    if (hasLink) { payLink.href = pl.url.trim(); payLink.textContent = pl.label || "Pay online"; }
    $("confirm-payment-card").hidden = !payText && !hasLink;
    $("confirm-email-note").textContent = res.preview
      ? "Preview mode: this sign-up was not saved and no email was sent."
      : res.emailSent ? "We emailed a copy to " + d.parentEmail + ". Check your spam folder if you don't see it."
      : "Take a screenshot of this page for your records.";

    $("form-view").hidden = true;
    var cv = $("confirm-view");
    cv.hidden = false;
    $("signup").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(function () { cv.focus({ preventScroll: true }); }, 300);
    loadCounts();
  }

  function resetForAnother() {
    var f = $("signup-form");
    // Keep parent details (siblings are common); clear player-specific fields.
    ["playerFirst", "playerLast", "notes"].forEach(function (k) { f[k].value = ""; });
    f.grade.value = "";
    f.waiver.checked = false;
    f.schoolOther.value = "";
    document.querySelectorAll('input[name="school"], input[name="experience"], input[name="sessions"]').forEach(function (i) { i.checked = false; });
    $("school-other-wrap").hidden = true;
    renderAllSessions();
    $("confirm-view").hidden = true;
    $("form-view").hidden = false;
    $("signup").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(function () { $("playerFirst").focus({ preventScroll: true }); }, 300);
  }

  // ---------- events ----------
  function bind() {
    $("signup-form").addEventListener("submit", submit);
    $("another-btn").addEventListener("click", resetForAnother);

    $("school-options").addEventListener("change", function () {
      var other = radioVal("school") === "Other";
      $("school-other-wrap").hidden = !other;
      if (other) $("schoolOther").focus();
      setErr("school", "");
    });
    $("experience-options").addEventListener("change", function () { setErr("experience", ""); });
    $("session-checkboxes").addEventListener("change", function () { setErr("sessions", ""); renderSessionList(); });
    $("waiver").addEventListener("change", function () { if (this.checked) setErr("waiver", ""); });

    ["playerFirst", "playerLast", "grade", "parentName", "parentEmail", "parentPhone", "schoolOther"].forEach(function (id) {
      $(id).addEventListener("input", function () { setErr(id === "schoolOther" ? "school" : id, ""); });
    });
    $("parentPhone").addEventListener("blur", function () {
      var dgt = phoneDigits(this.value);
      if (dgt.length === 10) this.value = formatPhone(dgt);
    });
    $("parentEmail").addEventListener("blur", function () {
      var v = this.value.trim();
      if (v && !EMAIL_RE.test(v)) setErr("parentEmail", "That email doesn't look right. Check for typos.");
    });

    $("session-list").addEventListener("click", function (e) {
      var b = e.target.closest("[data-pick]");
      if (!b) return;
      var cb = document.querySelector('#session-checkboxes input[value="' + cssEscape(b.getAttribute("data-pick")) + '"]');
      if (!cb || cb.disabled) return;
      cb.checked = !cb.checked;
      setErr("sessions", "");
      renderSessionList();
    });
  }

  renderStatic();
  renderAllSessions();
  bind();
  loadCounts();
})();
