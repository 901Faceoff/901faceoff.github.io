/**
 * 901 Face Off: sign-up backend (Google Apps Script web app).
 *
 * Saves each sign-up into the "Signups" tab of this Google Sheet, ONE ROW PER
 * PLAYER PER SESSION, and gives the website live spot counts.
 *
 * Session times, capacity, prices and payment text are read from your live
 * website's config.js, so that stays the only file you edit.
 *
 * To free up a spot: type  Cancelled  in that row's "Status" column.
 * (Cancelled rows don't count toward capacity.)
 */

// ====== SETTINGS: fill these in ======================================
var SITE_URL = 'https://asagthoward.github.io/901faceoff';  // Your GitHub Pages link, no slash at the end
var NOTIFY_EMAIL = '';          // Where new-sign-up alerts go. Blank = the Google account that owns this script.
var SEND_PARENT_EMAIL = true;   // Email the parent a confirmation
var SEND_OWNER_EMAIL = true;    // Email you for each sign-up
// =====================================================================

var SHEET_NAME = 'Signups';
var TZ = 'America/Chicago';
var HEADERS = ['Timestamp', 'Signup ID', 'Session ID', 'Session', 'Player First', 'Player Last', 'Grade',
  'School', 'Experience', 'Parent Name', 'Parent Email', 'Parent Phone', 'Notes', 'Waiver Agreed', 'Paid', 'Status'];
var COL = {}; HEADERS.forEach(function (h, i) { COL[h] = i; });

/** Run this once from the editor (select "setup", click Run) to create the tab and authorize. */
function setup() {
  var sheet = getSheet_();
  var cfg = getConfig_(true);
  Logger.log('Sheet ready: "' + sheet.getName() + '"');
  Logger.log('Read config from ' + SITE_URL + '/config.js. Sessions found:');
  normalizeSessions_(cfg).forEach(function (s) {
    Logger.log('  ' + s.id + ': ' + s.label + ' | capacity: ' + (s.capacity || 'no limit'));
  });
  Logger.log('Emails remaining today: ' + MailApp.getRemainingDailyQuota());
}

// ---------------------------------------------------------------------
function doGet(e) {
  var action = e && e.parameter && e.parameter.action;
  if (action === 'counts') return json_({ ok: true, counts: getCounts_(getSheet_()) });
  return ContentService.createTextOutput('901 Face Off sign-up backend is running.');
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Bad request.' }); }
  if (!body || body.action !== 'signup' || !body.data) return json_({ ok: false, error: 'Bad request.' });

  var d = body.data;
  // Spam bot filled the hidden field: pretend success, save nothing.
  if (d.website) return json_({ ok: true, emailSent: false });

  var err = validate_(d);
  if (err) return json_({ ok: false, error: err });

  var cfg;
  try { cfg = getConfig_(false); } catch (x) {
    return json_({ ok: false, error: 'Sign-ups are temporarily unavailable. Please try again in a few minutes.' });
  }
  if (cfg.signupsOpen === false) return json_({ ok: false, error: 'Sign-ups are closed right now.' });

  var sessions = normalizeSessions_(cfg);
  var byId = {}; sessions.forEach(function (s) { byId[s.id] = s; });
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');

  var picked = [];
  var ids = uniq_(d.sessions);
  for (var i = 0; i < ids.length; i++) {
    var s = byId[ids[i]];
    if (!s) return json_({ ok: false, error: 'One of the sessions you picked is no longer offered. Please refresh the page and try again.' });
    if (s.date < today) return json_({ ok: false, error: capitalize_(s.name) + ' has already happened. Please uncheck it.' });
    picked.push(s);
  }

  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (x) {
    return json_({ ok: false, error: 'Lots of sign-ups right now. Please wait a moment and try again.' });
  }

  var signupId, rows;
  try {
    var sheet = getSheet_();
    var data = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.length).getValues() : [];
    var counts = countRows_(data);

    // Already signed up?
    var nameKey = (d.playerFirst + '|' + d.playerLast).toLowerCase().replace(/\s+/g, ' ').trim();
    var dupes = picked.filter(function (s) {
      return data.some(function (r) {
        return String(r[COL['Session ID']]) === s.id && !isCancelled_(r) &&
          (String(r[COL['Player First']]) + '|' + String(r[COL['Player Last']])).toLowerCase().replace(/\s+/g, ' ').trim() === nameKey;
      });
    });
    if (dupes.length) {
      return json_({ ok: false, counts: counts, error: d.playerFirst + ' is already signed up for ' + listNames_(dupes) +
        '. Please uncheck ' + (dupes.length === 1 ? 'it' : 'those') + ' and try again.' });
    }

    // Full?
    var full = picked.filter(function (s) { return s.capacity && (counts[s.id] || 0) >= s.capacity; });
    if (full.length) {
      return json_({ ok: false, counts: counts, error: 'Sorry, ' + listNames_(full) + ' just filled up' +
        '. Please uncheck ' + (full.length === 1 ? 'it' : 'them') + ' and try again.' });
    }

    signupId = 'FO-' + Utilities.formatDate(new Date(), TZ, 'MMdd') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    var now = new Date();
    var school = d.school === 'Other' ? 'Other: ' + d.schoolOther : d.school;
    rows = picked.map(function (s) {
      return [now, signupId, s.id, s.label, d.playerFirst, d.playerLast, d.grade, school, d.experience,
        d.parentName, d.parentEmail, d.parentPhone, d.notes || '', 'Yes', false, ''].map(safeCell_);
    });
    var start = sheet.getLastRow() + 1;
    sheet.getRange(start, 1, rows.length, HEADERS.length).setValues(rows);
    sheet.getRange(start, COL['Paid'] + 1, rows.length, 1).insertCheckboxes();
    sheet.getRange(start, COL['Status'] + 1, rows.length, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(['Cancelled'], true).setAllowInvalid(true).build());
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  var emailSent = false;
  try { emailSent = sendEmails_(d, picked, cfg, signupId); } catch (x) { Logger.log('Email failed: ' + x); }

  return json_({ ok: true, signupId: signupId, emailSent: emailSent });
}

