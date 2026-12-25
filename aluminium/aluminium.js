/* Aluminium pages (aluminium/*.html). Loaded at the end of the page, no network calls. */

/* On a phone the route strip scrolls sideways, so bring the step you are on into view. */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll('.pr-route a[aria-current="page"]'), function (a) {
    var strip = a.closest('ol'), gap = a.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    strip.scrollLeft += gap - (strip.clientWidth - a.offsetWidth) / 2;
  });
}());

/* Test yourself. The questions stand in the page as a plain list with openable answers.
   This turns the list into one question at a time, with buttons and a score. Nothing is stored. */
(function () {
  var card = document.querySelector('.al-quiz'), list = card && card.querySelector('.al-q-list');
  if (!list) return;

  var questions = Array.prototype.map.call(list.children, function (li) {
    return {
      text: li.querySelector('.al-q-text').textContent,
      options: Array.prototype.map.call(li.querySelectorAll('.al-q-opts li'), function (o) {
        return { text: o.textContent, right: o.hasAttribute('data-ok') };
      }),
      why: li.querySelector('.al-q-why'),
      where: li.querySelector('.al-q-where')
    };
  });
  var onward = document.querySelector('.pr-next a:last-child'); // the next step, for the end of the quiz
  var order, at, right, missed;

  function make(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  var play = make('div', 'al-q-play');
  var steps = make('ol', 'al-q-steps');
  steps.setAttribute('aria-hidden', 'true'); // the same is said in words beside it
  var count = make('p', 'al-q-count');
  var head = make('div', 'al-q-head');
  head.append(steps, count);
  var ask = make('p', 'al-q-text');
  ask.id = 'al-q-now';
  ask.tabIndex = -1;
  var opts = make('div', 'al-q-btns');
  opts.setAttribute('role', 'group');
  opts.setAttribute('aria-labelledby', 'al-q-now');
  var said = make('div', 'al-q-said');
  said.setAttribute('aria-live', 'polite');
  var bar = make('div', 'al-q-bar');
  var next = make('button', 'al-q-next');
  next.type = 'button';
  bar.append(next);
  play.append(head, ask, opts, said, bar);
  questions.forEach(function () { steps.append(make('li')); });

  function show() {
    var q = order[at];
    count.textContent = 'Question ' + (at + 1) + ' of ' + order.length;
    steps.children[at].className = 'now';
    ask.textContent = q.text;
    opts.replaceChildren();
    said.replaceChildren();
    bar.hidden = true;
    opts.hidden = false;
    shuffle(q.options.slice()).forEach(function (o) {
      var b = make('button');
      b.type = 'button';
      b.append(make('span', 'al-q-mark'), make('span', '', o.text));
      b.addEventListener('click', function () { answer(q, o, b); });
      o.button = b;
      opts.append(b);
    });
  }

  function answer(q, o, b) {
    if (!bar.hidden) return; // already answered
    q.options.forEach(function (x) {
      x.button.disabled = true;
      if (x.right) sign(x.button, 'ok', '✓', 'right answer');
    });
    if (o.right) right++;
    else {
      missed.push(q);
      sign(b, 'no', '✕', 'your answer');
    }
    steps.children[at].className = o.right ? 'ok' : 'no';
    var p = make('p');
    p.append(make('b', o.right ? 'ok' : 'no', o.right ? 'Right.' : 'Not quite.'), ' ', q.why.cloneNode(true), ' ', q.where.cloneNode(true));
    said.append(p);
    next.textContent = at + 1 < order.length ? 'Next question' : 'See your score';
    bar.hidden = false;
    next.focus({ preventScroll: true });
    if (play.getBoundingClientRect().bottom > window.innerHeight) bar.scrollIntoView({ block: 'nearest' });
  }
  function sign(b, cls, mark, words) {
    b.classList.add(cls);
    b.firstChild.textContent = mark;
    b.append(make('span', 'al-q-sr', ' (' + words + ')'));
  }

  function end() {
    var n = order.length;
    count.textContent = 'Done';
    ask.textContent = 'You got ' + right + ' of ' + n + ' right.';
    opts.replaceChildren();
    opts.hidden = true;
    said.replaceChildren();
    if (!missed.length) said.append(make('p', '', 'Every single one. You know this page.'));
    else {
      said.append(make('p', '', missed.length === 1 ? 'This one is worth another look:' : 'These are worth another look:'));
      var l = make('ul');
      missed.forEach(function (q) {
        var li = make('li', '', q.text + ' ');
        li.append(q.where.cloneNode(true));
        l.append(li);
      });
      said.append(l);
    }
    next.textContent = 'Try again';
    if (onward) {
      var a = make('a', 'al-q-on', 'Next page: ' + onward.textContent);
      a.href = onward.getAttribute('href');
      bar.append(a);
    }
  }

  function start(again) {
    order = again ? shuffle(questions.slice()) : questions;
    at = right = 0;
    missed = [];
    Array.prototype.forEach.call(steps.children, function (li) { li.className = ''; });
    bar.replaceChildren(next);
    show();
  }

  next.addEventListener('click', function () {
    if (at >= order.length) start(true);
    else if (++at < order.length) show();
    else end();
    ask.focus({ preventScroll: true });
    if (play.getBoundingClientRect().top < 0) card.scrollIntoView({ block: 'start' });
  });

  list.classList.add('al-q-plain');
  card.append(play);
  start(false);
}());
