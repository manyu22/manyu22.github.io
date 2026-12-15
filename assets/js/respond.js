/* End-of-post responses: emoji reactions, moderated comments, sharing. */
(function () {
  var root = document.getElementById('respond');
  if (!root) return;
  var api = (root.dataset.api || '').replace(/\/$/, '');
  var post = root.dataset.post, title = root.dataset.title, url = root.dataset.url;

  function store(get, key, val) {
    try { if (get) return JSON.parse(localStorage.getItem(key) || 'null'); localStorage.setItem(key, JSON.stringify(val)); } catch (e) { return null; }
  }
  var visitor = store(true, 'visitor');
  if (!visitor) { visitor = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); store(false, 'visitor', visitor); }

  function call(method, path, body) {
    var opt = { method: method, headers: {} };
    if (body) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    return fetch(api + path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || 'Something went wrong. Please try again.'); e.status = r.status; throw e; }
        return j;
      });
    });
  }

  /* ── Share ─────────────────────────────── */
  var native = root.querySelector('.share-native');
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    native.hidden = false;
    native.addEventListener('click', function () { navigator.share({ title: title, url: url }).catch(function () {}); });
  }
  var copy = root.querySelector('.copy-link');
  copy.addEventListener('click', function () {
    function done(ok) { copy.textContent = ok ? 'Link copied' : 'Copy failed'; setTimeout(function () { copy.textContent = 'Copy link'; }, 1800); }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); });
    else done(false);
  });

  if (!api) return; // no backend configured: sharing only

  /* ── Reactions ─────────────────────────── */
  var box = root.querySelector('.reactions'), btns = root.querySelectorAll('.react');
  var mineKey = 'reacted:' + post;
  function paint(d) {
    if (d.mine) store(false, mineKey, d.mine); else d.mine = store(true, mineKey) || [];
    btns.forEach(function (b) {
      var e = b.dataset.emoji, n = (d.counts && d.counts[e]) || 0, on = (d.mine || []).indexOf(e) > -1;
      b.querySelector('.n').textContent = n;
      b.classList.toggle('has', n > 0);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.title = b.querySelector('.react-name').textContent;
      b.setAttribute('aria-label', b.title + ', ' + n + (on ? ', selected' : ''));
    });
  }
  call('GET', '/reactions?post=' + encodeURIComponent(post))
    .then(function (d) { paint(d); box.hidden = false; })
    .catch(offline);
  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      var on = b.getAttribute('aria-pressed') !== 'true', n = b.querySelector('.n');
      // optimistic update
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      n.textContent = Math.max(0, (+n.textContent) + (on ? 1 : -1));
      b.classList.toggle('has', +n.textContent > 0);
      if (on) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
      call('POST', '/reactions', { post: post, emoji: b.dataset.emoji, visitor: visitor, on: on })
        .then(paint)
        .catch(function () {
          b.setAttribute('aria-pressed', on ? 'false' : 'true');
          n.textContent = Math.max(0, (+n.textContent) + (on ? -1 : 1));
        });
    });
  });

  /* ── Comments ──────────────────────────── */
  var wrap = root.querySelector('.comments'), list = root.querySelector('.comment-list'),
      empty = root.querySelector('.comments-empty'), count = root.querySelector('.comments-title .count');
  var pendingKey = 'pending:' + post;
  var fmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function item(c, pending) {
    var li = el('li', 'comment' + (pending ? ' pending' : ''));
    li.id = 'c-' + c.id;
    var head = el('div', 'c-head');
    head.appendChild(el('span', 'c-name', c.name));
    var t = el('time', 'c-date', fmt.format(new Date(c.created))); t.dateTime = c.created; head.appendChild(t);
    if (pending) head.appendChild(el('span', 'c-badge', 'Awaiting approval · only you can see this'));
    if (c.in_reply_to) head.appendChild(el('span', 'c-to', 'replying to ' + c.in_reply_to));
    li.appendChild(head);
    li.appendChild(el('p', 'c-body', c.body));
    if (c.reply) {
      var r = el('div', 'c-reply');
      r.appendChild(el('span', 'c-name', c.reply.name));
      r.appendChild(el('p', 'c-body', c.reply.body));
      li.appendChild(r);
    }
    return li;
  }
  function render(comments) {
    var pend = (store(true, pendingKey) || []).filter(function (p) { return !comments.some(function (c) { return c.id === p.id; }); });
    store(false, pendingKey, pend);
    list.textContent = '';
    comments.forEach(function (c) { list.appendChild(item(c)); });
    pend.forEach(function (c) { list.appendChild(item(c, true)); });
    count.textContent = comments.length ? comments.length : '';
    empty.hidden = comments.length + pend.length > 0;
    wrap.hidden = false;
  }
  var loaded = [];
  call('GET', '/comments?post=' + encodeURIComponent(post))
    .then(function (d) { loaded = d.comments || []; render(loaded); if (location.hash.indexOf('#c-') === 0 || location.hash === '#comments') { var t = document.querySelector(location.hash); if (t) t.scrollIntoView(); } })
    .catch(offline);

  var form = root.querySelector('.comment-form'), msg = root.querySelector('.form-msg'), submit = root.querySelector('.submit');
  var fName = document.getElementById('c-name'), fBody = document.getElementById('c-body'),
      fEmail = document.getElementById('c-email'), fHp = document.getElementById('c-website');
  var saved = store(true, 'commenter');
  if (saved) { fName.value = saved.name || ''; fEmail.value = saved.email || ''; }
  function say(text, kind) { msg.textContent = text; msg.className = 'form-msg ' + (kind || ''); msg.hidden = !text; }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var name = fName.value.trim(), body = fBody.value.trim(), email = fEmail.value.trim();
    if (!name) { say('Please add your name.', 'err'); fName.focus(); return; }
    if (!body) { say('Please write a comment.', 'err'); fBody.focus(); return; }
    if (email && !fEmail.checkValidity()) { say('That email address doesn’t look right. Leave it blank if you prefer.', 'err'); fEmail.focus(); return; }
    submit.disabled = true; submit.textContent = 'Posting…'; say('');
    call('POST', '/comments', { post: post, title: title, url: url, name: name, email: email, body: body, website: fHp.value, visitor: visitor })
      .then(function (d) {
        store(false, 'commenter', { name: name, email: email });
        var pend = store(true, pendingKey) || [];
        if (d.id) pend.push({ id: d.id, name: name, body: body, created: d.created || new Date().toISOString() });
        store(false, pendingKey, pend);
        fBody.value = '';
        render(loaded);
        say('Thanks, ' + name + '. Your comment will appear here once it’s approved.', 'ok');
      })
      .catch(function (e) { say(e.status ? e.message : 'Couldn’t reach the server. Check your connection and try again.', 'err'); })
      .then(function () { submit.disabled = false; submit.textContent = 'Post comment'; });
  });

  var wentOffline = false;
  function offline() {
    if (wentOffline) return; wentOffline = true;
    box.hidden = true; wrap.hidden = true;
    root.querySelector('.respond-offline').hidden = false;
  }
})();