// ---------------------------------------------------------------------
function validate_(d) {
  var req = ['playerFirst', 'playerLast', 'grade', 'school', 'experience', 'parentName', 'parentEmail', 'parentPhone'];
  for (var i = 0; i < req.length; i++) {
    if (typeof d[req[i]] !== 'string' || !d[req[i]].trim()) return 'Please fill in all required fields.';
    d[req[i]] = d[req[i]].trim().slice(0, 120);
  }
  if (d.school === 'Other') {
    if (typeof d.schoolOther !== 'string' || !d.schoolOther.trim()) return 'Please type the school name.';
    d.schoolOther = d.schoolOther.trim().slice(0, 80);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.parentEmail)) return 'Please enter a valid email address.';
  var digits = d.parentPhone.replace(/\D/g, '');
  if (digits.length === 11 && digits[0] === '1') digits = digits.slice(1);
  if (digits.length !== 10) return 'Please enter a 10-digit phone number.';
  d.parentPhone = '(' + digits.slice(0, 3) + ') ' + digits.slice(3, 6) + '-' + digits.slice(6);
  if (!Array.isArray(d.sessions) || !d.sessions.length) return 'Please choose at least one session.';
  if (d.sessions.length > 30) return 'Bad request.';
  if (d.waiver !== true) return 'Please agree to the waiver.';
  d.notes = typeof d.notes === 'string' ? d.notes.trim().slice(0, 1000) : '';
  return null;
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME, 0);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
      .setFontWeight('bold').setBackground('#0B2545').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    sheet.getRange('A:A').setNumberFormat('m/d/yyyy h:mm am/pm');
    sheet.getRange('L:L').setNumberFormat('@');
    sheet.setColumnWidth(COL['Session'] + 1, 230);
    sheet.setColumnWidth(COL['Notes'] + 1, 260);
  }
  return sheet;
}

function isCancelled_(row) { return /^cancel/i.test(String(row[COL['Status']]).trim()); }

function countRows_(data) {
  var counts = {};
  data.forEach(function (r) {
    var id = String(r[COL['Session ID']]);
    if (id && !isCancelled_(r)) counts[id] = (counts[id] || 0) + 1;
  });
  return counts;
}

function getCounts_(sheet) {
  if (sheet.getLastRow() < 2) return {};
  return countRows_(sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.length).getValues());
}

