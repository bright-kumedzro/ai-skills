// Builds the "real run" example pages (site/examples/*.html) from the files in proof/.
// Zero dependencies. Called from build.mjs. The conversation text is rendered verbatim from the .md files.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// ---------- tiny Markdown -> HTML (headings, bold, code, lists, blockquotes, fenced code, paragraphs) ----------
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function inline(s) {
  const codes = [];
  let t = esc(s).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => '<code>' + codes[+i] + '</code>');
}
const LI = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
export function md(src) {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    let m;
    if (/^```/.test(line)) {
      const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>'); continue;
    }
    if ((m = line.match(/^(#{1,6})\s+(.*)$/))) { const n = Math.min(m[1].length + 1, 6); out.push(`<h${n}>${inline(m[2])}</h${n}>`); i++; continue; }
    if (/^>/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push('<blockquote>' + md(buf.join('\n')) + '</blockquote>'); continue;
    }
    if (LI.test(line)) {
      const items = [];
      while (i < lines.length) {
        if (!LI.test(lines[i])) { let j = i; while (j < lines.length && !lines[j].trim()) j++; if (j > i && j < lines.length && LI.test(lines[j])) { i = j; } else break; }
        const [, ind, mark, text] = lines[i].match(LI); items.push({ ind: ind.length, ol: /\d/.test(mark), text }); i++; }
      out.push(renderList(items)); continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|>|```)/.test(lines[i]) && !LI.test(lines[i])) buf.push(lines[i++]);
    out.push('<p>' + buf.map(inline).join('<br>\n') + '</p>');
  }
  return out.join('\n');
}
function renderList(items) {
  let pos = 0;
  const build = (indent) => {
    const tag = items[pos].ol ? 'ol' : 'ul';
    let html = `<${tag}>`;
    while (pos < items.length && items[pos].ind >= indent) {
      html += '<li>' + inline(items[pos].text); pos++;
      if (pos < items.length && items[pos].ind > indent) html += build(items[pos].ind);
      html += '</li>';
    }
    return html + `</${tag}>`;
  };
  return build(items[0].ind);
}

