/* Counting, anonymously: visits, skill downloads, example pages opened and GitHub clicks, plus where visits came
   from. Only an event name is sent, nothing about the person. A visit counts once per tab session; each example
   page once per tab; clicks at most 30 per tab. Does nothing on localhost, file: or automated browsers. */
(function () {
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.protocol === 'file:' || navigator.webdriver) return;
  var CAP = 30;

  function source() {
    var p = new URLSearchParams(location.search).get('ref');
    if (p) return /^[a-z]+$/.test(p) ? p : 'other';
    var h = '';
    try { h = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { /* ignore */ }
    if (!h || h === location.hostname) return 'direct';
    if (/linkedin|lnkd\.in/.test(h)) return 'linkedin';
    if (/whatsapp|wa\.me/.test(h)) return 'whatsapp';
    if (/(^|\.)x\.com$|twitter|t\.co$/.test(h)) return 'x';
    if (/facebook|fb\.com/.test(h)) return 'facebook';
    if (/instagram/.test(h)) return 'instagram';
    if (/google\./.test(h)) return 'google';
    if (/brightkumedzro\.com$/.test(h)) return 'portfolio';
    if (/github/.test(h)) return 'github';
    return 'other';
  }

  function seen(e, once) {
    try {
      var k = 'skills:t:' + e, n = +(sessionStorage.getItem(k) || 0);
      if (once ? n : n >= CAP) return true;
      sessionStorage.setItem(k, n + 1);
    } catch (e2) { /* storage blocked: count anyway */ }
    return false;
  }

  function track(e, once) {
    if (seen(e, once)) return;
    var body = JSON.stringify(e === 'visit' ? { e: e, src: source() } : { e: e });
    try {
      if (!(navigator.sendBeacon && navigator.sendBeacon('/api/count', body))) fetch('/api/count', { method: 'POST', body: body, keepalive: true }).catch(function () {});
    } catch (e3) { /* never let counting break the page */ }
  }

  track('visit', true);
  var ex = location.pathname.match(/^\/examples\/([a-z0-9-]+?)(?:\.html)?\/?$/);
  if (ex) track('example:' + ex[1], true);

  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '', m = href.match(/^\/downloads\/([a-z0-9-]+)\.zip$/);
    if (m) track('download:' + m[1], false);
    else if (/^https:\/\/github\.com\//.test(href)) track('github', false);
  });
})();