/** Reads window.FACEOFF_CONFIG from the live site's config.js (cached 60 seconds). */
function getConfig_(noCache) {
  var cache = CacheService.getScriptCache();
  var props = PropertiesService.getScriptProperties();
  var code = noCache ? null : cache.get('config_js');
  if (!code) {
    try {
      var res = UrlFetchApp.fetch(SITE_URL.replace(/\/$/, '') + '/config.js?t=' + Date.now(), { muteHttpExceptions: true, followRedirects: true });
      if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
      code = res.getContentText();
      parseConfig_(code); // make sure it's valid before caching
      cache.put('config_js', code, 60);
      props.setProperty('config_js_last_good', code);
    } catch (err) {
      Logger.log('Could not load config.js from ' + SITE_URL + ': ' + err);
      if (noCache) throw new Error('Could not read ' + SITE_URL + '/config.js. Check SITE_URL at the top of this script. (' + err + ')');
      code = props.getProperty('config_js_last_good');
      if (!code) throw err;
    }
  }
  return parseConfig_(code);
}

function parseConfig_(code) {
  var cfg = new Function('window', code + '\n;return window.FACEOFF_CONFIG;')({});
  if (!cfg || !Array.isArray(cfg.sessions)) throw new Error('config.js has no sessions list');
  return cfg;
}

// --- session labels (mirrors app.js) ---
var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var DOWS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function isTBD_(v) { if (v === null || v === undefined) return true; var s = String(v).trim(); return s === '' || /^tb[ad]\.?$/i.test(s); }
function parseTime_(s) {
  var m = String(s).trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?$/);
  if (!m) return null;
  var h = +m[1], min = +(m[2] || 0), ap = m[3] ? m[3][0] : null;
  if (min > 59 || h > 23) return null;
  if (ap) { if (h < 1 || h > 12) return null; if (ap === 'p' && h !== 12) h += 12; if (ap === 'a' && h === 12) h = 0; }
  else if (!m[2]) return null;
  return h * 60 + min;
}
function fmtTime_(mins, withAmPm) {
  mins = ((mins % 1440) + 1440) % 1440;
  var h = Math.floor(mins / 60), m = mins % 60, h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + ':' + (m < 10 ? '0' : '') + m + (withAmPm ? (h >= 12 ? ' PM' : ' AM') : '');
}
function timeLabel_(start, len) {
  if (isTBD_(start)) return 'Time TBA';
  var t = parseTime_(start); if (t === null) return String(start);
  var end = t + len, same = (t < 720) === ((end % 1440) < 720);
  return fmtTime_(t, !same) + ' – ' + fmtTime_(end, true);
}
function normalizeSessions_(cfg) {
  var def = cfg.defaults || {};
  return cfg.sessions.map(function (s) {
    var p = String(s.date).split('-');
    var dow = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
    var cap = s.capacity !== undefined ? s.capacity : def.capacity;
    cap = isTBD_(cap) ? null : parseInt(cap, 10);
    var len = +(s.lengthMinutes || def.lengthMinutes || 60);
    var title = s.title !== undefined ? s.title : def.title;
    var o = {
      id: String(s.id), date: String(s.date),
      capacity: cap > 0 ? cap : null,
      location: s.location !== undefined ? s.location : def.location,
      title: isTBD_(title) ? '' : String(title).trim(),
      time: timeLabel_(s.start, len),
      dateLong: DOWS_LONG[dow] + ', ' + MONTHS[+p[1] - 1] + ' ' + (+p[2])
    };
    // e.g. "Monday, Dec 21 · 2:00 – 3:00 PM · Face Off Session" (this is what the sheet's Session column shows)
    o.label = [o.dateLong, o.time, o.title].filter(function (x) { return x; }).join(' · ');
    // e.g. "the Face Off Session on Monday, Dec 21" (used inside messages)
    o.name = o.title ? 'the ' + o.title + ' on ' + o.dateLong : o.dateLong;
    return o;
  });
}

