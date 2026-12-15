// Manuscript summariser (manuscript.html).
// Reads a PDF, Word (.docx) or text file on this computer and summarises it with sentences taken
// from that file only: no AI model, nothing guessed, nothing uploaded (the page blocks network calls).
// Part 1 is plain functions, so tests/manuscript.test.js can check them in Node. Part 2 runs the page.
(function () {
  'use strict';

  /* ======================================================================
     PART 1: analysis (no browser needed)
     ====================================================================== */

  // Section headings we recognise, after any numbering ("2.", "II.", "A.") is removed.
  // 'end' sections (references, acknowledgements...) are skipped.
  var SECTIONS = [
    ['end', /^(references?|bibliography|literature cited|acknowledge?ments?|appendi(x|ces)( [a-z0-9]+)?|supplementary (materials?|data|information)|supporting information|author contributions?|credit authorship contribution statement|declaration of (competing interests?|interests?)|conflicts? of interests?|competing interests?|funding( sources?)?|data availability( statement)?|nomenclature|abbreviations)$/],
    ['abstract', /^(abstract|summary|highlights|graphical abstract)$/],
    ['intro', /^(introduction|background|motivation|literature review|related work|state of the art|theoretical background|theory|problem statement)$/],
    ['methods', /^(materials? and methods?|methods? and materials?|methods?|methodology|experimental|experimental (procedures?|methods?|details|setup|set-up|work|section|techniques?)|experiments?|materials?|models?|modell?ing( approach)?|numerical (models?|methods?|procedures?|simulations?)|simulations?( (details|setup|methods?|procedures?))?|computational (details|methods?)|approach|study design|data and methods?|case study|research design)$/],
    ['results', /^((experimental |simulation |numerical )?results( and discussions?)?|findings)$/],
    ['discussion', /^(discussions?|general discussion)$/],
    ['conclusion', /^(conclusions?|concluding remarks|summary and conclusions?|conclusions? and (outlook|future work|perspectives?|recommendations?))$/],
    ['limits', /^(limitations?( of (the|this) (study|work|research))?|study limitations)$/],
    ['future', /^(future (work|research|directions?|perspectives?|scope)|outlook|perspectives?|recommendations?( for future (work|research))?)$/]
  ];
  var SECTION_NAMES = { abstract: 'Abstract', intro: 'Introduction', methods: 'Methods', results: 'Results', discussion: 'Discussion', conclusion: 'Conclusions', limits: 'Limitations', future: 'Future work' };

  function headingOf(t) {
    if (!t || t.length > 80) return null;
    if (/[.,;]$/.test(t) && !/^\d/.test(t)) return null;            // "...methods." is the end of a sentence, not a heading
    var core = t.replace(/^#+\s*/, '').replace(/^(?:(?:\d+(?:\.\d+)*|[IVX]+|[A-H])[.)]?\s+)/, '').replace(/[\s:.]+$/, '');
    if (!/^[A-Z]/.test(core)) return null;
    core = core.toLowerCase().replace(/\s+/g, ' ');
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i][1].test(core)) return SECTIONS[i][0];
    return null;
  }

  // Words that end in a full stop without ending the sentence ("et al.", "Fig. 3", "e.g.").
  var ABBR = new Set('al fig figs eq eqs ref refs no nos vol vs approx ca cf e.g i.e tab sect sec ch dr prof mr ms mrs st wt resp inc ltd co corp jr sr incl esp pp ed eds viz'.split(' '));

  function splitSentences(text) {
    var out = [], start = 0, m;
    var re = /[.!?](?:\[[\d,\s–-]+\])?["'”’)\]]*\s+(?=["'“‘(\[]?[A-Z0-9])/g;   // also "problems.[1–6] Precise"
    while ((m = re.exec(text))) {
      if (text[m.index] === '.') {
        var word = (text.slice(start, m.index).match(/(\S+)$/) || ['', ''])[1].replace(/^[("'\[]+/, '').toLowerCase();
        if (ABBR.has(word)) continue;
      }
      var end = m.index + m[0].replace(/\s+$/, '').length;
      out.push({ s: text.slice(start, end).trim(), start: start });
      start = m.index + m[0].length;
    }
    if (start < text.length) out.push({ s: text.slice(start).trim(), start: start });
    return out.filter(function (x) { return x.s; });
  }

  // Lines that are not part of the manuscript's own sentences.
  var JUNK = /@|https?:|www\.|\bdoi\b|©|copyright|all rights reserved|creative commons|licen[cs]ed under|received:? |accepted:? |available online|corresponding author|e-?mail|orcid|\bissn\b|\bvol\.\s*\d/i;
  var AFFILIATION = /\b(universit\w*|department|institute|faculty|school of|laborator(?:y|ies)|college|centre for|center for|gmbh)\b/i;
  function usable(s, sec) {
    var words = s.split(/\s+/).length;
    if (words < 8 || words > 70) return false;
    if (!/[.!?](?:\[[\d,\s–-]+\])?["'”’)\]]*$/.test(s)) return false;                         // cut off: not a whole sentence
    if (JUNK.test(s) || (sec === 'front' && AFFILIATION.test(s))) return false;
    if (/^(?:fig(?:ure)?s?|table|tab)\.?\s*\d/i.test(s)) return false;     // figure and table captions
    if (/^[a-z]/.test(s) && !/^(?:e\.g|i\.e|pH)\b/.test(s)) return false;   // a broken-off fragment
    var letters = (s.match(/[A-Za-zÀ-ÿα-ωΑ-Ω]/g) || []).length;
    return letters / s.length >= 0.55;                                     // tables, equations
  }

  // Plainer words. Only swaps that keep the meaning; citation marks and figure pointers are dropped.
  var PLAIN = [
    [/^\(?(?:\d{1,2}|[ivx]{1,4}|[a-h])\)\s+(\S)/, function (m, c) { return c.toUpperCase(); }],      // list marks: "(3) to achieve"
    [/◦/g, '°'],
    [/\s*\[\s*\d+(?:\s*[,–-]\s*\d+)*\s*\]/g, ''],                                                   // [12], [3–5], [ 15 ]
    [/\s*\((?:[A-Z][A-Za-z'’-]+(?: et al\.)?(?: (?:and|&) [A-Z][A-Za-z'’-]+)?,? (?:19|20)\d\d[a-z]?(?:[;,]\s*)?)+\)/g, ''], // (Smith et al., 2019; Lee, 2020)
    [/\s*\((?:see )?(?:Figs?|Figures?|Tables?|Tab|Eqs?|Equations?|Sections?|Sect|Supplementary)\.?\s*(?:[^()]|\([^()]{0,4}\)){0,30}\)/gi, ''], // (Fig. 3a), (Fig. 9(c))
    [/\butili[sz](e|es|ed|ing)\b/gi, function (m, e) { return fit(m, { e: 'use', es: 'uses', ed: 'used', ing: 'using' }[e.toLowerCase()]); }],
    [/\butili[sz]ation\b/gi, 'use'],
    [/\bin order to\b/gi, 'to'],
    [/\bprior to\b/gi, 'before'],
    [/\bapproximately\b/gi, 'about'],
    [/\bdemonstrat(e|es|ed|ing)\b/gi, function (m, e) { return fit(m, { e: 'show', es: 'shows', ed: 'showed', ing: 'showing' }[e.toLowerCase()]); }],
    [/\bexhibit(s|ed|ing)?\b/gi, function (m, e) { return fit(m, { '': 'show', s: 'shows', ed: 'showed', ing: 'showing' }[(e || '').toLowerCase()]); }],
    [/\bnumerous\b/gi, 'many'],
    [/\ba large number of\b/gi, 'many'],
    [/\bcommenc(e|es|ed|ing)\b/gi, function (m, e) { return fit(m, { e: 'start', es: 'starts', ed: 'started', ing: 'starting' }[e.toLowerCase()]); }],
    [/\bdue to the fact that\b/gi, 'because'],
    [/\bin the present (study|work|paper)\b/gi, 'in this $1'],
    [/^(Furthermore|Moreover|Additionally),/, 'Also,'],
    [/\belucidat(e|es|ed|ing)\b/gi, function (m, e) { return fit(m, { e: 'explain', es: 'explains', ed: 'explained', ing: 'explaining' }[e.toLowerCase()]); }],
    [/\s+([,.;:])/g, '$1'],
    [/\(\s*\)/g, ''],
    [/\s{2,}/g, ' ']
  ];
  function fit(original, word) { return /^[A-Z]/.test(original) ? word[0].toUpperCase() + word.slice(1) : word; }
  function plain(s) {
    var cap = /^(?:\(?\w{1,4}\)\s*)?[A-Z]/.test(s);
    PLAIN.forEach(function (p) { s = s.replace(p[0], p[1]); });
    s = s.trim();
    return cap ? s.charAt(0).toUpperCase() + s.slice(1) : s;   // "In order to" -> "To"
  }

  // What each part of the summary looks for. sec: how much each section counts; cue: wording that fits.
  var NUMBER = /\d+(?:\.\d+)?\s*(?:%|°\s?C|K\b|MPa|GPa|HV|HRC|HB|µm|μm|nm|mm|J\b|kJ|wt|at\.?\s?%|times|fold)/g;
  // A measured value with its unit, for the key numbers (no groups: the page uses it to bold the numbers).
  var KEYNUM = /(?:\d+(?:[.,]\d+)?\s?×\s?10\s?[−–-]?\s?\d+|\d+(?:[.,]\d+)?(?:\s?[–-]\s?\d+(?:[.,]\d+)?)?)\s?(?:%|[°◦]\s?[CF]?|K\b|[kMG]?Pa\b|HV\d*|HRC|HB\b|[µμnmck]m\b|[kM]?J\b|wt\.?\s?%|wt pct|pct|at\.?\s?%|ppm|times\b|fold\b|rpm\b|k?Hz\b|[mk]?g\b|t\b|m?L\b|min\b|h\b|s\b|ms\b|m?A\b|k?V\b|[kM]?W\b|m?T\b|mm\/s|m\/s)/g;
  var WEAK = /\b(limitations?|limited (?:by|to|number|sample|data|to a)|drawbacks?|weakness(?:es)?|shortcomings?|caveats?|(?:did|does|do|could|can) not (?:consider|account|include|capture|address|measure|investigate|explain|predict|reproduce|resolve)|not (?:considered|included|investigated|accounted|addressed|captured|measured|studied|examined)|neglect\w*|beyond the scope|outside the scope|simplif\w* assumptions?|assum(?:e|ed|es|ing|ptions?)|uncertaint(?:y|ies)|restricted to|only (?:one|two|three|a single|a few|a limited)|small sample|with caution|cannot be generali[sz]ed)\b/gi;
  var FUTURE = /\b(future (?:work|research|studies|study|investigations?|experiments?|efforts?|directions?|developments?)|further (?:work|research|studies|study|investigations?|experiments?|analysis|validation|development|optimi[sz]ation|improvement|testing|characteri[sz]ation)|(?:should|could|will|would|need to|needs to|must) be (?:further )?(?:investigated|explored|studied|examined|extended|addressed|considered|validated|verified|tested|clarified|quantified)|remains? (?:to be|unclear|open|unknown)|open questions?|next steps?|outlook)\b/gi;
  var THEMES = [
    { key: 'problem', n: 2, early: true,
      title: 'What problem does it try to solve?',
      say: 'First: what problem does this manuscript try to solve?',
      none: 'I could not find a clear statement of the problem or aim in the manuscript.',
      sec: { abstract: 1.4, front: 1, intro: 1.3 },
      cue: /\b(aims?|aimed|objectives?|purposes?|goals?|motivat\w*|this (?:study|work|paper|research|article|thesis|investigation|project)|(?:we|here we|authors?) (?:investigate|study|examine|explore|propose|present|address|report|develop|evaluate|analy[sz]e|aim|seek)|problems?|challeng\w*|gaps?|lack\w*|little is known|remains? (?:unclear|unknown|poorly understood|challenging|an open question)|not (?:yet |well |fully )?(?:understood|known|clear|explored)|limited (?:understanding|knowledge|information|data|studies)|(?:need|needs|needed) (?:for|to)|questions?|hypothes\w*)\b/gi },
    { key: 'method', n: 3,
      title: 'How was it planned and done?',
      say: 'Next: how was the work planned and done?',
      none: 'I could not find a description of the method in the manuscript.',
      sec: { methods: 1.5, abstract: 1, front: 0.8, results: 0.4 },
      cue: /\b(?:(?:were|was|are|is|been) (?:used|employed|applied|prepared|produced|manufactured|fabricated|synthesi[sz]ed|melted|cast|forged|rolled|annealed|quenched|tempered|aged|heat[- ]treated|welded|machined|polished|etched|measured|recorded|monitored|performed|carried out|conducted|analy[sz]ed|characteri[sz]ed|examined|observed|tested|evaluated|determined|calculated|computed|simulated|modell?ed|estimated|collected|sampled|investigated)|using|by means of|(?:we|authors) (?:used|use|employed|performed|developed|built|measured|conducted|applied|designed|carried out|combined|simulated|modell?ed|prepared)|experiment\w*|specimens?|samples?|simulations?|models?|modell?ing|methods?|methodology|procedures?|techniques?|approach|set-?up|apparatus|microscop\w*|SEM|TEM|XRD|EBSD|EDS|DSC|dilatometr\w*|tensile|hardness tests?|finite element|FEM|CFD|Thermo-?Calc|CALPHAD|DFT|surveys?|interviews?|datasets?)\b/gi },
    { key: 'why', n: 2,
      title: 'Why was it done this way?',
      say: 'Why was it done this way?',
      none: 'The manuscript does not clearly explain why this approach was chosen.',
      sec: { methods: 1.4, intro: 1, abstract: 0.8, front: 0.6, discussion: 0.8 },
      cue: /\b(because|since(?! (?:19|20)\d\d)|in order to|so that|so as to|to (?:avoid|ensure|minimi[sz]e|reduce|eliminate|prevent|allow|enable|isolate|capture|validate|account for|compare|mimic|reproduce)|allow(?:s|ed|ing)?|enabl(?:e|es|ed|ing)|(?:was|were|is|are) (?:chosen|selected|preferred)|chose|choice|advantages?|benefits?|suitable|appropriate|necessary|rationale|reasons?|motivated by)\b/gi },
    { key: 'results', n: 3, bonus: NUMBER,
      title: 'What did they find?',
      say: 'What were the results?',
      none: 'I could not find stated results in the manuscript.',
      sec: { results: 1.5, discussion: 1.1, abstract: 1, front: 0.8, conclusion: 0.6 },
      cue: /\b(show(?:s|ed|n)?|found|find(?:s|ings)?|reveal(?:s|ed)?|indicat(?:e|es|ed)|demonstrat(?:e|es|ed)|observ(?:e|ed)|exhibit(?:s|ed)?|result(?:s|ed)? in|increas(?:e|es|ed|ing)|decreas(?:e|es|ed|ing)|reduc(?:e|es|ed|tion)|improv(?:e|es|ed|ement)|higher|lower|greater|smaller|maximum|minimum|significant(?:ly)?|achiev(?:e|ed)|reach(?:ed|es)?|led to|leads to|compared|than|up to|agree(?:s|d|ment)?|consistent|confirm(?:s|ed)?)\b/gi },
    { key: 'limits', n: 2, weak: WEAK,
      title: 'Limitations and future scope',
      say: 'What are the limitations, and the future scope?',
      none: 'The manuscript does not state any limitations or future scope.',
      sec: { limits: 2, future: 1.5, discussion: 1.1, conclusion: 1.1, results: 0.6, methods: 0.6 },
      cue: FUTURE },
    { key: 'conclusion', n: 2, late: true, ownSection: 'conclusion',
      title: 'Conclusions',
      say: 'What does the manuscript conclude?',
      none: 'I could not find stated conclusions in the manuscript.',
      sec: { conclusion: 2, abstract: 1, front: 0.8, discussion: 0.8, results: 0.5 },
      cue: /\b((?:in )?conclusions?|conclude[sd]?|in summary|to summari[sz]e|overall|taken together|(?:these|the|our|present) (?:results|findings|data|observations|study|work) (?:suggest|indicate|show|demonstrate|confirm|imply|reveal|prove)|this (?:study|work|paper|research) (?:shows|demonstrates|confirms|provides|reveals|suggests|establishes|highlights)|implications?|(?:can|could) be (?:used|applied)|key (?:finding|result)s?)\b/gi },
    { key: 'next', n: 2,
      title: 'Ideas to continue this work',
      say: 'And finally: ideas to continue this work, as suggested in the manuscript.',
      none: 'The manuscript does not suggest any next steps.',
      sec: { future: 2, conclusion: 1.5, limits: 1.5, discussion: 1, abstract: 0.6, results: 0.5, methods: 0 },  // "can be used for" in methods is not a next step
      cue: /\b(future (?:work|research|studies|study|investigations?|directions?|developments?)|further (?:work|research|studies|study|investigations?|development|optimi[sz]ation|improvement)|next steps?|(?:could|can|may|might|should|will|would) (?:also |further |potentially )?be (?:extended|applied|expanded|explored|adapted|transferred|combined|used|implemented|scaled|integrated|generali[sz]ed)|(?:we|authors) (?:plan|intend|will|aim|hope) to|recommend(?:s|ed|ations?)?|(?:potential|possible|promising) (?:applications?|extensions?|uses?|routes?|candidates?|alternatives?)|opens? (?:up )?(?:new |the )?(?:possibilit\w*|avenues?|opportunit\w*|way)|paves? the way|outlook)\b/gi }
  ];
  // Picking order: the narrow parts choose first, so a "future work" sentence lands under next steps.
  var PICK_ORDER = ['problem', 'method', 'why', 'next', 'limits', 'results', 'conclusion'];

  var STOP = new Set(('a an the and or but if then than that this these those there their they them it its is are was were be been being of in on at to from by for with as into onto over under between among within without about above below after before during through per via we our us you your not no nor so such also can could may might will would shall should must do does did done have has had having which who whom whose what when where why how all any both each few more most other some same only own very just one two three using used use based study paper work results result data however thus therefore while whereas either neither found shown show shows showed et al fig figure table').split(' '));
  function contentWords(s) {
    return (s.toLowerCase().match(/[a-zα-ω][a-zα-ω0-9-]{2,}/g) || []).filter(function (w) { return !STOP.has(w); });
  }
  function count(re, s) { return re ? (s.match(re) || []).length : 0; }
  // Text with line breaks joined the way paragraphs are rebuilt ("solidi-\nfication" -> "solidification").
  function flatText(s) { return s.replace(/([a-z])-\n(?=[a-z])/g, '$1').replace(/\s+/g, ' '); }

  function scoreFor(th, s) {
    var hits = count(th.cue, s.orig) + 2 * count(th.weak, s.orig) + count(th.bonus, s.orig);
    if (!hits && s.sec !== th.ownSection) return 0;
    var w = th.sec[s.sec] != null ? th.sec[s.sec] : (s.sec === 'body' ? 0.8 : 0.25);
    if (th.early && s.sec === 'abstract') w *= 1.2 - 0.4 * s.rel;   // the aim comes early in an abstract...
    if (th.late && s.sec === 'abstract') w *= 0.8 + 0.4 * s.rel;    // ...and the conclusion late
    var n = s.orig.split(/\s+/).length;
    return w * (1 + Math.min(hits, 4)) * (0.5 + 0.5 * s.sal) * (n <= 35 ? 1 : n <= 50 ? 0.7 : 0.4);
  }

  function overlap(a, b) {
    var A = new Set(a.words), B = new Set(b.words), same = 0;
    A.forEach(function (w) { if (B.has(w)) same++; });
    return same / Math.max(1, A.size + B.size - same);
  }

  // src: { lines: [{ t, page, heading, title }], title, pages, fileName }
  function analyse(src) {
    var sec = 'front', found = {}, chunks = [], chunk = null, keywords = '', caption = 0;
    src.lines.forEach(function (ln, li) {
      var t = (ln.t || '').replace(/\s+/g, ' ').trim();
      if (!t || ln.title) { chunk = null; return; }
      var kw = t.match(/^(?:key ?words?|index terms)\s*[:.—–-]\s*(.+)$/i);
      if (kw) { keywords = kw[1]; chunk = null; return; }
      var h = headingOf(t);
      if (h) { sec = h; found[h] = true; chunk = null; return; }
      var inline = t.match(/^(?:abstract|summary)\s*[:.—–-]\s*(.{20,})$/i) || t.match(/^(?:ABSTRACT|SUMMARY)\s+(.{20,})$/);
      if (inline) { sec = 'abstract'; found.abstract = true; chunk = null; t = inline[1]; }
      if (sec === 'end') return;
      // Lines left out also end the paragraph, so text on either side is never glued into one "sentence".
      if (ln.heading) { chunk = null; return; }                                     // other Word headings
      var words = t.split(' ').length, open = !/[.!?:;,]$/.test(t);
      if (open && words < 4 && t.length < 25) { chunk = null; return; }             // labels, names, stray numbers
      if (open && /^\d+(?:\.\d+)+\.?\s+\S/.test(t) && words < 15) { chunk = null; return; } // "3.2 Hardness"
      // "4. Application to slab casting", "B. Applying the framework" (not a numbered list item: those run on in lowercase)
      var next = (src.lines[li + 1] || {}).t || '';
      if (open && /^(?:\d+\.?|[IVX]+\.|[A-H]\.)\s+[A-Z]/.test(t) && words <= 9 && !/^\s*[a-z]/.test(next)) {
        if (/^(front|abstract|intro)$/.test(sec)) sec = 'body';                  // the introduction has ended
        chunk = null; return;
      }
      // Figure and table captions, up to the line that ends their last sentence ("Figure 3 shows..." is body text).
      if (/^(?:[Ff]ig(?:ure)?s?|FIG(?:URE)?S?|[Tt]ab(?:le)?|TABLE)\.?\s*\d+[a-z]?(?:\s*[.:|—–]|\s+[A-Z])/.test(t)) { caption = 8; chunk = null; }
      if (caption) {
        caption = /[.!?]$/.test(t) && !/^\S+\.?\s*\d+[a-z]?\s*[.:|]$/i.test(t) ? 0 : caption - 1;
        return;
      }
      if (open && (t.match(/\d/g) || []).length / t.length > 0.3) { chunk = null; return; } // table rows
      if (!chunk) { chunk = { sec: sec, text: '', marks: [] }; chunks.push(chunk); }
      if (/[a-z]-$/.test(chunk.text) && /^[a-z]/.test(t)) chunk.text = chunk.text.slice(0, -1); // re-join "solidi- fication"
      else if (chunk.text) chunk.text += ' ';
      if (ln.page != null && (!chunk.marks.length || chunk.marks[chunk.marks.length - 1][1] !== ln.page)) chunk.marks.push([chunk.text.length, ln.page]);
      chunk.text += t;
    });

    // Safety net: a sentence is used only if it appears word for word in the file's text as read.
    var raw = flatText(src.lines.map(function (l) { return (l.t || '').trim(); }).filter(Boolean).join('\n'));
    var sents = [];
    chunks.forEach(function (c) {
      splitSentences(c.text).forEach(function (x) {
        if (!usable(x.s, c.sec) || raw.indexOf(flatText(x.s)) < 0) return;
        var page = null;
        c.marks.forEach(function (m) { if (m[0] <= x.start || page == null) page = m[1]; });
        sents.push({ i: sents.length, orig: x.s, sec: c.sec, page: page });
      });
    });

    // No headings at all: guess by position (opening = introduction, closing = conclusion).
    var noHeadings = !Object.keys(found).length;
    if (noHeadings) sents.forEach(function (s) {
      var p = s.i / Math.max(1, sents.length);
      s.sec = p < 0.15 ? 'intro' : p >= 0.8 ? 'conclusion' : 'body';
    });

    // How central each sentence is: does it use the words the manuscript uses most?
    var tf = {}, perSec = {}, maxTf = 1, maxSal = 0;
    sents.forEach(function (s) {
      s.words = contentWords(s.orig);
      s.words.forEach(function (w) { tf[w] = (tf[w] || 0) + 1; if (tf[w] > maxTf) maxTf = tf[w]; });
      perSec[s.sec] = (perSec[s.sec] || 0) + 1;
    });
    var seen = {};
    sents.forEach(function (s) {
      var u = Array.from(new Set(s.words));
      s.sal = u.length ? u.reduce(function (a, w) { return a + tf[w] / maxTf; }, 0) / Math.sqrt(u.length) : 0;
      if (s.sal > maxSal) maxSal = s.sal;
      seen[s.sec] = (seen[s.sec] || 0) + 1;
      s.rel = (seen[s.sec] - 1) / Math.max(1, perSec[s.sec] - 1);
    });
    sents.forEach(function (s) { s.sal = maxSal ? s.sal / maxSal : 0; });

    var used = [];
    // The best-scoring sentences down to cut x the top score, skipping any already used (or nearly the same), in reading order.
    function take(ranked, n, cut) {
      var chosen = [];
      for (var k = 0; k < ranked.length && chosen.length < n; k++) {
        if (ranked[k].score < ranked[0].score * cut) break;                                   // far weaker than the best: leave it out
        var s = ranked[k].s;
        if (used.some(function (u) { return u === s || overlap(u, s) > 0.6; })) continue;   // no repeats
        used.push(s);
        chosen.push({ orig: s.orig, plain: plain(s.orig), page: s.page, score: ranked[k].score, i: s.i });
      }
      return chosen.sort(function (a, b) { return a.i - b.i; });
    }
    function rank(score) {
      return sents.map(function (s) { return { s: s, score: score(s) }; })
        .filter(function (x) { return x.score > 0; })
        .sort(function (a, b) { return b.score - a.score; });
    }
    var themes = {}, more = {}, ranks = {};
    PICK_ORDER.forEach(function (key) {
      var th = THEMES.filter(function (x) { return x.key === key; })[0];
      ranks[key] = rank(function (s) { return scoreFor(th, s); });
      themes[key] = take(ranks[key], th.n, 0.3);
    });

    // Sentences that give measured values, mostly from the results (set-up values in the methods are left out).
    var results = THEMES.filter(function (x) { return x.key === 'results'; })[0];
    var keyNumbers = take(rank(function (s) {
      var w = { results: 1.5, discussion: 1.2, conclusion: 1.2, abstract: 1.2, body: 1, front: 0.5 }[s.sec] || 0;
      return w * Math.min(count(KEYNUM, s.orig), 4) * (count(results.cue, s.orig) ? 1.5 : 1);
    }), 5, 0);
    PICK_ORDER.forEach(function (key) { more[key] = take(ranks[key], 4, 0.15); });   // "Show more": the next best
    var nutshell = ['problem', 'method', 'results', 'conclusion'].map(function (k) {
      return themes[k].slice().sort(function (a, b) { return b.score - a.score; })[0];
    }).filter(Boolean);

    var text = chunks.map(function (c) { return c.text; }).join(' ');
    var words = text ? text.split(/\s+/).length : 0;
    var secs = Object.keys(SECTION_NAMES).filter(function (k) { return found[k]; }).map(function (k) { return SECTION_NAMES[k]; });
    var facts = [src.pages ? src.pages + (src.pages === 1 ? ' page' : ' pages') : '', words.toLocaleString('en') + ' words',
      secs.length ? 'sections found: ' + secs.join(', ') : 'no section headings found'].filter(Boolean).join(' · ');
    var name = (src.fileName || '').replace(/\.[^.]+$/, ''), title = (src.title || '').replace(/\s+/g, ' ').trim();
    var realWords = function (s) { return (s.match(/[A-Za-z]{3,}/g) || []).length; };
    if (realWords(title) < 4 && realWords(name) >= 4) title = name;   // a scanned paper's title is often garbled
    title = title || name || 'Manuscript';
    // Short forms the manuscript defines and the summary uses.
    var shown = used.map(function (s) { return s.orig; }).join(' ');
    var abbrevs = abbreviations(text).filter(function (a) {
      return new RegExp('(^|[^A-Za-z0-9])' + a.short.replace(/[-]/g, '\\-') + '(?![A-Za-z0-9])').test(shown);
    }).sort(function (a, b) { return a.short.localeCompare(b.short); }).slice(0, 30);
    return { title: title, fileName: src.fileName || '', keywords: keywords, words: words, facts: facts, noHeadings: noHeadings,
      themes: themes, more: more, keyNumbers: keyNumbers, abbrevs: abbrevs, nutshell: nutshell, text: text, sentenceCount: sents.length };
  }

  // "submerged entry nozzle (SEN)": a short form in brackets right after its long form, found with Schwartz and
  // Hearst's rule (each letter of the short form in order, the first one starting a word). Only what the text defines.
  function abbreviations(text) {
    var out = [], seen = {}, re = /\(([A-Za-z][A-Za-z0-9-]{1,9})\)/g, m;
    while ((m = re.exec(text))) {
      var sf = m[1];
      if ((sf.match(/[A-Z]/g) || []).length < 2 || seen[sf]) continue;
      var n = Math.min(sf.length + 5, sf.length * 2);
      var cand = text.slice(Math.max(0, m.index - 200), m.index).trim().split(/\s+/).slice(-n).join(' ');
      cand = cand.split(/[.;:!?()\[\]]\s*/).pop();                               // only the words in the same clause
      var lf = longForm(sf, cand);
      if (lf && lf.length > sf.length + 2 && lf.indexOf(sf) < 0) { seen[sf] = true; out.push({ short: sf, long: lf }); }
    }
    return out;
  }
  function longForm(sf, lf) {
    var l = lf.length - 1;
    for (var s = sf.length - 1; s >= 0; s--) {
      var c = sf[s].toLowerCase();
      if (!/[a-z0-9]/.test(c)) continue;
      while (l >= 0 && (lf[l].toLowerCase() !== c || (s === 0 && l > 0 && /[A-Za-z0-9]/.test(lf[l - 1])))) l--;
      if (l < 0) return null;
      l--;
    }
    return lf.slice(lf.lastIndexOf(' ', l) + 1);
  }

  /* ---------- the audio script, the report ---------- */
  function podcastScript(r) {
    var parts = ['Hello, and welcome. This is a short audio summary of the manuscript titled: ' + r.title.replace(/[.\s]+$/, '') + '.',
      'Everything you will hear is taken from the manuscript itself.'];
    THEMES.forEach(function (th) {
      var items = r.themes[th.key];
      parts.push(th.say, items.length ? items.map(function (x) { return x.plain; }).join(' ') : th.none);
    });
    parts.push('That is the end of this summary. Thanks for listening.');
    return parts;
  }

  // Spell out symbols so the voice reads them properly.
  var SPEAK = [
    [/\bwt\.?\s?%/gi, ' weight percent'], [/\bat\.?\s?%/g, ' atomic percent'], [/%/g, ' percent'],
    [/°\s?C\b/g, ' degrees Celsius'], [/°\s?F\b/g, ' degrees Fahrenheit'], [/°/g, ' degrees'],
    [/±/g, ' plus or minus '], [/[~≈]/g, ' about '], [/×/g, ' times '], [/≤/g, ' at most '], [/≥/g, ' at least '],
    [/</g, ' less than '], [/>/g, ' more than '], [/[µμ]m\b/g, ' micrometres'], [/\bnm\b/g, ' nanometres'], [/\bmm\b/g, ' millimetres'],
    [/\bMPa\b/g, ' megapascals'], [/\bGPa\b/g, ' gigapascals'], [/\be\.g\./gi, 'for example'], [/\bi\.e\./gi, 'that is'],
    [/\bet al\./g, 'and colleagues'], [/\bvs\.?(?=\s)/g, 'versus'], [/[–—]/g, ', '],
    [/α/g, 'alpha'], [/β/g, 'beta'], [/γ/g, 'gamma'], [/[δΔ]/g, 'delta'], [/ε/g, 'epsilon'], [/θ/g, 'theta'], [/λ/g, 'lambda'],
    [/σ/g, 'sigma'], [/τ/g, 'tau'], [/ω/g, 'omega'], [/μ/g, 'mu'],
    [/[₀-₉]/g, function (c) { return String(c.charCodeAt(0) - 0x2080); }], [/\s{2,}/g, ' ']
  ];
  function speakable(s) {
    SPEAK.forEach(function (p) { s = s.replace(p[0], p[1]); });
    return s.trim();
  }

  var NOTE = 'How this summary was made: every point is a sentence taken from the manuscript (page shown), with citation marks removed and a few words made plainer, such as "utilise" to "use". Nothing is added from anywhere else, so where the manuscript does not say something, the summary says so instead of guessing. Sentences are picked by their wording and section, not by an AI, so check anything important against the manuscript.';

  var KEY_TITLE = 'Key numbers', ABBR_TITLE = 'Abbreviations, as the manuscript defines them';
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function reportHtml(r, date) {
    function li(it) { return '<li>' + esc(it.plain) + (it.page ? ' <span class="pg">(p. ' + it.page + ')</span>' : '') + '</li>'; }
    var h = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>Summary: ' + esc(r.title) + '</title><style>' +
      'body{max-width:760px;margin:40px auto;padding:0 18px;font:16px/1.65 Georgia,"Palatino Linotype",serif;color:#2b2622}' +
      'h1{font:700 26px/1.25 system-ui,"Segoe UI",sans-serif;margin:6px 0}h2{font:700 18px/1.3 system-ui,"Segoe UI",sans-serif;margin:28px 0 6px}' +
      'li{margin:5px 0}.pg{color:#8a7f73;font-size:13px}.meta,.note,.none{color:#6b6157;font-size:14px}.none{font-style:italic}' +
      '.note{margin-top:32px;padding-top:12px;border-top:1px solid #e6dccd}</style></head><body>' +
      '<p class="meta">Manuscript summary · ' + esc(date) + '</p><h1>' + esc(r.title) + '</h1>' +
      '<p class="meta">' + esc([r.fileName, r.facts].filter(Boolean).join(' · ')) + '</p>' +
      (r.keywords ? '<p class="meta">Keywords: ' + esc(r.keywords) + '</p>' : '') +
      '<h2>In a nutshell</h2><ul>' + r.nutshell.map(li).join('') + '</ul>';
    THEMES.forEach(function (th) {
      var items = r.themes[th.key];
      h += '<h2>' + esc(th.title) + '</h2>' + (items.length ? '<ul>' + items.map(li).join('') + '</ul>' : '<p class="none">' + esc(th.none) + '</p>');
    });
    if (r.keyNumbers && r.keyNumbers.length) h += '<h2>' + esc(KEY_TITLE) + '</h2><ul>' + r.keyNumbers.map(li).join('') + '</ul>';
    if (r.abbrevs && r.abbrevs.length) h += '<h2>' + esc(ABBR_TITLE) + '</h2><ul>' + r.abbrevs.map(function (a) {
      return '<li><b>' + esc(a.short) + '</b>: ' + esc(a.long) + '</li>';
    }).join('') + '</ul>';
    return h + '<p class="note">' + esc(NOTE) + '</p></body></html>';
  }

  /* ---------- reading the three file types ---------- */
  function readText(text) {
    var lines = text.split(/\r?\n/).map(function (t) { return { t: t }; });
    var first = lines.filter(function (l) { return l.t.trim(); })[0];
    var title = '';
    if (first && first.t.trim().length < 200) { title = first.t.trim().replace(/^#+\s*/, ''); first.title = true; }
    return { title: title, lines: lines, pages: null };
  }

  // Word .docx is a zip: find word/document.xml, unzip it with the browser's own DecompressionStream.
  function readDocx(buf) {
    var u8 = new Uint8Array(buf), dv = new DataView(buf), eocd = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) return Promise.reject(new Error('This .docx file looks damaged: it is not a Word document inside.'));
    var n = dv.getUint16(eocd + 10, true), p = dv.getUint32(eocd + 16, true);
    for (var k = 0; k < n && dv.getUint32(p, true) === 0x02014b50; k++) {
      var method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nameLen = dv.getUint16(p + 28, true);
      var name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nameLen));
      if (name === 'word/document.xml') {
        var off = dv.getUint32(p + 42, true), start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
        var data = u8.subarray(start, start + size);
        var xml = method === 0 ? Promise.resolve(new TextDecoder().decode(data))
          : new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
        return xml.then(docxLines);
      }
      p += 46 + nameLen + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
    }
    return Promise.reject(new Error('No document text found in this .docx file.'));
  }
  function docxLines(xml) {
    var W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    var doc = new DOMParser().parseFromString(xml, 'application/xml'), title = '', lines = [];
    Array.prototype.forEach.call(doc.getElementsByTagNameNS(W, 'p'), function (p) {
      var t = '';
      Array.prototype.forEach.call(p.getElementsByTagNameNS(W, '*'), function (el) {
        if (el.localName === 't') t += el.textContent;            // deleted tracked text is "delText": left out
        else if (el.localName === 'tab' || el.localName === 'br') t += ' ';
      });
      var st = p.getElementsByTagNameNS(W, 'pStyle')[0], style = st ? st.getAttributeNS(W, 'val') || st.getAttribute('w:val') || '' : '';
      t = t.trim();
      var isTitle = !title && t && /^title$/i.test(style);
      if (isTitle) title = t;
      lines.push({ t: t, heading: /^(heading|title|subtitle)/i.test(style), title: isTitle }, { t: '' }); // '' ends the paragraph
    });
    if (!title) { var first = lines.filter(function (l) { return l.t; })[0]; if (first && first.t.length < 200) { title = first.t; first.title = true; } }
    return { title: title, lines: lines, pages: null };
  }

  // PDF: pdf.js gives text pieces with positions. Rebuild lines, drop running headers, footers and page numbers.
  function readPdf(buf, onPage) {
    var lib = (typeof window !== 'undefined' ? window : globalThis).pdfjsLib;
    return lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, disableFontFace: true }).promise.then(async function (pdf) {
      var lines = [], meta = '';
      try { meta = ((await pdf.getMetadata()).info || {}).Title || ''; } catch (e) { /* no metadata */ }
      for (var p = 1; p <= pdf.numPages; p++) {
        if (onPage) onPage(p, pdf.numPages);
        var page = await pdf.getPage(p), H = (page.view[3] - page.view[1]) || 792;
        var tc = await page.getTextContent(), cur = null;
        tc.items.forEach(function (it) {
          if (typeof it.str !== 'string') return;
          var x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || it.height || 10;
          if (cur && Math.abs(y - cur.y) > 0.6 * Math.max(h, cur.h)) { lines.push(cur); cur = null; }
          if (!cur) cur = { t: '', y: y, h: h, page: p, top: 1 - y / H, xEnd: x };
          else if (x - cur.xEnd > h * 0.2 && !/\s$/.test(cur.t) && !/^\s/.test(it.str)) cur.t += ' ';
          cur.t += it.str;
          cur.xEnd = x + it.width;
          if (h > cur.h) cur.h = h;
          if (it.hasEOL) { lines.push(cur); cur = null; }
        });
        if (cur) lines.push(cur);
        page.cleanup();
      }
      lines.forEach(function (l) { l.t = l.t.replace(/\s+/g, ' ').trim(); });
      lines = lines.filter(function (l) { return l.t; });

      // running headers and footers: the same text near the top or bottom of many pages
      var edge = function (l) { return l.top < 0.08 || l.top > 0.92; };
      var key = function (l) { return l.t.toLowerCase().replace(/\d+/g, '#'); };
      var pagesOf = {};
      lines.forEach(function (l) { if (edge(l)) (pagesOf[key(l)] = pagesOf[key(l)] || new Set()).add(l.page); });
      var often = Math.max(2, Math.ceil(pdf.numPages * 0.3));
      lines = lines.filter(function (l) {
        if (!edge(l)) return true;
        var k = key(l);
        return !(pagesOf[k].size >= often || /^(page\s*)?#(\s*(of|\/)\s*#)?$/.test(k));
      });

      // line numbers down the margin of a submitted manuscript ("612 continuous casting..."): numbers that count up
      var lead = function (l) { var m = l.t.match(/^(\d{1,4})(?:\s|$)/); return m ? +m[1] : null; };
      var last = -1, steps = 0;
      lines.forEach(function (l) { var n = lead(l); if (n == null) return; if (n > last && n - last <= 3) steps++; last = n; });
      if (steps > lines.length * 0.4) {
        last = -1;
        lines.forEach(function (l) {
          var n = lead(l);
          if (n != null && (last < 0 || n <= 1 || (n > last && n - last <= 10))) { l.t = l.t.replace(/^\d{1,4}\s*/, ''); last = n; }
        });
        lines = lines.filter(function (l) { return l.t; });
      }

      // title: the document's own title field if it looks real, else the biggest text in the top half of page 1
      var title = /^(untitled|microsoft word|document\d*$|pii|doi)|\.(docx?|pdf|tex|dvi)$|journal|proceedings|conference|open access|elsevier|springer|wiley|mdpi|issn/i.test(meta.trim())
        || (meta.match(/[A-Za-z]/g) || []).length < meta.trim().length * 0.6     // "ISIJ Int. 60(2): 258-266 (2020)" is a citation
        || meta.trim().length < 8 ? '' : meta.trim();
      var top = lines.filter(function (l) { return l.page === 1 && l.top < 0.5; });
      var big = Math.max.apply(null, top.map(function (l) { return l.h; }).concat(0));
      var titleLines = [];
      for (var i = 0; i < top.length; i++) {
        if (top[i].h >= big * 0.92) titleLines.push(top[i]);
        else if (titleLines.length) break;
      }
      titleLines = titleLines.slice(0, 3);
      if (!title && big > 0) title = titleLines.map(function (l) { return l.t; }).join(' ');
      titleLines.forEach(function (l) { if (title.indexOf(l.t) >= 0) l.title = true; });
      return { title: title, lines: lines, pages: pdf.numPages };
    });
  }

  var api = { analyse: analyse, abbreviations: abbreviations, splitSentences: splitSentences, headingOf: headingOf, plain: plain, speakable: speakable,
    podcastScript: podcastScript, reportHtml: reportHtml, readText: readText, readPdf: readPdf, docxLines: docxLines, THEMES: THEMES };
  if (typeof document === 'undefined') { if (typeof module === 'object') module.exports = api; return; }

  /* ======================================================================
     PART 2: the page
     ====================================================================== */
  function $(sel) { return document.querySelector(sel); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  var input = $('#ms-file'), drop = $('.ms-drop'), status = $('.ms-status'), out = $('.ms-out');
  var audio = $('.ms-audio audio'), audioStatus = $('.ms-audio-status'), dlAudio = $('#ms-dl-audio');
  var urls = [], job = 0, voice = null, current = null;

  function say(msg, isError) { status.textContent = msg; status.classList.toggle('err', !!isError); }
  function slug(r) {
    var s = (r.title || r.fileName).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return (s.length > 60 ? s.slice(0, 61).replace(/-[^-]*$/, '') : s) || 'manuscript';   // cut at a whole word
  }
  function download(blob, name) {
    var a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  function read(file) {
    var name = file.name.toLowerCase();
    if (file.size > 60 * 1024 * 1024) return Promise.reject(new Error('That file is over 60 MB. Try a smaller copy of the manuscript.'));
    if (/\.pdf$/.test(name) || file.type === 'application/pdf') {
      return file.arrayBuffer().then(function (b) { return readPdf(b, function (p, n) { say('Reading page ' + p + ' of ' + n + '…'); }); });
    }
    if (/\.docx$/.test(name)) return file.arrayBuffer().then(readDocx);
    if (/\.(txt|md|text)$/.test(name) || /^text\//.test(file.type)) return file.text().then(readText);
    if (/\.doc$/.test(name)) return Promise.reject(new Error('Old Word .doc files can’t be read here. Save it as .docx or PDF and try again.'));
    return Promise.reject(new Error('Please choose a PDF, a Word file (.docx) or a plain text file (.txt).'));
  }

  function run(file) {
    var mine = ++job;
    out.hidden = true;
    urls.forEach(URL.revokeObjectURL);
    urls = [];
    say('Reading “' + file.name + '”…');
    read(file).then(function (src) {
      if (mine !== job) return;
      src.fileName = file.name;
      say('Analysing…');
      var r = analyse(src);
      if (r.words < 80) throw new Error('I found almost no text in this file. If it is a scanned PDF (photos of pages), it needs text recognition (OCR) first: this tool can only read real text.');
      render(r);
      say('Done. Summary of ' + r.words.toLocaleString('en') + ' words below.');
      makeAudio(r, mine);
    }).catch(function (e) {
      if (mine === job) say(e && e.message ? e.message : 'Something went wrong reading that file.', true);
    });
  }

  function fillList(ul, items, bold) {
    items.forEach(function (it) {
      var li = el('li'), t = it.plain, last = 0;
      if (bold) t.replace(KEYNUM, function (m) {                  // the measured values in bold
        var at = arguments[arguments.length - 2];
        li.append(t.slice(last, at), el('b', '', m));
        last = at + m.length;
      });
      li.append(t.slice(last));
      li.title = 'In the manuscript: ' + it.orig;
      if (it.page) li.appendChild(el('span', 'ms-pg', 'p. ' + it.page));
      ul.appendChild(li);
    });
    return ul;
  }
  function card(title, body) {
    var c = el('section', 'cx-card');
    c.appendChild(el('h2', '', title));
    c.appendChild(body);
    $('#ms-themes').appendChild(c);
    return c;
  }

  function render(r) {
    current = r;
    stopLive();
    $('.ms-title').textContent = r.title;
    $('.ms-facts').textContent = [r.fileName, r.facts].filter(Boolean).join(' · ');
    var nut = $('#ms-nutshell');
    nut.textContent = '';
    fillList(nut, r.nutshell);
    $('#ms-themes').textContent = '';
    THEMES.forEach(function (th) {
      var items = r.themes[th.key], extra = r.more[th.key];
      if (!items.length) return card(th.title, el('p', 'ms-none', th.none));
      var ul = fillList(el('ul', 'ms-list'), items), c = card(th.title, ul);
      if (extra.length) {
        var shown = ul.children.length, btn = el('button', 'ms-more', 'Show ' + extra.length + ' more');
        btn.type = 'button';
        btn.setAttribute('aria-expanded', 'false');
        btn.onclick = function () {
          var open = btn.getAttribute('aria-expanded') !== 'true';
          if (ul.children.length === shown) fillList(ul, extra);
          Array.prototype.slice.call(ul.children, shown).forEach(function (li) { li.hidden = !open; });
          btn.setAttribute('aria-expanded', String(open));
          btn.textContent = open ? 'Show fewer' : 'Show ' + extra.length + ' more';
        };
        c.appendChild(btn);
      }
      if (th.key === 'results' && r.keyNumbers.length) card(KEY_TITLE, fillList(el('ul', 'ms-list'), r.keyNumbers, true));
    });
    if (r.abbrevs.length) {
      var dl = el('dl', 'ms-abbr');
      r.abbrevs.forEach(function (a) { dl.append(el('dt', '', a.short), el('dd', '', a.long)); });
      card(ABBR_TITLE, dl);
    }
    $('.ms-noheads').hidden = !r.noHeadings;
    $('#ms-dl-report').onclick = function () {
      download(new Blob([reportHtml(r, new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))], { type: 'text/html' }), slug(r) + '-summary.html');
    };
    audio.hidden = true;
    dlAudio.hidden = true;
    out.hidden = false;
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // The voice (vendor/mespeak.js, 5.6 MB) loads only when the first audio is made.
  function loadVoice() {
    return voice || (voice = new Promise(function (ok, fail) {
      var s = el('script');
      s.src = 'vendor/mespeak.js?v=20261215b';
      s.onload = function () { ok(window.meSpeak); };
      s.onerror = function () { voice = null; fail(new Error('The voice file vendor/mespeak.js is missing, so no audio could be made.')); };
      document.head.appendChild(s);
    }));
  }
  function makeAudio(r, mine) {
    audioStatus.textContent = 'Recording the audio summary…';
    audioStatus.classList.remove('err');
    loadVoice().then(function (m) {
      return new Promise(function (ok) { setTimeout(ok, 30); }).then(function () { return m; }); // let the message show first
    }).then(function (m) {
      if (mine !== job) return;
      var wav = m.speak(podcastScript(r).map(speakable).join('\n\n'), { rawdata: 'arraybuffer', speed: 155, wordgap: 1 });
      if (!wav || wav.byteLength < 100) throw new Error('The voice could not record this summary.');
      var url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
      urls.push(url);
      audio.src = url;
      audio.hidden = false;
      dlAudio.href = url;
      dlAudio.download = slug(r) + '-audio-summary.wav';
      dlAudio.hidden = false;
      var minutes = (wav.byteLength - 44) / new DataView(wav).getUint32(28, true) / 60;
      audioStatus.textContent = 'About ' + Math.max(1, Math.round(minutes)) + ' min, read by a computer voice: the problem, method, reasons, results, limitations, conclusions and next steps.';
    }).catch(function (e) {
      if (mine !== job) return;
      audioStatus.textContent = e.message || 'The audio could not be made.';
      audioStatus.classList.add('err');
    });
  }

  // Reading aloud live with a voice installed on this computer: clearer than the recorded one, but it can't be saved.
  // Only local voices: online ones (such as Edge's "Online (Natural)" voices) would send the text to a server.
  var synth = window.speechSynthesis, live = $('.ms-live'), pick = $('#ms-voice'), speakBtn = $('#ms-speak'), speaking = false;
  function localVoices() {
    return synth ? synth.getVoices().filter(function (v) { return v.localService && /^en/i.test(v.lang); }) : [];
  }
  function listVoices() {
    var vs = localVoices(), keep = pick.value;
    pick.textContent = '';
    vs.forEach(function (v) {
      var o = el('option', '', v.name.replace(/^Microsoft\s+/, '').replace(/\s+-\s+English.*$/, '') + ' (' + v.lang + ')');
      o.value = v.voiceURI;
      pick.appendChild(o);
    });
    var natural = vs.filter(function (v) { return /natural/i.test(v.name); })[0];
    if (keep) pick.value = keep; else if (natural) pick.value = natural.voiceURI;
    live.hidden = !vs.length;
  }
  function stopLive() {
    if (speaking && synth) synth.cancel();
    speaking = false;
    speakBtn.textContent = '▶ Read aloud';
  }
  speakBtn.addEventListener('click', function () {
    if (speaking) return stopLive();
    var v = localVoices().filter(function (x) { return x.voiceURI === pick.value; })[0];
    if (!v || !current) return;
    audio.pause();
    synth.cancel();
    var bits = [];                                                // one sentence at a time: long ones can stall
    podcastScript(current).forEach(function (p) { splitSentences(speakable(p)).forEach(function (x) { bits.push(x.s); }); });
    speaking = true;
    speakBtn.textContent = '■ Stop';
    bits.forEach(function (t, i) {
      var u = new SpeechSynthesisUtterance(t);
      u.voice = v;
      u.lang = v.lang;
      if (i === bits.length - 1) u.onend = u.onerror = stopLive;
      synth.speak(u);
    });
  });
  audio.addEventListener('play', stopLive);
  window.addEventListener('pagehide', stopLive);
  if (synth) { listVoices(); synth.addEventListener('voiceschanged', listVoices); }

  $('#ms-print').addEventListener('click', function () { stopLive(); window.print(); });

  input.addEventListener('change', function () { if (input.files[0]) run(input.files[0]); input.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); });
  });
  drop.addEventListener('drop', function (e) { var f = e.dataTransfer.files[0]; if (f) run(f); });
})();