// ---------- brand.md parser (the brand card reads its values from here) ----------
export function parseBrand(text) {
  const secs = {};
  text.replace(/\r\n/g, '\n').split(/^## /m).slice(1).forEach((s) => { const nl = s.indexOf('\n'); secs[s.slice(0, nl).trim()] = s.slice(nl + 1); });
  const bullets = (s = '') => {
    const out = [];
    for (const l of s.split('\n')) {
      let m;
      if ((m = l.match(/^- \*\*(.+?):\*\*\s*(.*)$/))) out.push({ key: m[1], value: m[2], items: [] });
      else if ((m = l.match(/^\s+- (.*)$/)) && out.length) out[out.length - 1].items.push(m[1]);
      else if ((m = l.match(/^- (.*)$/))) out.push({ key: '', value: m[1], items: [] });
    }
    return out;
  };
  const table = (s = '') => {
    const rows = s.split('\n').filter((l) => /^\|/.test(l)).map((l) => l.replace(/^\||\|\s*$/g, '').split('|').map((c) => c.trim()));
    const head = rows.shift(); rows.shift();
    return rows.map((r) => Object.fromEntries(head.map((h, k) => [h, r[k] || ''])));
  };
  const get = (sec, key) => bullets(secs[sec]).find((b) => b.key === key) || { value: '', items: [] };
  const title = (text.match(/^# (.*)$/m) || [, ''])[1].replace(/^Brand kit:\s*/i, '');
  const colours = table(secs.Colours);
  const notes = (secs.Colours || '').split('\n').filter((l) => /^- /.test(l)).map((l) => l.slice(2));
  return {
    title, updated: (text.match(/Last updated:\s*(\S+)/) || [, ''])[1], secs, bullets, get, colours, notes,
    offers: table(secs['Current offers']), prices: bullets(secs.Prices),
    fonts: { heading: get('Fonts', 'Headings').value, body: get('Fonts', 'Body').value },
  };
}

// ---------- shared page pieces ----------
const SITE = 'https://skills.brightkumedzro.com';
const head = ({ slug, title, desc, extra = '' }) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)} · Bright Kumedzro</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0c0c0c" media="(prefers-color-scheme: dark)">
  <link rel="canonical" href="${SITE}/examples/${slug}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE}/examples/${slug}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:image" content="${SITE}/og.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/favicon.png" type="image/png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">${extra}
  <link rel="stylesheet" href="/theme.css">
  <link rel="stylesheet" href="/style.css">
  <script src="/theme.js"></script>
  <script>document.documentElement.classList.add('js')</script>
  <script src="/track.js" defer></script>
</head>`;

const foot = `    <footer class="site-foot">
      <a class="me" href="https://www.brightkumedzro.com"><img src="/bk-mark.png" alt="" width="34" height="34"><span><b>Bright Kumedzro</b><small>Product designer &amp; manager</small></span></a>
      <nav aria-label="Bright Kumedzro's site">
        <a href="https://www.brightkumedzro.com">Work</a>
        <a href="https://www.brightkumedzro.com/about">About</a>
        <a href="https://www.brightkumedzro.com/playground">Playground</a>
        <a class="talk" href="https://www.brightkumedzro.com/contact"><i></i>Let&rsquo;s talk</a>
      </nav>
      <p class="where">Accra, Ghana &middot; 2026 &middot; <a class="stats-link" href="/stats" rel="nofollow">Stats</a></p>
    </footer>`;

const script = `  <script>
    (function () {
      var els = document.querySelectorAll('.reveal');
      var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); }
      else {
        var io = new IntersectionObserver(function (list) { list.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
        els.forEach(function (e) { io.observe(e); });
      }
      document.querySelectorAll('.bubble .toggle').forEach(function (b) {
        b.addEventListener('click', function () {
          var bub = b.closest('.bubble'); var open = bub.classList.toggle('open');
          b.setAttribute('aria-expanded', open); b.textContent = open ? 'Show less' : 'Show all';
        });
      });
    })();
  </script>`;

const HONEST = 'This is a real run. Claude loaded the skill with nothing else, and its replies are shown word for word. The owner&rsquo;s messages were written by us for Sunrise Bakes, an imaginary bakery in Accra.';

function bubble(role, html, { clamp = false, attach = '', owner = 'Owner &middot; Sunrise Bakes' } = {}) {
  const who = role === 'owner' ? owner : 'Claude';
  return `<div class="msg ${role}"><p class="who">${who}</p><div class="bubble${clamp ? ' clamp' : ''}"><div class="body">${html}</div>${attach}${clamp ? '<button class="toggle" type="button" aria-expanded="false">Show all</button>' : ''}</div></div>`;
}

function chat(turns, read, owner) {
  return `<div class="chat">${turns.map((t) => {
    const text = read(t.file);
    return bubble(t.role, md(text), { clamp: t.role === 'assistant' && text.length > 1400, attach: t.attach || '', owner });
  }).join('\n')}</div>`;
}

function page({ slug, title, desc, extra, eyebrow, h1, lead, body, next, skill, honest = HONEST }) {
  return `${head({ slug, title, desc, extra })}
<body class="example">
  <main>
    <header class="intro">
      <a class="pill back" href="/">&larr; All skills</a>
      <p class="eyebrow">${eyebrow}</p>
      <h1>${h1}</h1>
      <p class="lead">${lead}</p>
    </header>

    <section class="block tight">
      <div class="wrap"><p class="honest"><span aria-hidden="true">&#10003;</span><span>${honest}</span></p></div>
    </section>
${body}
    <section class="block cta-block">
      <div class="wrap">
        <div class="cta reveal">
          <h2>Want this for your business? <span class="rest">Add the skill and ask for it.</span></h2>
          <div class="actions">
            <a class="btn primary" href="/downloads/${skill}.zip" download>Download this skill (.zip)</a>
            <a class="btn" href="/#skills">Back to all skills</a>
            ${next ? `<a class="btn" href="/examples/${next.slug}">Next example: ${next.label} &rarr;</a>` : ''}
          </div>
        </div>
      </div>
    </section>

${foot}
  </main>
${script}
  <script src="https://feedback.brightkumedzro.com/w.js" data-site="QkFZ-pPLeHtiURwR" async></script>
</body>
</html>
`;
}

// ---------- the three pages ----------
export function buildExamples(root) {
  const proof = join(root, 'proof');
  const outDir = join(root, 'site', 'examples');
  const assets = join(outDir, 'assets');
  mkdirSync(join(assets, 'brand-kit'), { recursive: true });
  mkdirSync(join(assets, 'flyer'), { recursive: true });
  const rd = (p) => readFileSync(join(proof, p), 'utf8');

  // Copy the raw proof files the pages link to. The optimised JPGs in assets/flyer are committed (see optimize-proof.mjs).
  const copy = (from, to) => { const src = join(proof, from); if (!existsSync(src)) throw new Error('missing proof file: ' + from); copyFileSync(src, join(assets, to)); };
  copy('brand-kit/brand.md', 'brand-kit/brand.md');
  copy('brand-kit/input/logo.svg', 'brand-kit/logo.svg');
  copy('flyer/cake-offer-post.png', 'flyer/cake-offer-post.png');
  copy('flyer/cake-offer-story.png', 'flyer/cake-offer-story.png');
  for (const f of ['flyer/cake-offer-post.jpg', 'flyer/cake-offer-story.jpg', 'promo/reveal-ad-web.mp4', 'promo/reveal-ad-poster.jpg', 'promo/probe-sheet.jpg', 'promo/final-sheet.jpg']) if (!existsSync(join(assets, f))) throw new Error('missing assets/' + f + ' (committed file; JPGs come from scripts/optimize-proof.mjs, the mp4 is a copy of proof/product-promo-video/reveal-ad-web.mp4)');

  const brandText = rd('brand-kit/brand.md');
  const brand = parseBrand(brandText);
  const logoChip = '<span class="attach"><img src="/examples/assets/brand-kit/logo.svg" alt="" width="28" height="28"> logo.svg</span>';

  // ---- brand kit ----
  const colourCards = brand.colours.map((c) => {
    const n = parseInt(c.Hex.slice(1), 16);
    const lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
    return `<li class="sw"><span class="chip" style="background:${c.Hex};color:${lum > 150 ? '#2b1a12' : '#fff'}">${c.Hex}</span><b>${inline(c.Role)}</b><span>${inline(c.Use)}</span></li>`;
  }).join('');
  const todo = (v) => /^TODO/.test(v) ? `<span class="todo">To fill in</span>${v.replace(/^TODO\s*/, '') ? ' ' + inline(v.replace(/^TODO\s*/, '')) : ''}` : inline(v);
  const rows = (sec, skip = []) => `<dl class="kv">${brand.bullets(brand.secs[sec]).filter((b) => !skip.includes(b.key)).map((b) => `<div><dt>${inline(b.key)}</dt><dd>${todo(b.value)}${b.items.length ? '<ul>' + b.items.map((x) => '<li>' + inline(x) + '</li>').join('') + '</ul>' : ''}</dd></div>`).join('')}</dl>`;
  const voice = (k) => brand.get('Voice', k);
  const sampleItems = voice('Sample lines').items;
  const sample = sampleItems.map((s) => { const m = s.match(/^([^:]+):\s*(.*)$/); return `<li><small>${inline(m[1])}</small><q>${inline(m[2])}</q></li>`; }).join('');
  const biz = brand.get('Business', 'What we sell (one line)').value;
  const card = `<article class="brandcard reveal" aria-label="Brand card for ${esc(brand.title)}">
    <div class="bc-head"><img src="/examples/assets/brand-kit/logo.svg" alt="${esc(brand.title)} logo" width="84" height="84"><div><h3 class="bc-name">${esc(brand.title)}</h3><p>${inline(biz)}</p></div><span class="bc-date">Updated ${esc(brand.updated)}</span></div>
    <div class="bc-grid">
      <section class="bc-sec span2"><h4>Colours</h4><ul class="swatches">${colourCards}</ul><ul class="bc-notes">${brand.notes.map((x) => '<li>' + inline(x.replace(/\bTODO:?\s*/, '')) + '</li>').join('')}</ul></section>
      <section class="bc-sec"><h4>Fonts</h4>
        <div class="font"><span class="fh">${esc(brand.fonts.heading)}</span><small>Headings</small><p class="fh sample">Fresh bread, warm hello.</p></div>
        <div class="font"><span class="fb">${esc(brand.fonts.body)}</span><small>Body</small><p class="fb sample">${inline(sampleItems[0].replace(/^[^:]+:\s*/, ''))}</p></div></section>
      <section class="bc-sec"><h4>Logo</h4><div class="logo-box"><img src="/examples/assets/brand-kit/logo.svg" alt="" width="96" height="96"></div>${rows('Logo', ['Main'])}</section>
      <section class="bc-sec span2"><h4>Voice</h4>
        <p class="sound"><b>We sound</b> ${inline(voice('We sound').value)} <b>We never sound</b> ${inline(voice('We never sound').value)}</p>
        <div class="dd"><div class="do"><h5>Do</h5><ul>${voice('Do').items.map((x) => '<li>' + inline(x) + '</li>').join('')}</ul></div><div class="dont"><h5>Don&rsquo;t</h5><ul>${voice("Don't").items.map((x) => '<li>' + inline(x) + '</li>').join('')}</ul></div></div>
        <ul class="samples">${sample}</ul></section>
      <section class="bc-sec"><h4>Contact</h4>${rows('Contact')}</section>
      <section class="bc-sec"><h4>Where and who</h4>${rows('Business', ['Name', 'What we sell (one line)'])}</section>
      <section class="bc-sec span2"><h4>Policies, offers and prices</h4>${rows('Policies')}
        <div class="offer">${brand.offers.map((o) => `<p><b>${inline(o.Offer)}</b> ${inline(o.Terms)} <span>Valid until ${inline(o['Valid until'])}</span></p>`).join('')}${brand.prices.map((p) => `<p><b>${inline(p.value.split(':')[0])}</b> ${inline(p.value.split(':').slice(1).join(':').trim())}</p>`).join('')}</div></section>
    </div></article>`;

  const rawBlock = `<details class="raw reveal"><summary>Show the raw <code>brand.md</code></summary><pre>${esc(brandText)}</pre></details>
      <div class="actions left"><a class="btn primary" href="/examples/assets/brand-kit/brand.md" download>Download brand.md</a></div>`;

  const bkTurns = [
    { role: 'owner', file: 'brand-kit/turn1-owner.md', attach: logoChip }, { role: 'assistant', file: 'brand-kit/turn1-assistant.md' },
    { role: 'owner', file: 'brand-kit/turn2-owner.md' }, { role: 'assistant', file: 'brand-kit/turn2-assistant.md' },
  ];
  const fontsLink = '\n  <link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;700;800&family=Nunito:wght@400;600;700&display=swap" rel="stylesheet">';
  const brandPage = page({
    slug: 'brand-kit', skill: 'brand-kit', title: 'Brand kit, for real', extra: fontsLink,
    desc: 'A real run of the brand kit skill: a bakery owner answers a few questions and gets one brand.md with colours, fonts, voice, contact details and policies.',
    eyebrow: 'Example 1 of 4 &middot; Brand kit',
    h1: 'Brand kit, for real. <span class="rest">Two messages in, one tidy brand file out.</span>',
    lead: 'The owner sent a logo and one sentence. Claude asked five short questions, then wrote a <code>brand.md</code> with colours, fonts, voice, contact details and policies.',
    next: { slug: 'flyer', label: 'Flyer' },
    body: `
    <section class="block" id="chat"><div class="wrap">
      <p class="eyebrow">The conversation</p>
      <h2>Two messages from the owner. <span class="rest">Here is every word.</span></h2>
      ${chat(bkTurns, rd)}
    </div></section>

    <section class="block" id="output"><div class="wrap">
      <p class="eyebrow">What came out</p>
      <h2>One file, shown as a brand card. <span class="rest">Every value below is read from the <code>brand.md</code> Claude wrote.</span></h2>
      ${card}
      <p class="small" style="margin-top:18px">Anything Claude could not know is marked <span class="todo">To fill in</span>, so nothing is made up.</p>
      ${rawBlock}
    </div></section>`,
  });

  // ---- flyer ----
  const colourDots = brand.colours.map((c) => `<li><i style="background:${c.Hex}"></i>${c.Hex}</li>`).join('');
  const flyerTurns = [
    { role: 'owner', file: 'flyer/turn1-owner.md' }, { role: 'assistant', file: 'flyer/turn1-assistant.md' },
    { role: 'owner', file: 'flyer/turn2-owner.md' }, { role: 'assistant', file: 'flyer/turn2-assistant.md' },
  ];
  const flyerPage = page({
    slug: 'flyer', skill: 'flyer', title: 'Flyer, for real', extra: fontsLink,
    desc: 'A real run of the flyer skill: one sentence about a weekend cake offer becomes an Instagram post and a WhatsApp status, in the bakery’s own colours and fonts.',
    eyebrow: 'Example 2 of 4 &middot; Flyer',
    h1: 'Flyer, for real. <span class="rest">One sentence in, two ready-to-post sizes out.</span>',
    lead: 'The owner asked for a flyer for this weekend&rsquo;s cake offer. Claude checked the words, then made an Instagram post and a WhatsApp status.',
    next: { slug: 'customer-reply', label: 'Customer reply' },
    body: `
    <section class="block" id="chat"><div class="wrap">
      <p class="eyebrow">The conversation</p>
      <h2>Claude already knew the business. <span class="rest">The brand kit from the last example was in the project folder.</span></h2>
      ${chat(flyerTurns, rd)}
    </div></section>

    <section class="block" id="output"><div class="wrap">
      <p class="eyebrow">What came out</p>
      <h2>Two flyers, one for each place. <span class="rest">Each size is laid out again, not just stretched.</span></h2>
      <div class="phones reveal">
        <figure class="post"><div class="frame ig"><img src="/examples/assets/flyer/cake-offer-post.jpg" width="900" height="1125" alt="Flyer for Sunrise Bakes: 20% off whole cakes, Sat 28 to Sun 29 Nov. Instagram post, 1080 by 1350."></div>
          <figcaption><b>Instagram post</b> 1080 &times; 1350<a href="/examples/assets/flyer/cake-offer-post.png" download>Full-size PNG</a></figcaption></figure>
        <figure class="story"><div class="frame phone"><img src="/examples/assets/flyer/cake-offer-story.jpg" width="720" height="1280" alt="Flyer for Sunrise Bakes: 20% off whole cakes, Sat 28 to Sun 29 Nov. WhatsApp status, 1080 by 1920."></div>
          <figcaption><b>WhatsApp status</b> 1080 &times; 1920<a href="/examples/assets/flyer/cake-offer-story.png" download>Full-size PNG</a></figcaption></figure>
      </div>
      <div class="fromkit reveal">
        <div><p class="eyebrow">Straight from the brand kit</p><p>The colours, fonts, logo, phone number, address and offer dates were not typed in again. Claude read them from the <a href="/examples/brand-kit">brand kit</a> made in the first example.</p></div>
        <ul class="dots">${colourDots}</ul>
        <p class="fonts"><span class="fh">${esc(brand.fonts.heading)}</span> <span class="fb">${esc(brand.fonts.body)}</span></p>
      </div>
      <p class="small" style="margin-top:14px">No cake photo was given, so Claude made a text design instead of inventing a picture.</p>
    </div></section>`,
  });

  // ---- customer reply ----
  const ownerText = rd('customer-reply/owner.md');
  const replyText = rd('customer-reply/reply-assistant.md');
  const incoming = [...ownerText.matchAll(/^\d+\.\s+(WhatsApp|Google review, (\d) stars,?|Instagram DM) from (.+?):\s*'([\s\S]*?)'\s*$/gm)]
    .map((m) => ({ channel: m[1].split(',')[0], stars: m[2] ? +m[2] : 0, name: m[3], text: m[4] }));
  if (incoming.length !== 3) throw new Error('could not parse the three incoming messages from owner.md');
  const replies = replyText.split(/^## /m).slice(1).filter((s) => /^\d\./.test(s)).map((s) => {
    const q = s.match(/\*\*Reply[^*\n]*\*\*[^\n]*\n\s*\n((?:>.*\n?)+)/);
    if (!q) throw new Error('no **Reply:** block in: ' + s.slice(0, 30));
    return md(q[1]);
  });
  const initial = (n) => esc(n.trim()[0]);
  const chan = incoming.map((m, k) => {
    const reply = replies[k];
    if (m.channel === 'WhatsApp') return `<article class="ch wa reveal"><header><span class="av">${initial(m.name)}</span><b>${esc(m.name)}</b><small>WhatsApp</small></header><div class="thread"><div class="in">${esc(m.text)}</div><div class="out">${reply}</div></div></article>`;
    if (m.channel === 'Google review') return `<article class="ch gr reveal"><header><span class="av">${initial(m.name)}</span><div><b>${esc(m.name)}</b><small>Google review</small></div></header><p class="stars" role="img" aria-label="${m.stars} out of 5 stars">${'&#9733;'.repeat(m.stars)}<span>${'&#9733;'.repeat(5 - m.stars)}</span></p><p class="rtext">${esc(m.text)}</p><div class="owner-reply"><small>Response from the owner</small>${reply}</div></article>`;
    return `<article class="ch ig reveal"><header><span class="av">${initial(m.name)}</span><b>${esc(m.name)}</b><small>Instagram DM</small></header><div class="thread"><div class="in">${esc(m.text)}</div><div class="out">${reply}</div></div></article>`;
  }).join('\n');
  const crTurns = [{ role: 'owner', file: 'customer-reply/owner.md' }, { role: 'assistant', file: 'customer-reply/reply-assistant.md' }];
  const replyPage = page({
    slug: 'customer-reply', skill: 'customer-reply', title: 'Customer reply, for real',
    desc: 'A real run of the customer reply skill: three messages from three channels get three drafted replies in the bakery’s own voice, plus a list of what to check and when to follow up.',
    eyebrow: 'Example 3 of 4 &middot; Customer reply',
    h1: 'Customer reply, for real. <span class="rest">Three messages in, three drafted replies out.</span>',
    lead: 'A WhatsApp complaint, a 3-star Google review and an Instagram enquiry. Claude drafted a reply to each in the bakery&rsquo;s voice, kept to its real policies, and flagged what only the owner can answer.',
    next: { slug: 'product-promo-video', label: 'Product promo video' },
    body: `
    <section class="block" id="chat"><div class="wrap">
      <p class="eyebrow">The conversation</p>
      <h2>One message from the owner. <span class="rest">The brand kit from the first example was in the project folder.</span></h2>
      ${chat(crTurns, rd)}
    </div></section>

    <section class="block" id="output"><div class="wrap">
      <p class="eyebrow">What came out</p>
      <h2>Each reply, shown where it will be sent. <span class="rest">Square brackets are blanks only the owner can fill in.</span></h2>
      <div class="channels">
${chan}
      </div>
      <p class="small" style="margin-top:18px">Claude also listed the gaps to fill and when to follow up for each message. They are in the full reply above.</p>
    </div></section>`,
  });


  // ---- product promo video ----
  const pTurns = [
    { role: 'owner', file: 'product-promo-video/owner-brief.md' }, { role: 'assistant', file: 'product-promo-video/turn1-assistant.md' },
    { role: 'owner', file: 'product-promo-video/turn2-owner.md' }, { role: 'assistant', file: 'product-promo-video/turn2-assistant.md' },
  ];
  const credit = (rd('product-promo-video/turn2-assistant.md').match(/^Music: .*$/m) || [''])[0];
  if (!credit) throw new Error('music credit line not found in turn2-assistant.md');
  const promoPage = page({
    slug: 'product-promo-video', skill: 'product-promo-video', title: 'Promo video, for real',
    desc: 'A real run of the product promo video skill: one written brief becomes a 42-second keynote-style teaser ad for an open-source library, using real footage of the live site.',
    eyebrow: 'Example 4 of 4 &middot; Product promo video',
    h1: 'Promo video, for real. <span class="rest">One brief in, a 42-second teaser out.</span>',
    lead: 'The owner wrote a brief for Reveal, his open-source scroll-effects library. Claude played it back, wrote the script, and made the ad with real footage of the live site.',
    next: null, honest: 'This is a real run. Claude loaded the skill with nothing else, and its replies are shown word for word. The owner&rsquo;s messages were written by Bright about his own open-source library, Reveal. The ad was made by Claude following the skill, with real footage captured from the live site.',
    body: `
    <section class="block" id="chat"><div class="wrap">
      <p class="eyebrow">The conversation</p>
      <h2>A brief, an approval, one correction. <span class="rest">Here is every word.</span></h2>
      ${chat(pTurns, rd, 'Owner &middot; Bright, for Reveal')}
    </div></section>

    <section class="block" id="output"><div class="wrap">
      <p class="eyebrow">What came out</p>
      <h2>A 42-second teaser, with music. <span class="rest">Press play. Sound is off until you start it.</span></h2>
      <div class="video reveal">
        <video controls playsinline preload="metadata" poster="/examples/assets/promo/reveal-ad-poster.jpg" width="1280" height="720"><source src="/examples/assets/promo/reveal-ad-web.mp4" type="video/mp4">Your browser cannot play this video.</video>
      </div>
      <p class="small credit">${esc(credit)}</p>
      <div class="checks reveal">
        <p class="eyebrow">The skill checks its own work</p>
        <h3>15 stills before rendering</h3>
        <p>Before it renders the whole video, Claude lays out 15 stills from the timeline and checks them for text that is cut off, wrong numbers and clumsy timing. Then it checks again on the finished video.</p>
        <figure><img src="/examples/assets/promo/probe-sheet.jpg" width="1400" height="1313" alt="Contact sheet of 15 stills from the ad, checked before the full render"><figcaption>The 15-still check, before rendering</figcaption></figure>
        <figure><img src="/examples/assets/promo/final-sheet.jpg" width="1600" height="540" alt="Contact sheet of stills from the finished video"><figcaption>The same check on the finished video</figcaption></figure>
      </div>
    </div></section>`,
  });

  writeFileSync(join(outDir, 'product-promo-video.html'), promoPage);
  writeFileSync(join(outDir, 'brand-kit.html'), brandPage);
  writeFileSync(join(outDir, 'flyer.html'), flyerPage);
  writeFileSync(join(outDir, 'customer-reply.html'), replyPage);
  console.log('examples: brand-kit, flyer, customer-reply, product-promo-video + assets');
}