// --- email ---
function sendEmails_(d, picked, cfg, signupId) {
  var business = cfg.businessName || '901 Face Off';
  var owner = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
  var sent = false;
  var list = picked.map(function (s) {
    return '<li style="margin:0 0 10px"><strong>' + esc_(s.dateLong + ' · ' + s.time) + '</strong>' +
      (s.title ? '<br>' + esc_(s.title) : '') +
      '<br>' + esc_(isTBD_(s.location) ? 'Location TBA' : s.location) + '</li>';
  }).join('');

  if (SEND_PARENT_EMAIL && MailApp.getRemainingDailyQuota() > 1) {
    // Payment text plus an optional "Pay with Venmo" style button (paymentLink in config.js).
    var payText = isTBD_(cfg.paymentInstructions) ? '' : String(cfg.paymentInstructions);
    var pl = cfg.paymentLink || {};
    var payUrl = typeof pl.url === 'string' && /^https?:\/\//i.test(pl.url.trim()) ? pl.url.trim() : '';
    var payment = (payText || payUrl) ? '<p style="margin-top:18px"><strong>Payment</strong><br>' +
      esc_(payText).replace(/\n/g, '<br>') +
      (payUrl ? (payText ? '<br>' : '') + '<a href="' + esc_(payUrl) + '" style="display:inline-block;margin-top:10px;' +
        'background:#0B2545;color:#ffffff;padding:10px 20px;border-radius:999px;text-decoration:none;font-weight:bold">' +
        esc_(pl.label || 'Pay online') + '</a>' : '') + '</p>' : '';
    var html =
      '<div style="font-family:Arial,sans-serif;font-size:15px;color:#16202C;max-width:560px">' +
      '<div style="background:#0B2545;color:#fff;padding:18px 20px;border-radius:10px 10px 0 0">' +
      '<div style="font-size:22px;font-weight:bold;letter-spacing:.5px">' + esc_(business.toUpperCase()) + '</div></div>' +
      '<div style="border:1px solid #DDE3EA;border-top:0;padding:20px;border-radius:0 0 10px 10px">' +
      '<p>Hi ' + esc_(d.parentName) + ',</p>' +
      '<p><strong>' + esc_(d.playerFirst + ' ' + d.playerLast) + '</strong> is signed up for:</p>' +
      '<ul style="padding-left:18px">' + list + '</ul>' +
      payment +
      '<p>Questions? Just reply to this email or DM us on Instagram @' + esc_(cfg.instagram || '901faceoff') + '.</p>' +
      '<p style="color:#5B6878;font-size:13px">Confirmation #' + esc_(signupId) + '</p>' +
      '</div></div>';
    MailApp.sendEmail({ to: d.parentEmail, replyTo: owner, name: business,
      subject: "You're signed up: " + business + ' (' + d.playerFirst + ')', htmlBody: html });
    sent = true;
  }

  if (SEND_OWNER_EMAIL && MailApp.getRemainingDailyQuota() > 0) {
    var school = d.school === 'Other' ? 'Other: ' + d.schoolOther : d.school;
    var rows = [['Player', d.playerFirst + ' ' + d.playerLast], ['Grade', d.grade], ['School', school],
      ['Experience', d.experience], ['Parent', d.parentName], ['Email', d.parentEmail], ['Phone', d.parentPhone],
      ['Notes', d.notes || '-'], ['Signup ID', signupId]]
      .map(function (r) { return '<tr><td style="padding:3px 12px 3px 0;color:#5B6878">' + r[0] + '</td><td>' + esc_(r[1]) + '</td></tr>'; }).join('');
    MailApp.sendEmail({ to: owner, replyTo: d.parentEmail, name: business + ' Sign-ups',
      subject: 'New sign-up: ' + d.playerFirst + ' ' + d.playerLast + ' (' + picked.length + (picked.length === 1 ? ' session)' : ' sessions)'),
      htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px"><table>' + rows + '</table><p><strong>Sessions</strong></p><ul>' + list + '</ul></div>' });
  }
  return sent;
}

// --- utils ---
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function esc_(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function uniq_(a) { var seen = {}; return a.map(String).filter(function (x) { return seen[x] ? false : (seen[x] = true); }); }
function listNames_(ss) { return ss.map(function (s) { return s.name; }).join(' and '); }
function capitalize_(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
/** Stops typed text like "=SUM(...)" from being treated as a formula. */
function safeCell_(v) { return (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) ? "'" + v : v; }
