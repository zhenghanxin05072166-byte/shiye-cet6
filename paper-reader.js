/* Public CET-6 source reader. Loading this script performs no I/O.
 * Call CET_loadPaper(paper) from the paper's click handler. For a saved page,
 * CET_parsePaperHTML(html, paper, originalURL) is synchronous and offline.
 * Both return the four module arrays plus notice, availability and sourceUrl.
 * Source prose stays in memory. All imported text is plain text for the UI.
 */
(() => {
  "use strict";

  const LAZY = "english-exam.lazynote.cn";
  const NJU = "eol.nju.edu.cn";
  const VARIANT = "jlshdsdk.github.io";
  const RAW = "raw.githubusercontent.com";
  const MODULES = ["listening", "reading", "translation", "writing"];
  const READING = ["part3-section-a", "part3-section-b", "part3-section-c-1", "part3-section-c-2"];
  const UNIT_NAMES = ["listening", "part-iv", "part1", ...READING];
  const TYPES = ["选词填空", "长篇阅读（信息匹配）", "仔细阅读（一）", "仔细阅读（二）"];
  const MAX_PAGE = 2 * 1024 * 1024;
  const MAX_TOTAL = 10 * 1024 * 1024;
  const active = new Map();
  const trim = value => String(value ?? "").replace(/\s+/gu, " ").trim();
  const english = s => /^[\s"'“‘’()[\]\d$.,:–—-]*[a-z]/i.test(s) && /[a-z]{2}/i.test(s);
  function chinese(s) {
    if (/^[\p{P}\s\d]*\p{Script=Han}/u.test(s)) return true;
    // A Chinese source paragraph can begin with a quoted English name.
    return /\p{Script=Han}/u.test(s) && (s.match(/\p{Script=Han}/gu) || []).length > (s.match(/[a-z]/gi) || []).length;
  }
  const empty = () => ({ listening: [], reading: [], translation: [], writing: [] });
  const count = bundle => MODULES.reduce((n, k) => n + bundle[k].length, 0);
  const attr = (el, name) => el.getAttribute?.(name) || "";
  const cleanText = s => trim(s.replace(/[\u2002-\u2005\u2009\u200a]+\s*(\d{2})\s*[\u2002-\u2005\u2009\u200a]+/gu, " [$1] ")
    .replace(/_+\s*\(?\s*(\d{2})\s*\)?\s*_+/g, "[$1]"));

  function identity(paper) {
    const { year, month, set } = paper || {};
    const y = Number(year), m = Number(month), n = Number(set);
    if (![y, m, n].every(Number.isInteger) || y < 2017 || y > 2026 || m < 1 || m > 12 || n < 1 || n > 3) {
      throw new Error("请选择带有年份、月份和套号的 2017–2026 年六级试卷。");
    }
    const mm = String(m).padStart(2, "0");
    return { y, m, n, slug: y + "-" + mm + "-" + n, compact: y + mm + "-" + n,
      label: y + "年" + m + "月大学英语六级真题（第" + n + "套）" };
  }

  function source(raw, info, base) {
    if (typeof raw !== "string" || !raw || /[\s\\\x00-\x1f]/.test(raw)) return null;
    let u;
    try { u = new URL(raw, base); } catch { return null; }
    if (u.protocol !== "https:" || u.port || u.username || u.password || u.search) return null;
    u.hash = "";
    const p = u.pathname.replace(/\/$/, "");
    if (u.hostname === NJU && p === "/cet6/papers/" + info.compact + ".html") {
      return { url: u.href, host: NJU, unit: "paper" };
    }
    if (u.hostname === VARIANT && p === "/cet6/exam/" + info.compact.slice(0, 6) + "/set" + info.n + ".html") {
      return { url: u.href, host: VARIANT, unit: "paper" };
    }
    if (u.hostname !== LAZY) return null;
    const root = "/cet6/paper/" + info.slug;
    const section = "/cet6/sections/" + info.slug + "/";
    let unit;
    if (p === root || p === root + "/full") unit = "paper";
    else if (p === "/cet6/sections/listening/" + info.slug) unit = "listening";
    else if (p.startsWith(section) && UNIT_NAMES.includes(p.slice(section.length))) unit = p.slice(section.length);
    else if (p.startsWith(root + "/") && UNIT_NAMES.includes(p.slice(root.length + 1))) unit = p.slice(root.length + 1);
    else return null;
    u.pathname = p + "/";
    return { url: u.href, host: LAZY, unit };
  }

  function media(raw, base, catalogue = false) {
    if (!raw || /[\\\x00-\x1f]/.test(raw)) return "";
    try {
      const u = new URL(raw, base);
      const path = decodeURIComponent(u.pathname);
      if (u.protocol !== "https:" || u.username || u.password || u.port || u.search ||
          /[\\%\x00-\x1f]/.test(path) || path.split("/").some(p => p === "." || p === "..") ||
          !/\.(?:mp3|m4a|ogg|wav)$/i.test(path)) return "";
      const allowed = (u.hostname === NJU && path.startsWith("/cet6/")) ||
        (u.hostname === VARIANT && path.startsWith("/cet6/")) ||
        (catalogue && (
          (u.hostname === "www.cettong.cn" && /^\/library\/cet6\/20\d{2}_\d{2}_[1-3]\/listening\.mp3$/.test(path)) ||
          (u.hostname === "wyxy.jxufe.edu.cn" && /^\/uploadfile\/120\/Attachment\/[a-f0-9]+\.mp3$/i.test(path)) ||
          (u.hostname === "raw.githubusercontent.com" && /^\/OyamaMeek\/CET-question-bank\/main\/CET\/6\/20\d\d\/\d\d\/[^/]+\.mp3$/.test(path)))) ||
        ([LAZY, "downloads.lazynote.cn"].includes(u.hostname) &&
          /^\/(?:cet6\/|(?:assets\/)?(?:audio|media)\/(?:cet6\/)?)/i.test(path));
      return allowed ? (catalogue ? raw : u.href) : "";
    } catch { return ""; }
  }

  function exercise(info, page, module, key, title, kind, subtitle) {
    return { id: "cet6-" + info.slug + "-" + key, title, subtitle, kind, module,
      source: info.label, sourceUrl: page.url, segments: [], words: {}, questions: [], patterns: [] };
  }

  function prepare(html, paper, original) {
    if (typeof html !== "string" || html.length > MAX_PAGE || !html.trim()) throw new Error("网页为空或超过单页大小限制。");
    const info = identity(paper);
    // Template contents have an inert document. Reading markup cannot execute scripts,
    // load tracking pixels, frames or preload audio, including when opened via file://.
    const template = document.createElement("template");
    template.innerHTML = html;
    const doc = template.content;
    const top = trim(doc.querySelector("h1")?.textContent);
    const title = trim(doc.querySelector("title")?.textContent);
    const declared = [doc.querySelector('link[rel~="canonical"]')?.getAttribute("href"),
      doc.querySelector('meta[property="og:url"]')?.getAttribute("content"),
      html.slice(0, 350).match(/saved from url=\(\d+\)(https:\/\/[^\s<>]+)/i)?.[1]].filter(Boolean);
    let identified = false;
    for (const line of [top, title, attr(doc.querySelector("[data-source]") || template, "data-source")]) {
      const stamp = line.match(/(20\d\d)\s*年\s*(\d{1,2})\s*月.{0,24}?第\s*([123一二三])\s*套/u);
      if (stamp && (+stamp[1] !== info.y || +stamp[2] !== info.m ||
          ("一二三".indexOf(stamp[3]) + 1 || +stamp[3]) !== info.n)) {
        throw new Error("网页标注的年月或套号与所选试卷不同。");
      }
      if (stamp) identified = true;
    }
    for (const url of declared) {
      if (/^https:\/\/(?:english-exam\.lazynote\.cn|eol\.nju\.edu\.cn|jlshdsdk\.github\.io)\/cet6\/(?:paper[s]?|sections|exam)\//i.test(url) &&
          !source(url, info)) throw new Error("网页标注的原始地址与所选试卷不符。");
    }
    const known = [...declared, original, paper.practice, paper.url].map(url => source(url, info)).find(Boolean);
    const university = /自测/.test(top + title) && !!doc.querySelector("input[type=radio], select");
    const guessed = university ? "https://" + NJU + "/cet6/papers/" + info.compact + ".html" :
      "https://" + LAZY + "/cet6/paper/" + info.slug + "/";
    // A catalogue may give the other provider's link for a locally saved page.
    const page = university && known?.host !== NJU ? source(guessed, info) : (known || source(guessed, info));
    return { doc, info, page, identified: identified || declared.some(url => source(url, info)) };
  }

  const BLOCK = /^(?:ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DD|DETAILS|DIV|DL|DT|FIELDSET|FIGCAPTION|FIGURE|FORM|H[1-6]|HEADER|LABEL|LEGEND|LI|MAIN|OL|P|SECTION|SUMMARY|TABLE|TD|TH|TR|UL)$/;
  const IGNORE = /^(?:ASIDE|CANVAS|FOOTER|IFRAME|IMG|LINK|META|NAV|NOSCRIPT|OBJECT|SCRIPT|STYLE|SVG|TEMPLATE|TEXTAREA|TITLE|VIDEO)$/;
  function numberOf(value) {
    const m = String(value || "").match(/^(?:(?:q(?:uestion)?|item|ans(?:wer)?)[-_:]?)?(\d{1,2})$/i);
    return m ? +m[1] : 0;
  }
  function markedNumber(el) {
    for (let i = 0; el && i < 5; el = el.parentElement, i++) {
      for (const a of ["data-q", "data-qid", "data-n", "data-num", "data-number", "data-question", "name", "id"]) {
        const n = numberOf(attr(el, a));
        if (n) return n;
      }
    }
    return 0;
  }
  function letterOptions(select) {
    return Array.from(select.querySelectorAll("option")).flatMap(o => {
      const label = trim(o.textContent);
      const letter = /^[A-Z]$/.test(attr(o, "value")) ? attr(o, "value") : label.match(/^([A-Z])(?:\s|[)）.、:：-]|$)/)?.[1];
      return letter ? [[letter, trim(label.replace(/^([A-Z])(?:[)）.、:：-]\s*|\s+|$)/, "")) || letter]] : [];
    });
  }
  function rowsOf(root, base) {
    const rows = [];
    let buffer = "", owner = null, visited = 0;
    function flush() {
      const s = cleanText(buffer);
      if (s) rows.push({ s, node: owner });
      buffer = ""; owner = null;
    }
    function visit(el, depth) {
      if (++visited > 190000 || depth > 180) throw new Error("网页结构超过读取限制。");
      if (el.nodeType === 3) {
        buffer += el.nodeValue;
        if (!owner && trim(el.nodeValue)) owner = el.parentElement;
        return;
      }
      const tag = el.tagName;
      if (IGNORE.test(tag) || (el.nodeType !== 1 && el.nodeType !== 11)) return;
      if (tag === "BR" || tag === "HR") { flush(); return; }
      if (tag === "PRE") {
        flush();
        for (const line of el.textContent.split(/\r?\n/)) if (trim(line)) rows.push({ s: trim(line), node: el });
        return;
      }
      if (tag === "SELECT") {
        flush(); rows.push({ s: "", choices: letterOptions(el), n: markedNumber(el), node: el }); return;
      }
      if (tag === "LABEL") {
        const input = el.querySelector('input[type="radio"]');
        if (input) {
          flush();
          const value = attr(input, "value").toUpperCase();
          const raw = trim(el.textContent);
          const l = /^[A-Z]$/.test(value) ? value : raw.match(/^([A-Z])(?=[).、\s])/)?.[1];
          if (l) {
            const first = Array.from(el.childNodes).find(n => trim(n.textContent));
            const hasLetter = trim(first?.textContent) === l || raw.startsWith(l + ")") ||
              raw.startsWith(l + ".") || raw.startsWith(l + " ") || raw.startsWith(l + "）");
            rows.push({ s: l + ") " + trim(hasLetter ? raw.slice(1).replace(/^[)）.、]\s*/, "") : raw),
              n: markedNumber(input), node: el }); return;
          }
        }
      }
      if (tag === "INPUT") return;
      if (tag === "BUTTON") {
        const audio = media(attr(el, "data-audio") || attr(el, "data-src"), base);
        if (audio) { flush(); rows.push({ s: "", audio, node: el }); }
        const time = trim(el.textContent).match(/^(?:[▶►▷播放跳转至\s]*)?(\d{1,2}):([0-5]\d)$/);
        if (time) { flush(); rows.push({ s: "", cue: +time[1] * 60 + +time[2], node: el }); }
        return;
      }
      const rawMedia = tag === "AUDIO" ? attr(el, "src") || attr(el, "data-src") || el.querySelector("source[src],source[data-src]")?.getAttribute("src") || el.querySelector("source[data-src]")?.getAttribute("data-src") :
        attr(el, "data-audio-src") || attr(el, "data-mp3") || attr(el, "data-audio") ||
        (tag === "A" ? attr(el, "href") : "");
      const audio = media(rawMedia, base);
      if (audio) { flush(); rows.push({ s: "", audio, node: el }); }
      if (tag === "AUDIO" || tag === "SOURCE") return;
      const block = BLOCK.test(tag);
      const inlineMarker = !block && el.childElementCount === 0 && /^(?:[A-Z][)）]|\d{1,2}[.．])$/.test(trim(el.textContent));
      if (block || inlineMarker) flush();
      if (/^(B|STRONG|SPAN|U)$/.test(tag) && !el.childElementCount &&
          (/^[A-Z]$/.test(el.textContent) || (!trim(buffer) && /^P?\d{1,2}$/.test(el.textContent)))) {
        buffer += " " + el.textContent + " ";
      } else if (/^(U|SPAN|B)$/.test(tag) && !el.childElementCount && /^(2[6-9]|3[0-5])$/.test(trim(el.textContent)) &&
                 (/blank|gap|underline/i.test(el.className) || tag === "U")) {
        buffer += " [" + trim(el.textContent) + "] ";
      } else {
        for (const child of el.childNodes) visit(child, depth + 1);
      }
      if (inlineMarker) buffer += " ";
      if (block) flush();
    }
    visit(root, 0); flush();
    return rows;
  }

  function keyMap(doc) {
    const keys = new Map();
    const put = (n, l) => {
      if (n < 1 || n > 55 || !(n >= 36 && n <= 45 ? /^[A-Z]$/ : n >= 26 && n <= 35 ? /^[A-O]$/ : /^[A-D]$/).test(l)) return;
      keys.set(n, keys.has(n) && keys.get(n) !== l ? null : l);
    };
    for (const row of doc.querySelectorAll("tr")) {
      const cells = row.querySelectorAll("td");
      const values = Array.from(cells, c => trim(c.textContent));
      // Compact variant tables have one cell per number and one per letter.
      for (let i = 0; i + 1 < values.length; i++) {
        if (/^\d{1,2}$/.test(values[i])) put(+values[i], values[i + 1]);
      }
      if (!cells.length || !/Part\s+(?:II|III)|听力|阅读|填空/i.test(row.textContent)) continue;
      const s = cells[cells.length - 1].textContent;
      for (const m of s.matchAll(/(?:^|[·•，,；;、\s])(\d{1,2})\s*[.．:：)]?\s*([A-Z])(?=$|[^\x41-\x5a])/g)) put(+m[1], m[2]);
    }
    for (const el of doc.querySelectorAll("[data-answer], [data-ans], [data-correct]")) {
      const l = trim(attr(el, "data-answer") || attr(el, "data-ans") || attr(el, "data-correct"));
      const control = el.querySelector("input[name], select[name]");
      put(markedNumber(el) || (control && markedNumber(control)) || 0, l.toUpperCase());
    }
    // Some self-tests keep their numbered letter key in an inline object. Only
    // read literal number/letter pairs in an explicitly named key. Never eval.
    for (const el of doc.querySelectorAll("script:not([src])")) {
      const s = el.textContent;
      for (const obj of s.matchAll(/(?:["']?\b(?:answer_?key|answers?|ans|correct_?answers?|keys?)\b["']?)\s*[:=]\s*\{([^{}]{1,5000})\}/gi)) {
        for (const pair of obj[1].matchAll(/(?:^|,)\s*["']?(?:q)?(\d{1,2})["']?\s*:\s*["']([A-Z])["']\s*(?=,|$)/g)) put(+pair[1], pair[2]);
      }
    }
    return keys;
  }

  const questionMark = s => s.match(/^(\d{1,2})\s*[.．、)）]\s*(.*)$/u);
  const optMark = s => s.match(/^([A-O])\s*[)）.、]\s*(.*)$/u);
  const directions = s => /^(?:Directions?|Instructions?)\s*[:：]/i.test(s);
  const range = s => s.match(/\bQuestions?\s*(\d{1,2})\s*(?:to|through|[-~–—])\s*(\d{1,2})\b/i);
  const marker = s => /^(?:〖|【|参考(?:译文|范文)|逐句解析|题目与逐题解析)/u.test(s);
  const endMatter = s => /^(?:全卷客观题答案速查|答案速查|全卷构成|相关链接|全真试题整理|FAQ\b|常见问题|本题真题资源|RELATED (?:PAPERS|LINKS))/i.test(s);
  const parLabel = s => s.match(/^(?:\[([A-Z])\]\s*|([A-Z])\s*[)）]\s*|([A-Z])\s+(?=["“'‘(A-Z]))(.*)$/u);
  const before = (rows, f) => { const i = rows.findIndex(f); return i < 0 ? rows : rows.slice(0, i); };
  function after(rows, f) { const i = rows.findIndex(f); return i < 0 ? [] : rows.slice(i + 1); }
  function substantive(s) { return s.length > 2 && !directions(s) && !range(s) && !endMatter(s) && !marker(s); }

  function readQuestions(rows, lo, hi, common, keys, listening = false) {
    const blocks = new Map();
    let current = 0;
    for (const row of rows) {
      const mark = questionMark(row.s);
      const n = mark ? +mark[1] : row.n;
      if (n >= lo && n <= hi && (!current || n >= current)) {
        current = n;
        if (!blocks.has(n)) blocks.set(n, []);
        if (mark) { blocks.get(n).push({ ...row, s: mark[2], n: 0 }); continue; }
      }
      if (current) blocks.get(current).push(row);
    }
    const result = [];
    for (const [n, block] of blocks) {
      const options = new Map();
      let stem = [], explanation = "", field = "stem", letter = null, pending = "";
      for (const row of block) {
        const s = row.s;
        if (!s) continue;
        const heading = s.match(/^〖([^〗]+)〗\s*(.*)$/u);
        if (heading) {
          const name = heading[1];
          field = /^(?:题目|题干)$/.test(name) ? "spoken" : /^答案$/.test(name) ? "key" :
            /^(?:信号|依据|解析|解题依据|解题思路|定位依据)$/.test(name) ? "why" : "ignore";
          if (field === "spoken") stem = [];
        }
        const value = heading ? heading[2] : s;
        if (!value) continue;
        if (field === "key") {
          letter = value.match(/^\s*([A-Z])(?=$|[\s（().、)）])/u)?.[1] || null;
          field = "ignore"; continue;
        }
        if (field === "why") { if (!explanation) explanation = value; field = "ignore"; continue; }
        if (field === "ignore") continue;
        if (field === "spoken") { if (english(value)) stem.push(value); continue; }
        // One layout prints all four options inline, another uses radio labels.
        const pieces = optMark(value) ? value.split(/\s+(?=[B-D][)）])|(?<=[.?!])(?=[B-D][)）])/g) : [value];
        for (const piece of pieces) {
          const opt = optMark(piece);
          if (opt) {
            field = "options"; pending = "";
            if (!options.has(opt[1]) && !chinese(opt[2])) {
              const text = trim(opt[2].replace(/\s+Section\s+[ABC]\s+Directions\s*:.*$/i, ""));
              if (text) options.set(opt[1], text); else pending = opt[1];
            }
          } else if (pending && english(piece)) { options.set(pending, piece); pending = ""; }
          else if (field === "stem" && english(piece) && substantive(piece)) stem.push(piece);
        }
      }
      const choices = common?.length ? common : Array.from(options).sort(([a], [b]) => a.localeCompare(b));
      if (choices.length < 2) continue;
      const tableKey = keys.get(n);
      const conflict = keys.has(n) && (!tableKey || (letter && tableKey !== letter));
      const index = conflict ? -1 : choices.findIndex(([l]) => l === (letter || tableKey));
      const q = { number: n, stem: trim(stem.join(" ")) || ("第 " + n + " 题" + (listening ? "（听录音）" : "")),
        options: choices.map(([, text]) => text), answer: index < 0 ? null : index };
      if (explanation) q.explanation = explanation;
      result.push(q);
    }
    return result;
  }

  function choiceBank(rows) {
    const bank = new Map();
    let pending = "";
    for (const row of rows) {
      const s = row.s;
      const compact = s.match(/^(?:[A-O]\s+[a-z][a-z'-]*\s+){2,}[A-O]\s+[a-z][a-z'-]*$/i);
      if (compact) {
        for (const m of s.matchAll(/\b([A-O])\s+([a-z][a-z'-]*)/g)) bank.set(m[1], m[2]);
        continue;
      }
      const opt = optMark(s) || s.match(/^([A-O])\s+([a-z][a-z'-]*)$/);
      if (opt && (!opt[2] || /^[a-z][\w'-]*$/i.test(opt[2]))) {
        pending = opt[2] ? "" : opt[1];
        if (opt[2]) bank.set(opt[1], opt[2]);
      } else if (pending && /^[a-z][\w'-]*$/i.test(s)) { bank.set(pending, s); pending = ""; }
      else pending = "";
    }
    if (!bank.size) {
      const select = rows.find(r => r.choices?.length >= 2);
      for (const [l, value] of select?.choices || []) bank.set(l, value);
    }
    return Array.from(bank).sort(([a], [b]) => a.localeCompare(b));
  }

  function readingUnit(rows, index, keys, info, page) {
    const lo = [26, 36, 46, 51][index], hi = [35, 45, 50, 55][index];
    const qStart = rows.findIndex(r => {
      const n = +(questionMark(r.s)?.[1] || r.n);
      return n >= lo && n <= hi;
    });
    const body = qStart < 0 ? rows : rows.slice(0, qStart);
    const bank = index === 0 ? choiceBank(body.concat(rows.filter(r => r.choices))) : [];
    const letters = [], segments = [];
    let en = [], zh = [], label = "";
    function finish() {
      if (en.length) {
        if (label || zh.length) segments.push({ en: (label ? label + ") " : "") + en.join(" "), zh: zh.join("") });
        else for (const s of en) segments.push({ en: s, zh: "" });
      }
      en = []; zh = []; label = "";
    }
    for (const row of body) {
      let s = row.s;
      if (!substantive(s) && !(index === 1 && /^[A-Z][)）]$/.test(s))) continue;
      if (/^(?:(?:Part\s+III|Section\s+[ABC])\b|Passage\s+(?:One|Two)$|select one word for each blank|文章原文|中文译文|英汉对照)/i.test(s)) continue;
      if (index === 0 && (optMark(s) || /^[A-O]\s+[a-z'-]+(?:\s+[A-O]\s+[a-z'-]+)*$/i.test(s) ||
          bank.some(([, word]) => word === s))) continue;
      if (/^P\d+\b/.test(s)) { finish(); s = trim(s.replace(/^P\d+\s*/, "")); }
      if (index === 1) {
        const m = parLabel(s);
        const l = m && (m[1] || m[2] || m[3]);
        if (l && l.charCodeAt(0) === 65 + letters.length) {
          finish(); label = l; letters.push(l); s = m[4];
        }
        if (!label && !letters.length) continue;
      }
      if (chinese(s)) {
        if (en.length) zh.push(s);
      } else if (english(s)) {
        if (zh.length && !label) finish();
        en.push(s);
      }
    }
    finish();
    const common = index === 0 ? bank : index === 1 ? letters.map(l => [l, "段落 " + l]) : null;
    const questions = readQuestions(qStart < 0 ? [] : rows.slice(qStart), lo, hi, common, keys);
    if (index === 0 && bank.length >= 2) {
      const seen = new Set(questions.map(q => q.number));
      for (const seg of segments) {
        for (const m of seg.en.matchAll(/(?:\[|\b)(2[6-9]|3[0-5])(?:\]|\b)/g)) {
          const n = +m[1];
          if (seen.has(n) || (!m[0].includes("[") && !keys.has(n))) continue;
          const question = readQuestions([{ s: n + ". " }], lo, hi, bank, keys)[0];
          question.stem = "第 " + n + " 空";
          questions.push(question); seen.add(n);
        }
      }
      questions.sort((a, b) => a.number - b.number);
    }
    if (!segments.length && !questions.length) return null;
    const item = exercise(info, page, "reading", READING[index], TYPES[index], TYPES[index], "第 " + lo + "–" + hi + " 题");
    item.segments = segments; item.questions = questions;
    return item;
  }

  function splitReading(rows) {
    const units = [[], [], [], []];
    let at = -1;
    for (const row of rows) {
      const s = row.s;
      const section = s.match(/^(?:Section\s+|Part\s+III\s*[·.]\s*)([ABC])\b/i);
      if (section) {
        const letter = section[1].toUpperCase();
        at = letter === "A" ? 0 : letter === "B" ? 1 : (/阅读\s*2|[（(]\s*2|51\s*[-–]/.test(s) ? 3 : 2);
        continue;
      }
      if (/^Passage\s+(?:Two|2)$/i.test(s) || range(s)?.[1] === "51") at = 3;
      if (/^Passage\s+(?:One|1)$/i.test(s) || range(s)?.[1] === "46") at = 2;
      if (at >= 0) units[at].push(row);
    }
    return units;
  }

  const speakerLine = s => {
    const m = s.match(/^(?:(?:P?\d{1,2}[.)]?)\s+)?(?:(W|M|Woman|Man|男士?|女士?|Speaker\s+\d+|Interviewer|Narrator)\s*[:：]\s*)?(.*)$/i);
    return { speaker: m?.[1] || "", text: trim(m?.[2]) };
  };
  const sameSpeaker = (a, b) => {
    const normalized = s => (/^(?:女[士]?|Woman|W)$/i.test(s) ? "W" : /^(?:男[士]?|Man|M)$/i.test(s) ? "M" : s);
    return normalized(a) === normalized(b);
  };
  function turns(rows, inline) {
    const segments = [];
    let pending = null;
    for (const row of rows) {
      const s = row.s;
      if (!s || /^(?:在线听力|原文中文译文|录音原文|听力原文|Section\s+[ABC]|Questions?\s+\d|^\d{1,2}$)/i.test(s) ||
          directions(s) || marker(s) || endMatter(s)) continue;
      const { speaker, text } = speakerLine(s);
      if (chinese(text)) {
        if (inline && pending && (!speaker || sameSpeaker(speaker, pending.speaker))) pending.zh += text;
      } else if (english(text)) {
        const numbered = /^(?:P?\d{1,2})[.)]?\s+/.test(s);
        if (inline && pending && !pending.zh && !speaker && !numbered) {
          pending.en += " " + text;
          continue;
        }
        pending = { en: text, zh: "" };
        if (speaker) pending.speaker = speaker;
        // A timestamp belongs to this row only when the transcript element
        // itself supplies one. Group seek buttons are handled separately.
        const timed = row.node?.closest?.("[data-start], [data-start-time]");
        if (timed && timed.textContent.length <= s.length + 15) {
          const raw = attr(timed, "data-start") || attr(timed, "data-start-time");
          if (/^\d+(?:\.\d+)?$/.test(raw)) pending.start = Number(raw);
        }
        segments.push(pending);
      }
    }
    return segments;
  }

  function transcript(rows, isVariant) {
    if (!isVariant) return turns(before(rows, r => !!questionMark(r.s)), true);
    const text = after(rows, r => /^听力原文\s*[·：:]/.test(r.s));
    if (!text.length) return [];
    const divider = text.findIndex(r => /^原文中文译文|^中文译文/.test(r.s));
    if (divider < 0) return turns(text, false);
    const en = turns(text.slice(0, divider), false);
    const zh = text.slice(divider + 1).map(r => speakerLine(r.s)).filter(r => chinese(r.text));
    if (!en.length || !zh.length) return en;
    if (en.length === zh.length && en.every((x, i) => x.speaker && sameSpeaker(x.speaker, zh[i].speaker))) {
      return en.map((x, i) => ({ ...x, zh: zh[i].text }));
    }
    // The source supplies two full blocks. Without matching speaker turns,
    // a single bilingual recording group is the smallest supported alignment.
    return [{ en: en.map(x => (x.speaker ? x.speaker + ": " : "") + x.en).join(" "),
      zh: zh.map(x => (x.speaker ? x.speaker + "：" : "") + x.text).join("") }];
  }

  function listeningUnits(rows, keys, info, page, catalogueAudio) {
    const bounds = [], variant = page.host === VARIANT;
    for (const [i, r] of rows.entries()) {
      const g = range(r.s);
      if ((g && +g[1] > 0 && +g[2] <= 25) ||
          (variant && /^(?:Conversation|Passage|Recording|Lecture)\s+(?:One|Two|Three|\d)$/i.test(r.s))) bounds.push(i);
    }
    if (!bounds.length && rows.some(r => questionMark(r.s) || r.n)) bounds.push(0);
    const allMedia = rows.filter(r => r.audio).map(r => r.audio);
    const unique = [...new Set(allMedia)];
    const clips = allMedia.length === bounds.length && unique.length === bounds.length;
    // Lazynote prints a player per recording. A lone surviving clip on a
    // partial page cannot establish a full-paper track for the other groups.
    const longTrack = unique.length === 1 && page.host !== LAZY ? unique[0] : catalogueAudio;
    const result = [];
    for (let i = 0; i < bounds.length; i++) {
      const group = rows.slice(bounds[i], bounds[i + 1] ?? rows.length);
      const qRows = variant ? before(group, r => /^听力原文\s*[·：:]/.test(r.s)) : group;
      const numbers = qRows.map(r => +(questionMark(r.s)?.[1] || r.n)).filter(n => n > 0 && n <= 25);
      const span = range(group[0].s);
      if (!span && !numbers.length) continue;
      const lo = span ? +span[1] : Math.min(...numbers), hi = span ? +span[2] : Math.max(...numbers);
      const kind = lo <= 8 ? "长对话" : lo <= 15 ? "听力篇章" : "讲座与讲话";
      const item = exercise(info, page, "listening", "listening-" + lo, kind + " · 第 " + lo + "–" + hi + " 题", kind, "第 " + lo + "–" + hi + " 题");
      item.questions = readQuestions(qRows, lo, hi, null, keys, true);
      if (page.unit === "listening" || variant) item.segments = transcript(group.slice(span || variant ? 1 : 0), variant);
      if (clips && page.host === LAZY) { item.audio = allMedia[i]; item.audioScope = "clip"; }
      else if (longTrack) { item.audio = longTrack; item.audioScope = "paper"; }
      const cue = group.find(r => r.cue !== undefined);
      if (cue && page.host === NJU && unique.length === 1 && item.audio === unique[0]) item.audioStart = cue.cue;
      if (!item.audio || (item.audioScope === "paper" && page.host === LAZY)) {
        for (const s of item.segments) delete s.start;
      }
      if (item.questions.length || item.segments.length || item.audio) result.push(item);
    }
    return result;
  }

  function reference(rows, match) {
    let index = rows.findIndex(r => match.test(r.s));
    if (index < 0) return "";
    // A self-test rubric may repeat the question and then explicitly introduce
    // the model on its own line. Start from that inner label when present.
    for (let j = index + 1; j < rows.length; j++) {
      if (match.test(rows[j].s) && /[:：]\s*$/.test(rows[j].s)) index = j;
    }
    const lines = [];
    for (const { s } of rows.slice(index + 1)) {
      if (!s) continue;
      if (marker(s) || endMatter(s) || /^(?:翻译要点|范文译文|审题|写作思路|题目回顾|题目原文|Part\s+[IV]+)\b/i.test(s)) {
        if (lines.length) break;
        continue;
      }
      if (chinese(s) || /^逐[段句]|^参考|^第\s*\d+\s*[段句]/.test(s)) { if (lines.length) break; continue; }
      if (!english(s) || directions(s)) continue;
      lines.push(s);
    }
    return lines.join(" ");
  }

  function subjective(rows, module, info, page) {
    const writing = module === "writing";
    const title = writing ? "短文写作" : "段落翻译";
    const item = exercise(info, page, module, writing ? "part1" : "part-iv", title, title, writing ? "写作题目" : "汉译英");
    const original = before(rows, r => /^(?:〖参考|参考译文|评卷标准|写作范文|参考范文|逐句解析)/.test(r.s));
    const dir = original.findIndex(r => directions(r.s));
    if (writing) {
      const promptRows = dir >= 0 ? original.slice(dir) : after(original, r => r.s === "题目");
      item.prompt = promptRows.filter(r => english(r.s) || directions(r.s)).map(r => r.s).join(" ");
      if (!item.prompt) return null;
      const model = reference(rows, /^(?:〖参考范文|参考范文[：:]?$|写作范文)/);
      if (model) item.model = model;
    } else {
      const passage = (dir >= 0 ? original.slice(dir + 1) : original)
        .map(r => r.s).filter(s => chinese(s) && s.length > 8 && !/^英语六级|^真题卷|^本页|^本题|^本卷/.test(s)).join("");
      if (!passage) return null;
      const en = reference(rows, /^(?:参考译文|整篇参考英译定稿)[：:]?$/);
      item.segments = [{ zh: passage, en }];
      // Prefer independently labelled matched sentences only when they cover
      // the complete original in order, including its first and last lines.
      const pairs = [], study = after(rows, r => r.s === "逐句解析");
      let pair = null, take = false;
      for (const { s } of study) {
        const m = questionMark(s);
        if (m && chinese(m[2])) { pair = { zh: m[2], en: "" }; pairs.push(pair); take = false; }
        else if (s === "〖译文〗") take = true;
        else if (s && take) { if (pair && english(s)) pair.en = s; take = false; }
      }
      const comparable = s => s.replace(/[\s\p{P}\p{S}]/gu, "").toLowerCase();
      if (pairs.length && pairs.every(p => p.en) && comparable(pairs.map(p => p.zh).join("")) === comparable(passage)) item.segments = pairs;
    }
    return item;
  }

  function partsOf(rows) {
    const out = empty();
    let module = "";
    const start = rows.findIndex(r => r.s === "整卷试卷排版");
    for (const row of rows.slice(start + 1)) {
      if (module && endMatter(row.s)) break;
      const part = row.s.length < 115 && row.s.match(/^Part\s+(IV|III|II|I)\b/i);
      if (part) {
        module = { I: "writing", II: "listening", III: "reading", IV: "translation" }[part[1].toUpperCase()];
        if (module === "reading") out.reading.push(row);
      } else if (/^Section\s+[ABC]\s+(?:选词|匹配题|仔细阅读|段落匹配)/i.test(row.s)) {
        module = "reading"; out.reading.push(row);
      } else if (module) out[module].push(row);
    }
    return out;
  }

  function parse(html, paper, original) {
    const { doc, info, page, identified } = prepare(html, paper, original);
    const track = media(paper.audio, undefined, true);
    const rows = rowsOf(doc.querySelector("main") || doc, page.url);
    const keys = keyMap(doc), bundle = empty();
    const add = (m, item) => { if (item) bundle[m].push(item); };
    if (page.unit === "paper") {
      const parts = partsOf(rows);
      add("writing", subjective(parts.writing, "writing", info, page));
      bundle.listening = listeningUnits(parts.listening, keys, info, page, track);
      splitReading(parts.reading).forEach((unit, i) => add("reading", readingUnit(unit, i, keys, info, page)));
      add("translation", subjective(parts.translation, "translation", info, page));
    } else {
      const dir = rows.findIndex(r => directions(r.s));
      const body = dir < 0 ? [] : before(rows.slice(dir), r => endMatter(r.s));
      if (page.unit === "listening") bundle.listening = listeningUnits(body, keys, info, page, track);
      else if (READING.includes(page.unit)) add("reading", readingUnit(body, READING.indexOf(page.unit), keys, info, page));
      else {
        const m = page.unit === "part1" ? "writing" : "translation";
        add(m, subjective(body, m, info, page));
      }
    }
    if (page.host === VARIANT) {
      const note = rows.find(r => /^(?:说明|注)[：:]/.test(r.s) && /共用|相同|同第|共享|合并|残[页卷]/.test(r.s));
      if (note) bundle.sourceNote = note.s.slice(0, 350);
      const explanations = new Map();
      for (const { s } of after(rows, r => r.s === "每题解析")) {
        const m = s.match(/^(\d{1,2})[.．]\s*([A-Z])\s*[-—–]\s*(.+)$/u);
        if (m) explanations.set(+m[1], { l: m[2], text: m[3] });
      }
      for (const ex of [...bundle.listening, ...bundle.reading]) for (const q of ex.questions) {
        const why = explanations.get(q.number);
        if (why && keys.get(q.number) === why.l && q.answer !== null) q.explanation = why.text;
      }
    }
    const links = new Map();
    if (page.host === LAZY && page.unit === "paper") {
      for (const a of doc.querySelectorAll("a[href]")) {
        const dest = source(attr(a, "href"), info, page.url);
        if (!dest || dest.host !== LAZY || dest.url === page.url) continue;
        if (dest.unit === "paper" || dest.url.includes("/sections/")) links.set(dest.unit, dest);
      }
    }
    return { bundle, links, info, page, identified };
  }

  function bilingualReading(original, annotated) {
    if (!original.length) return annotated;
    // Reconcile by actual source text. A detail page can group multiple print
    // paragraphs or end early; untranslated portions of the print edition survive.
    const comparable = s => s.replace(/\s|[\p{P}\p{S}]/gu, "").toLowerCase();
    const fingerprint = original.map(s => comparable(s.en));
    const combined = [];
    let cursor = 0;
    for (const seg of annotated) {
      if (!seg.en || !seg.zh) continue;
      const target = comparable(seg.en);
      let matched = false;
      for (let i = cursor; i < original.length && !matched; i++) {
        if (!target.startsWith(fingerprint[i])) continue;
        let joined = "";
        for (let j = i; j < original.length && joined.length < target.length; j++) {
          joined += fingerprint[j];
          if (joined === target) {
            combined.push(...original.slice(cursor, i), seg);
            cursor = j + 1; matched = true; break;
          }
        }
      }
    }
    return combined.concat(original.slice(cursor));
  }

  function enrich(base, detail) {
    for (const module of MODULES) for (const incoming of detail[module]) {
      const item = base[module].find(x => x.id === incoming.id);
      if (!item) { base[module].push(incoming); continue; }
      const questions = new Map(item.questions.map(q => [q.number, q]));
      for (const q of incoming.questions) {
        const old = questions.get(q.number);
        if (!old) { questions.set(q.number, q); continue; }
        if (old.options.length !== q.options.length ||
            old.options.some((value, i) => trim(value).toLowerCase() !== trim(q.options[i]).toLowerCase())) continue;
        if (!/^第 \d+ (题|空)/u.test(q.stem)) old.stem = q.stem;
        if (q.explanation) old.explanation = q.explanation;
        if (q.answer !== null) old.answer = old.answer === null || old.answer === q.answer ? q.answer : null;
      }
      item.questions = [...questions.values()].sort((a, b) => a.number - b.number);
      if (module === "reading") {
        item.segments = bilingualReading(item.segments, incoming.segments);
      } else if (incoming.segments.length && (!item.segments.length || incoming.segments.some(s => s.zh && s.en))) {
        item.segments = incoming.segments;
      }
      if (incoming.model) item.model = incoming.model;
      if (incoming.prompt) item.prompt = incoming.prompt;
      if (incoming.audio && (incoming.audioScope === "clip" || !item.audio)) {
        item.audio = incoming.audio; item.audioScope = incoming.audioScope;
      }
      item.sourceUrl = incoming.sourceUrl;
    }
  }

  function finish(bundle, paper, info, url, notes) {
    const track = media(paper.audio, undefined, true);
    if (track && !bundle.listening.length) {
      const item = exercise(info, { url }, "listening", "listening-paper", "整卷听力", "整卷录音", "按原卷播放");
      item.audio = track; item.audioScope = "paper"; bundle.listening.push(item);
    }
    for (const item of bundle.listening) {
      if (!item.audio && track) { item.audio = track; item.audioScope = "paper"; }
      if (item.audioScope === "paper") item.subtitle += " · 整卷录音";
      if (Number.isFinite(item.audioStart)) {
        item.subtitle += " · 来源起点 " + Math.floor(item.audioStart / 60) + ":" + String(item.audioStart % 60).padStart(2, "0");
      }
    }
    if (!count(bundle)) throw new Error("所选来源未提供可识别的练习或可用的目录音轨。可打开本套原卷或导入保存的整卷网页。");
    const questions = [...bundle.reading, ...bundle.listening].flatMap(x => x.questions);
    const segments = bundle.listening.flatMap(x => x.segments);
    const passages = bundle.reading.flatMap(x => x.segments);
    const a = { questions: questions.length, keyed: questions.filter(q => q.answer !== null).length,
      recordings: bundle.listening.filter(x => x.audio).length,
      transcripts: bundle.listening.filter(x => x.segments.length).length,
      listeningGroups: segments.length, listeningBilingual: segments.filter(s => s.zh && s.en).length,
      timedGroups: segments.filter(s => Number.isFinite(s.start)).length,
      groupCues: bundle.listening.filter(x => Number.isFinite(x.audioStart)).length,
      readingGroups: passages.length, readingBilingual: passages.filter(s => s.en && s.zh).length,
      translationReferences: bundle.translation.filter(x => x.segments.some(s => s.en && s.zh)).length,
      writingModels: bundle.writing.filter(x => x.model).length };
    const details = [...notes];
    if (bundle.sourceNote) details.push(bundle.sourceNote);
    if (bundle.listening.length) {
      details.push(a.transcripts ? "听力按原文话轮或段落分组，" + a.listeningBilingual + "/" + a.listeningGroups + " 组有中文。" : "本次没有可核对的听力文字稿。");
      if (a.recordings) details.push(a.timedGroups ? "有 " + a.timedGroups + " 组带来源时间。" :
        (a.groupCues ? a.groupCues + " 个录音题组有来源起点，无逐句时间。" : "来源未提供可核对的逐句时间。"));
    }
    if (a.readingGroups) details.push("阅读保留来源段落，" + a.readingBilingual + "/" + a.readingGroups + " 组有中英对照。");
    if (a.questions) details.push("客观题 " + a.keyed + "/" + a.questions + " 题有可核对的答案。");
    if (bundle.translation.length || bundle.writing.length) details.push("参考译文 " + a.translationReferences + " 篇，参考范文 " + a.writingModels + " 篇。");
    bundle.sourceUrl = url; bundle.availability = a; bundle.notice = details.join(" ");
    return bundle;
  }

  function fetchBudget() {
    return { until: Date.now() + 45000, bytes: 0, pages: 0, directFirst: location.protocol === "file:" };
  }
  async function responseText(response, budget, accepted = ["text/plain", "text/html", "application/xhtml+xml"]) {
    if (!response.ok) throw new Error("HTTP " + response.status);
    const type = (response.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
    if (type && !accepted.includes(type)) throw new Error("来源未返回所需格式。");
    if (+response.headers.get("Content-Length") > MAX_PAGE) throw new Error("来源页面过大。");
    if (!response.body?.getReader) {
      const bytes = await response.arrayBuffer();
      budget.bytes += bytes.byteLength;
      if (bytes.byteLength > MAX_PAGE || budget.bytes > MAX_TOTAL) throw new Error("超出读取大小限制。");
      return new TextDecoder().decode(bytes);
    }
    const reader = response.body.getReader(), decoder = new TextDecoder();
    const pieces = [];
    let size = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.length; budget.bytes += value.length;
        if (size > MAX_PAGE || budget.bytes > MAX_TOTAL) { await reader.cancel(); throw new Error("超出读取大小限制。"); }
        pieces.push(decoder.decode(value, { stream: true }));
      }
      pieces.push(decoder.decode()); return pieces.join("");
    } finally { reader.releaseLock(); }
  }

  async function fetchPage(dest, paper, budget) {
    if (++budget.pages > 15) throw new Error("已达单套页数限制。");
    const address = dest.mirror || dest.url;
    const proxy = "/api/source?url=" + encodeURIComponent(address);
    const http = /^https?:$/.test(location.protocol);
    const routes = http ? (budget.directFirst ? [address, proxy] : [proxy, address]) : [address];
    let failure;
    for (const url of routes) {
      const remaining = budget.until - Date.now();
      if (remaining <= 0 || budget.bytes >= MAX_TOTAL) break;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(5000, remaining));
      try {
        const response = await fetch(url, { method: "GET", credentials: "omit", referrerPolicy: "no-referrer",
          cache: "no-store", redirect: "error", mode: url === proxy ? "same-origin" : "cors",
          headers: { Accept: "text/html, text/plain;q=0.9" }, signal: controller.signal });
        const parsed = parse(await responseText(response, budget), paper, dest.url);
        if (parsed.page.url !== dest.url || (!count(parsed.bundle) && !parsed.links.size)) {
          throw new Error("来源网页没有本套可识别的题面。");
        }
        budget.directFirst = url === address;
        return parsed;
      } catch (err) { failure = err; }
      finally { clearTimeout(timer); }
    }
    throw failure || new Error("来源读取超时。");
  }

  function textScore(bundle) {
    let score = (bundle.writing.some(x => x.prompt) ? 1 : 0) + (bundle.translation.some(x => x.segments.some(s => s.zh)) ? 1 : 0);
    const sizes = [10, 10, 5, 5];
    for (const [i, key] of READING.entries()) {
      const item = bundle.reading.find(x => x.id.endsWith("-" + key));
      if (item?.segments.some(s => s.en)) {
        const ready = item.questions.filter(q => i === 0 ? q.options.length === 15 : i === 1 ? q.options.length >= 2 : q.options.length === 4);
        score += 0.5 + 0.5 * Math.min(1, ready.length / sizes[i]);
      }
    }
    return score;
  }

  function earlyWordUrl(info) {
    const mm = String(info.m).padStart(2, "0");
    const name = info.y + "年" + mm + "月六级真题（第" + info.n + "套）.docx";
    return "https://" + RAW + "/OyamaMeek/CET-question-bank/main/CET/6/" + info.y + "/" + mm + "/" + encodeURIComponent(name);
  }

  function wordPaper(text, paper, info) {
    if (typeof text !== "string" || text.length > MAX_PAGE) throw new Error("Word 原卷正文无法读取。");
    const lines = text.split(/\r?\n/).map(trim).filter(Boolean);
    const cover = lines.slice(0, 15).join(" ").match(/(20\d\d)年\s*(\d+)月\s*第\s*([123])套/);
    if (!cover || +cover[1] !== info.y || +cover[2] !== info.m || +cover[3] !== info.n) throw new Error("原卷封面的套次不符。");
    const page = {url: earlyWordUrl(info), host: RAW, unit: "paper"};
    const rows = lines.map(line => {
      const heading = line.match(/\bPart\s*(IV|III|II|I)\s*(Writing|Listening|Reading|Translation)/i);
      return {s: heading ? "Part " + heading[1].toUpperCase() + " " + heading[2] : cleanText(line)};
    });
    const parts = partsOf(rows), bundle = empty(), keys = new Map();
    const writing = subjective(parts.writing, "writing", info, page), translation = subjective(parts.translation, "translation", info, page);
    if (writing) bundle.writing.push(writing);
    if (translation) bundle.translation.push(translation);
    bundle.listening = listeningUnits(parts.listening, keys, info, page, media(paper.audio, undefined, true));
    for (const [index, unit] of splitReading(parts.reading).entries()) {
      let body = [];
      for (const {s} of unit) {
        if (index === 0 && /^[A-O]\s*[)）]/.test(s)) {
          const bankLine=s.replace(/(^|\s)([A-O])\s+(?=[a-z][a-z'-]*\b)/g, "$1$2) ");
          for (const m of bankLine.matchAll(/([A-O])\s*[)）]\s*([A-Za-z'-]+?)(?=\s*[A-O]\s*[)）]|\s|$)/g)) body.push({s:m[1] + ") " + m[2]});
        } else if (index === 0 && !directions(s) && !range(s)) {
          body.push({s: s.replace(/(?<!\d)[\s_[（(]*(2[6-9]|3[0-5])(?!\d)[\s_\]）)]*/g, " [$1] ")});
        } else body.push({s: index === 1 ? s.replace(/^([A-Z])[.．、]\s*/, "$1) ") : s});
      }
      const reading = readingUnit(body, index, keys, info, page);
      if (reading) bundle.reading.push(reading);
    }
    return { page, bundle, identified: true, links: new Map() };
  }

  async function cachedPaper(paper, info, budget) {
    if (location.hostname !== "127.0.0.1" || location.port !== "18616") return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch("/api/paper-text?id=" + encodeURIComponent("cet6-" + info.slug),
        { mode: "same-origin", credentials: "omit", cache: "no-store", signal: controller.signal });
      const cache = JSON.parse(await responseText(response, budget, ["application/json"]));
      if (info.y <= 2018 && cache.url === earlyWordUrl(info) && typeof cache.docx === "string") {
        const zip = new Blob([Uint8Array.from(atob(cache.docx), ch => ch.charCodeAt(0))]);
        return wordPaper(await docxText(zip), paper, info);
      }
      const dest = source(cache.url, info);
      if (!dest || dest.unit !== "paper") return null;
      const result = parse(cache.html, paper, dest.url);
      if (!result.identified || result.page.url !== dest.url) return null;
      return result;
    } catch { return null; } finally { clearTimeout(timer); }
  }

  async function readSections(parsed, paper, budget) {
    const units = UNIT_NAMES.map(k => parsed.links.get(k)).filter(Boolean);
    let next = 0, missed = 0;
    // Each linked analysis page serves an entire section. Never follow further
    // links from it, visit another set, or request media/PDFs during import.
    async function worker() {
      while (next < units.length) {
        const unit = units[next++];
        try { enrich(parsed.bundle, (await fetchPage(unit, paper, budget)).bundle); }
        catch { missed++; }
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, units.length) }, worker));
    return missed;
  }

  async function getWordPaper(paper, info) {
    const raw=earlyWordUrl(info);
    const routes=location.hostname==="127.0.0.1"&&location.port==="18616"
      ? ["/api/material?id="+encodeURIComponent(paper.id)+"&kind=word",raw] : [raw];
    for (const url of routes) {
      const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),6000);
      try {
        const res=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",signal:ctrl.signal});
        if (!res.ok || +res.headers.get("Content-Length")>2*1024*1024) continue;
        const file=await res.blob();
        if (file.size<=2*1024*1024) return wordPaper(await docxText(file),paper,info);
      } catch { /* Another exact-set route can still be available. */ }
      finally {clearTimeout(timer);}
    }
    return null;
  }

  async function load(paper, info) {
    const notes = [], budget = fetchBudget();
    let parsed = await cachedPaper(paper, info, budget);
    const fromDisk = parsed;
    const lazy = "https://" + LAZY + "/cet6/paper/" + info.slug + "/";
    const variantPath = "exam/" + info.compact.slice(0, 6) + "/set" + info.n + ".html";
    const variant = source("https://" + VARIANT + "/cet6/" + variantPath, info);
    const addresses = [paper.url, paper.practice, ...(info.y >= 2019 ? [variant.url] : []), lazy];
    const candidates = [...new Set(addresses)].map(u => source(u, info)).filter(Boolean);
    if (info.y >= 2019) candidates.push({ ...variant, mirror: "https://raw.githubusercontent.com/jlshdsdk/cet6/main/" + variantPath });
    let missed = 0;
    for (const dest of candidates) {
      if (parsed && textScore(parsed.bundle) === 6) break;
      if (budget.until <= Date.now()) break;
      try {
        let result = await fetchPage(dest, paper, budget);
        const fullPage = result.links.get("paper");
        if (fullPage && textScore(result.bundle) < 6) {
          try {
            const full = await fetchPage(fullPage, paper, budget);
            if (textScore(full.bundle) >= textScore(result.bundle)) result = full;
          } catch { /* Section links can still supply the text. */ }
        }
        const incomplete = await readSections(result, paper, budget);
        // Keep one coherent edition. Providers can number the same month's papers differently.
        if (count(result.bundle) && (!parsed || textScore(result.bundle) > textScore(parsed.bundle))) {
          parsed = result; missed = incomplete;
        }
      } catch { /* Try the next provider for this exact date and set. */ }
    }
    if (info.y <= 2018 && !fromDisk && (!parsed || textScore(parsed.bundle)<6) && typeof docxText==="function") {
      const word=await getWordPaper(paper,info);
      if(word && (!parsed || textScore(word.bundle)>textScore(parsed.bundle)))parsed=word;
    }
    if (!parsed || !count(parsed.bundle)) return finish(empty(), paper, info, paper.url || "",
      ["本次只取得目录录音。阅读、翻译和作文题面未能载入，可点「补齐本套题目」重试。"]);
    if (parsed === fromDisk) notes.push("已读取本机保存的本套真题。");
    if (missed) notes.push(missed + " 个分题型解析页未载入，已保留可读题面。");
    const names = { [LAZY]: "懒笔记", [NJU]: "南京大学", [VARIANT]: "CET-6 真题自学", [RAW]: "CET Question Bank 原卷" };
    notes.unshift("来源为" + names[parsed.page.host] + "。");
    return finish(parsed.bundle, paper, info, parsed.page.url, notes);
  }

  window.CET_loadPaper = async function (paper) {
    const info = identity(paper);
    const installed = window.CET_PAPER_BANK?.["cet6-" + info.slug];
    if (installed) return structuredClone(installed);
    const id = JSON.stringify([info.slug, paper.url, paper.practice, paper.audio]);
    if (!active.has(id)) active.set(id, load(paper, info).finally(() => active.delete(id)));
    return active.get(id);
  };
  window.CET_parsePaperHTML = function (html, paper, sourceUrl) {
    const { bundle, info, page, identified } = parse(html, paper, sourceUrl);
    if (!identified) throw new Error("保存的网页缺少可核对的原始地址或试卷年月套号。");
    return finish(bundle, paper, info, page.url, [count(bundle) ? "已从保存的网页载入。" : "保存的网页未含可识别的题面，仅载入本套目录音轨。"]);
  };
})();
