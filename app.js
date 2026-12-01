/* =========================================================
 * 6학년 10단원 · How often do you ___? · 얼마나 자주 하는지 묻고 답하기 웹 앱
 * - 음성 출력: Web Speech API (SpeechSynthesis)
 * - 단어 클릭: 단어 발음 + 뜻 풍선(popup)
 * - 그림: Canva로 만든 활동 그림 images/활동id.png (없으면 이모지)
 * - ❓ 1. 질문 고르기(교과서 밖 질문 3개, 📘 교과서 질문은 듣기용) → ✍️ 2. 대답 만들기(수준·빈도, 📝 워크시트에 적기)
 *   → 🎤 3. 연습하기(🎙️ 연습하기 · 🎭 역할극 · 👫 짝 활동 카드)
 *   → ✏️ 4. 친구 대답 쓰기(He / She 바꿔 쓰기 · 3인칭 -s 규칙 · 내가 쓴 문장 고쳐 보기)
 * ========================================================= */

/* ---------- 음성 합성 (TTS) ---------- */
const synth = window.speechSynthesis;
let enVoice = null;
let speakRate = 0.85;

function pickVoice() {
  const voices = synth.getVoices();
  enVoice =
    voices.find(v => /en[-_]US/i.test(v.lang)) ||
    voices.find(v => /^en/i.test(v.lang)) ||
    null;
  const status = document.querySelector(".toolbar #voice-status");
  if (status) {
    status.textContent = enVoice ? `음성: ${enVoice.name}` : "영어 음성을 찾는 중...";
  }
}
pickVoice();
if (synth.onvoiceschanged !== undefined) synth.onvoiceschanged = pickVoice;

function speak(text, rate, onStart, onEnd) {
  if (!synth) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = rate || speakRate;
  u.pitch = 1.05;
  if (enVoice) u.voice = enVoice;
  if (onStart) u.onstart = onStart;
  if (onEnd) u.onend = onEnd;
  synth.speak(u);
}

/* ---------- 단어 뜻 풍선(popup) ---------- */
const popup = document.createElement("div");
popup.className = "word-popup hidden";
popup.innerHTML = `
  <div class="wp-word"></div>
  <div class="wp-meaning"></div>
  <button class="wp-listen">단어 다시 듣기</button>`;
document.body.appendChild(popup);

popup.querySelector(".wp-listen").addEventListener("click", e => {
  e.stopPropagation();
  if (popup.dataset.word) speak(popup.dataset.word, 0.8);
});

function wordKey(raw) { return raw.replace(/[.,!?]+$/, "").toLowerCase(); }

function showWordPopup(wordEl, rawWord) {
  const key = wordKey(rawWord);
  const plain = rawWord.replace(/[.,!?]+$/, "");
  const meaning = WORD_MEANINGS[key] || WORD_MEANINGS[plain] || "(뜻 정보 없음)";
  popup.dataset.word = plain;
  popup.querySelector(".wp-word").textContent = plain;
  popup.querySelector(".wp-meaning").textContent = meaning;

  popup.classList.remove("hidden");
  const r = wordEl.getBoundingClientRect();
  const pw = popup.offsetWidth;
  let left = r.left + r.width / 2 - pw / 2 + window.scrollX;
  left = Math.max(8, Math.min(left, window.innerWidth - pw - 8));
  popup.style.left = left + "px";
  popup.style.top = (r.bottom + 8 + window.scrollY) + "px";

  speak(plain, 0.8);
}

function hidePopup() { popup.classList.add("hidden"); }
document.addEventListener("click", e => {
  if (!popup.contains(e.target) && !e.target.classList.contains("word")) hidePopup();
});

/* ---------- 클릭 가능한 단어로 문장 만들기 ---------- */
function buildWords(sentence) {
  const frag = document.createDocumentFragment();
  sentence.split(/\s+/).forEach((w, i) => {
    if (i > 0) frag.appendChild(document.createTextNode(" "));
    const span = document.createElement("span");
    span.className = "word";
    span.textContent = w;
    span.addEventListener("click", e => {
      e.stopPropagation();
      showWordPopup(span, w);
    });
    frag.appendChild(span);
  });
  return frag;
}

/* ===========================================================
 * 🖼️ 그림 (Canva로 만든 그림: images/활동id.png, 없으면 이모지)
 * =========================================================== */
const imgSrc = item => item.photo || (item.id ? `images/${item.id}.png` : "");

function makeVisual(item, cls) {
  const box = document.createElement("div");
  box.className = "visual" + (cls ? " " + cls : "");
  const em = document.createElement("div");
  em.className = "emoji";
  em.textContent = item.emoji;
  box.appendChild(em);
  const src = imgSrc(item);
  if (!src) return box;
  const img = new Image();
  img.className = "photo";
  img.alt = item.q || "";
  img.decoding = "async";
  img.addEventListener("load", () => box.classList.add("has-photo"));
  img.addEventListener("error", () => img.remove());
  img.src = src;
  box.appendChild(img);
  return box;
}

const findAct = id => ACTIVITIES.find(a => a.id === id) || null;
const catLabel = key => (ACT_CATS.find(c => c.key === key) || {}).label || "";
const rand = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* 잠깐 떴다 사라지는 알림 */
let toastTimer = null;
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
}

/* ===========================================================
 * 🔁 빈도 문장 만들기
 *  sel = { n, per, every, adv, extra, reason }
 * =========================================================== */
const questionEn = a => `How often do you ${a.q}?`;
const questionKo = a => `너는 얼마나 자주 ${a.koQ}?`;

function freqEn(sel) {
  if (sel.every) return EVERY[sel.every].en;
  if (sel.n && sel.per) return `${NUM_EN[sel.n]} ${PERIODS[sel.per].en}`;
  return "";
}
function freqKo(sel) {
  if (sel.every) return EVERY[sel.every].ko;
  if (sel.n && sel.per) return `${PERIODS[sel.per].ko} ${NUM_KO[sel.n]} 번`;
  return "";
}
const advOf = sel => sel.adv ? ADVERBS.find(x => x.key === sel.adv) : null;
const isNever = sel => sel.adv === "never";
const hasFreq = sel => !!(sel.every || (sel.n && sel.per));
const isComplete = sel => hasFreq(sel) || !!sel.adv;

/* 일주일 기준 횟수 (반응 고르기 · 그림에 사용) */
function perWeek(sel) {
  if (isNever(sel)) return 0;
  if (sel.every) return EVERY[sel.every].perWeek;
  if (sel.n && sel.per) return sel.n * PERIODS[sel.per].perWeek;
  const ad = advOf(sel);
  return ad ? ad.perWeek : 0;
}

/* 대답 첫 문장: I (usually) brush my teeth twice a day (after meals). */
function answerMain(a, sel) {
  const ad = advOf(sel);
  const parts = ["I"];
  if (ad) parts.push(ad.en);
  parts.push(a.a);
  if (!isNever(sel) && hasFreq(sel)) parts.push(freqEn(sel));
  const ex = sel.extra && EXTRAS.find(x => x.key === sel.extra);
  if (ex) parts.push(ex.en);
  return parts.join(" ") + ".";
}
function answerEn(a, sel) {
  const r = sel.reason && REASONS.find(x => x.key === sel.reason);
  return answerMain(a, sel) + (r ? " " + r.en : "");
}
/* 한국어: 나는 (보통) (식사 후에) 하루에 두 번 이를 닦아. */
function negKo(koA) {
  const words = koA.split(" ");
  let last = words.pop();
  if (last.length > 1 && last.endsWith("해")) { words.push(last.slice(0, -1)); last = "해"; }
  return [...words, "전혀 안", last].join(" ");
}
function answerKo(a, sel) {
  const ad = advOf(sel);
  const ex = sel.extra && EXTRAS.find(x => x.key === sel.extra);
  const r = sel.reason && REASONS.find(x => x.key === sel.reason);
  const parts = ["나는"];
  if (ad && !isNever(sel)) parts.push(ad.ko);
  if (ex) parts.push(ex.ko);
  if (!isNever(sel) && hasFreq(sel)) parts.push(freqKo(sel));
  parts.push(isNever(sel) ? negKo(a.koA) : a.koA);
  return parts.join(" ") + "." + (r ? " " + r.ko : "");
}

/* 친구의 반응 : Good for you! / You should ~ more (less) often. → I'll try. */
const NICE = [
  { en: "Sounds fun!", ko: "재미있겠다!" },
  { en: "That's great!", ko: "멋지다!" },
  { en: "Wow, cool!", ko: "와, 멋져!" },
];
function reaction(a, sel) {
  const pw = perWeek(sel), rule = a.rule || {};
  if (rule.good != null) {
    if (pw >= rule.good - 1e-9) return { en: "Good for you!", ko: "잘하고 있구나!", mood: "good" };
    return { en: `You should ${a.q} more often.`, ko: `너는 더 자주 ${a.koA}야 해.`, mood: "more", tryIt: true };
  }
  if (rule.less != null) {
    if (pw > rule.less + 1e-9) return { en: `You should ${a.q} less often.`, ko: "너는 그걸 조금 덜 해야 해.", mood: "less", tryIt: true };
    return { en: "Good for you!", ko: "잘하고 있구나!", mood: "good" };
  }
  if (pw === 0) return { en: "Really? You should try it!", ko: "정말? 한번 해 봐!", mood: "more", tryIt: true };
  return { ...NICE[ACTIVITIES.indexOf(a) % NICE.length], mood: "nice" };
}
const reactionKo = (a, re) => re.ko;
const TRY = { en: "I'll try.", ko: "노력해 볼게." };

/* 전체 대화(질문 + 대답 + 반응 + I'll try) */
function dialogLines(a, sel) {
  const re = reaction(a, sel);
  const lines = [
    { who: "A", en: questionEn(a), ko: questionKo(a) },
    { who: "B", en: answerEn(a, sel), ko: answerKo(a, sel) },
    { who: "A", en: re.en, ko: reactionKo(a, re) },
  ];
  if (re.tryIt) lines.push({ who: "B", en: TRY.en, ko: TRY.ko });
  return lines;
}

/* ===========================================================
 * 📅 빈도 그림 (하루 · 일주일 · 한 달 · 일 년 · 빈도부사 막대)
 * =========================================================== */
const WEEK_KO = ["월", "화", "수", "목", "금", "토", "일"];
function spread(n, cells) {
  const out = Array(cells).fill(0);
  for (let i = 0; i < n; i++) out[Math.floor(i * cells / n)]++;
  return out;
}
function freqVisual(sel, emoji, hideText) {
  const box = document.createElement("div");
  box.className = "fv";
  const title = document.createElement("div");
  title.className = "fv-title";
  const cells = document.createElement("div");
  box.append(title, cells);
  const hint = { day: "☀️ 하루", week: "🗓️ 일주일", month: "📆 한 달", year: "🎆 일 년" };
  const done = () => {
    if (hideText) {
      const ad = advOf(sel);
      title.textContent = sel.every || isNever(sel) ? "🗓️ 일주일" : sel.per ? hint[sel.per] : ad ? `📊 ${ad.pct}%` : "";
    }
    return box;
  };
  const mark = (c, k) => { c.classList.add("on"); c.querySelector(".fv-mark").textContent = k > 1 ? `${emoji}×${k}` : emoji; };
  const makeCells = (labels, cls) => {
    cells.className = "fv-cells " + cls;
    return labels.map(l => {
      const c = document.createElement("div");
      c.className = "fv-cell";
      c.innerHTML = `<span class="fv-lab">${l}</span><span class="fv-mark"></span>`;
      cells.appendChild(c);
      return c;
    });
  };

  if (isNever(sel)) {
    title.innerHTML = "🚫 <b>never</b> · 한 번도 안 해요 (0%)";
    makeCells(WEEK_KO, "week").forEach(c => c.classList.add("off"));
    return done();
  }
  if (sel.every) {
    const cs = makeCells(WEEK_KO, "week");
    if (sel.every === "everyday") { title.innerHTML = "📅 <b>every day</b> · 매일"; cs.forEach(c => mark(c, 1)); }
    else { title.innerHTML = "📅 <b>every weekend</b> · 주말마다"; mark(cs[5], 1); mark(cs[6], 1); }
    return done();
  }
  if (sel.n && sel.per) {
    const label = `<b>${freqEn(sel)}</b> · ${freqKo(sel)}`;
    if (sel.per === "day") {
      title.innerHTML = "☀️ 하루 · " + label;
      const slots = sel.n <= 3 ? ["🌅 아침", "🌞 점심", "🌙 저녁"].slice(0, Math.max(3, sel.n)) : Array.from({ length: sel.n }, (_, i) => `${i + 1}`);
      const cs = makeCells(slots.length >= sel.n ? slots : slots, "day");
      spread(sel.n, cs.length).forEach((k, i) => k && mark(cs[i], k));
    } else if (sel.per === "week") {
      title.innerHTML = "🗓️ 일주일 · " + label;
      const cs = makeCells(WEEK_KO, "week");
      spread(sel.n, 7).forEach((k, i) => k && mark(cs[i], k));
    } else if (sel.per === "month") {
      title.innerHTML = "📆 한 달 · " + label;
      const cs = makeCells(Array.from({ length: 28 }, (_, i) => `${i + 1}`), "month");
      spread(sel.n, 28).forEach((k, i) => k && mark(cs[i], k));
    } else {
      title.innerHTML = "🎆 일 년 · " + label;
      const cs = makeCells(Array.from({ length: 12 }, (_, i) => `${i + 1}월`), "year");
      spread(sel.n, 12).forEach((k, i) => k && mark(cs[i], k));
    }
    return done();
  }
  const ad = advOf(sel);
  if (ad) {
    title.innerHTML = `📊 <b>${ad.en}</b> · ${ad.ko} (${ad.pct}%)`;
    cells.className = "fv-bar";
    cells.innerHTML = `<div class="fv-bar-fill" style="width:${ad.pct}%"></div>`;
    return done();
  }
  title.textContent = "❔ 빈도를 골라요";
  makeCells(WEEK_KO, "week");
  return done();
}

/* ===========================================================
 * 🔢 수준별 예시 빈도 (묻고 답하기 카드 · 무작위 채우기)
 * =========================================================== */
function exampleSel(a, level) {
  const [n, per] = a.rec;
  const sel = { n, per };
  if (!LEVELS[level].adv) return sel;
  const pw = n * PERIODS[per].perWeek;
  sel.adv = pw >= 7 ? "always" : pw >= 3 ? "usually" : pw >= 1 ? "often" : "sometimes";
  if (ADV_EXTRA[a.id]) sel.extra = ADV_EXTRA[a.id];
  return sel;
}
const LEVEL_LABEL = { basic: "🌱 초급", mid: "🌿 중급" };
const actTag = a => (a.book ? "📘 " : a.life ? "🧒 " : "") + catLabel(a.cat);

/* ---------- 빈도 칩 (수준별) ---------- */
function chipRow(label, items, isOn, onClick, extraCls) {
  const row = document.createElement("div");
  row.className = "chip-row " + (extraCls || "");
  const lab = document.createElement("span");
  lab.className = "chip-label";
  lab.innerHTML = label;
  row.appendChild(lab);
  const wrap = document.createElement("div");
  wrap.className = "chip-wrap";
  items.forEach(it => {
    const b = document.createElement("button");
    b.className = "chip" + (isOn(it) ? " on" : "") + (it.disabled ? " disabled" : "");
    b.disabled = !!it.disabled;
    b.innerHTML = `<span class="chip-en">${it.en}</span>${it.ko ? `<span class="chip-ko">${it.ko}</span>` : ""}`;
    b.addEventListener("click", () => onClick(it));
    wrap.appendChild(b);
  });
  row.appendChild(wrap);
  return row;
}
/* sel 을 바꾸고 onChange() 를 불러요 */
function renderFreqChips(box, level, sel, onChange) {
  const L = LEVELS[level];
  box.innerHTML = "";
  const never = isNever(sel);
  if (L.adv) {
    box.appendChild(chipRow("📊 얼마나?<small>빈도부사</small>",
      ADVERBS.map(x => ({ key: x.key, en: x.en, ko: `${x.ko} ${x.pct}%` })),
      it => sel.adv === it.key,
      it => { sel.adv = sel.adv === it.key ? null : it.key; if (sel.adv === "never") { sel.n = sel.per = sel.every = null; } onChange(); },
      "row-adv"));
  }
  box.appendChild(chipRow("🔢 몇 번?",
    L.nums.map(n => ({ n, en: NUM_EN[n], ko: `${NUM_KO[n]} 번`, disabled: never })),
    it => sel.n === it.n,
    it => { sel.every = null; sel.n = sel.n === it.n ? null : it.n; onChange(); }));
  box.appendChild(chipRow("📅 언제마다?",
    L.periods.map(p => ({ p, en: PERIODS[p].en, ko: PERIODS[p].ko, disabled: never })),
    it => !sel.every && sel.per === it.p,
    it => { sel.every = null; sel.per = sel.per === it.p ? null : it.p; onChange(); }));
  if (L.every.length) {
    box.appendChild(chipRow("🔁 또는",
      L.every.map(k => ({ k, en: EVERY[k].en, ko: EVERY[k].ko, disabled: never })),
      it => sel.every === it.k,
      it => { sel.every = sel.every === it.k ? null : it.k; if (sel.every) { sel.n = null; sel.per = null; } onChange(); }));
  }
  if (L.adv) {
    box.appendChild(chipRow("➕ 언제·누구와?<small>덧붙이기</small>",
      EXTRAS.map(x => ({ key: x.key, en: x.en, ko: x.ko })),
      it => sel.extra === it.key,
      it => { sel.extra = sel.extra === it.key ? null : it.key; onChange(); }, "row-extra"));
  }
}
/* 수준을 낮추면 그 수준에 없는 빈도는 지워요 */
function fitSel(sel, level) {
  const L = LEVELS[level];
  if (sel.n && !L.nums.includes(sel.n)) sel.n = null;
  if (sel.per && !L.periods.includes(sel.per)) sel.per = null;
  if (sel.every && !L.every.includes(sel.every)) sel.every = null;
  if (!L.adv) { sel.adv = sel.extra = null; }
  sel.reason = null;
  return sel;
}

/* ---------- 몇 번 · 언제마다 중 하나만 골랐을 때 ---------- */
const BLANK = '<span class="blank">______</span>';
const filled = t => `<span class="blank filled">${t}</span>`;
function partialHtml(a, sel) {
  const ad = advOf(sel);
  const ex = sel.extra && EXTRAS.find(x => x.key === sel.extra);
  return `I ${ad ? filled(ad.en) + " " : ""}${a.a} ${sel.n ? filled(NUM_EN[sel.n]) : BLANK} ${sel.per ? filled(PERIODS[sel.per].en) : BLANK}${ex ? " " + filled(ex.en) : ""}.`;
}
function partialKo(a, sel) {
  const ad = advOf(sel), ex = sel.extra && EXTRAS.find(x => x.key === sel.extra);
  return `나는 ${ad ? ad.ko + " " : ""}${ex ? ex.ko + " " : ""}${sel.per ? PERIODS[sel.per].ko : "______"} ${sel.n ? NUM_KO[sel.n] + " 번" : "______"} ${a.koA}.`;
}

/* ---------- 말풍선 대화 ---------- */
function renderDialogue(box, a, sel, opts) {
  opts = opts || {};
  box.innerHTML = "";
  const done = a && isComplete(sel);
  const lines = !a ? [
    { who: "A", en: null, html: 'How often do you <span class="blank">________</span>?', ko: "너는 얼마나 자주 ________?" },
    { who: "B", en: null, html: 'I ________ <span class="blank">________</span>.', ko: "나는 ________ ________." },
  ] : done ? dialogLines(a, sel) : [
    { who: "A", en: questionEn(a), ko: questionKo(a) },
    { who: "B", en: null, html: partialHtml(a, sel), ko: partialKo(a, sel) },
  ];
  const rows = lines.map(ln => {
    const row = document.createElement("div");
    row.className = "br-line " + (ln.who === "A" ? "line-a" : "line-b") + (ln.en ? "" : " empty");
    const who = document.createElement("span");
    who.className = "br-who";
    who.textContent = ln.who === "A" ? (opts.whoA || "🙋 친구") : (opts.whoB || "🙆 나");
    const bub = document.createElement("div");
    bub.className = "br-bubble";
    const s = document.createElement("div");
    s.className = "br-sentence";
    if (ln.en) s.appendChild(buildWords(ln.en)); else s.innerHTML = ln.html;
    const k = document.createElement("div");
    k.className = "br-ko";
    k.textContent = ln.ko;
    bub.append(s, k);
    const sp = document.createElement("button");
    sp.className = "speak-btn small";
    sp.textContent = "🔊";
    sp.setAttribute("aria-label", "이 줄 듣기");
    sp.disabled = !ln.en;
    sp.addEventListener("click", () => ln.en && speak(ln.en));
    row.append(who, bub, sp);
    box.appendChild(row);
    return row;
  });
  return { rows, lines, done };
}
/* 대화를 한 줄씩 차례로 읽어 줘요 (말하는 줄이 빛나요) */
function playLines(rows, lines) {
  let i = 0;
  const next = () => {
    rows.forEach(r => r.classList.remove("speaking"));
    if (i >= lines.length) return;
    const row = rows[i];
    speak(lines[i].en, null, () => row && row.classList.add("speaking"), () => { i++; setTimeout(next, 250); });
  };
  next();
}

/* 카드 (그림 + 문장 + 🔊) */
function makeCard(item, opts) {
  opts = opts || {};
  const div = document.createElement("div");
  div.className = "card" + (opts.tone != null ? " tone-" + opts.tone : "");
  const sentences = item.lines || [{ en: item.en, ko: item.ko }];
  const all = sentences.map(l => l.en).join(" ");
  const speakAll = () => speak(all, null, () => div.classList.add("speaking"), () => div.classList.remove("speaking"));

  const top = document.createElement("div");
  top.className = "card-top";
  const tag = document.createElement("span");
  tag.className = "card-tag";
  tag.textContent = opts.tag || "";
  const listenAll = document.createElement("button");
  listenAll.className = "listen-all";
  listenAll.textContent = "듣기 ▶";
  listenAll.addEventListener("click", e => { e.stopPropagation(); speakAll(); });
  top.append(tag, listenAll);
  div.appendChild(top);
  if (item.id || item.emoji) {
    const v = makeVisual(item);
    v.addEventListener("click", speakAll);
    div.appendChild(v);
  }
  sentences.forEach((l, i) => {
    const box = document.createElement("div");
    box.className = "sentence-box" + (sentences.length > 1 ? (i % 2 ? " qa-a" : " qa-q") : "");
    const txt = document.createElement("div");
    txt.className = "sentence-text";
    const en = document.createElement("div");
    en.className = "en";
    if (l.label) { const lb = document.createElement("span"); lb.className = "qa-label"; lb.textContent = l.label; en.appendChild(lb); }
    en.appendChild(buildWords(l.en));
    const ko = document.createElement("div");
    ko.className = "ko";
    ko.textContent = l.ko;
    txt.append(en, ko);
    const sb = document.createElement("button");
    sb.className = "speak-btn";
    sb.setAttribute("aria-label", "문장 듣기");
    sb.textContent = "🔊";
    sb.addEventListener("click", e => { e.stopPropagation(); speak(l.en, null, () => div.classList.add("speaking"), () => div.classList.remove("speaking")); });
    box.append(txt, sb);
    div.appendChild(box);
  });
  if (opts.extra) div.appendChild(opts.extra);
  if (opts.note) {
    const n = document.createElement("div");
    n.className = "card-note";
    n.textContent = opts.note;
    div.appendChild(n);
  }
  return div;
}

/* ===========================================================
 * 내가 고른 질문과 대답 (저장)
 *  myQs = [{ id, level, sel }]  — 1. 질문 고르기에서 담고, 2. 대답 만들기에서 sel 을 채워요
 * =========================================================== */
const MAX_Q = 3;   // 워크시트 2번: 교과서 밖 질문 3개
let mode = "basic";       // 🌱 초급 · 🌿 중급 (맨 위 탭)
let qaStore = { basic: [], mid: [] };
try {
  const saved = JSON.parse(localStorage.getItem("howoften_qa2") || "null");
  if (saved) qaStore = saved;
  else qaStore.basic = JSON.parse(localStorage.getItem("howoften_qa") || "[]") || [];   // 예전 저장은 초급으로
  mode = localStorage.getItem("howoften_mode") === "mid" ? "mid" : "basic";
} catch (e) {}
["basic", "mid"].forEach(k => {
  qaStore[k] = (Array.isArray(qaStore[k]) ? qaStore[k] : []).filter(q => q && findAct(q.id) && !findAct(q.id).book).slice(0, MAX_Q)
    .map(q => ({ id: q.id, sel: fitSel(q.sel || {}, k) }));
});
let myQs = qaStore[mode];
function persist() {
  try { localStorage.setItem("howoften_qa2", JSON.stringify(qaStore)); localStorage.setItem("howoften_mode", mode); } catch (e) {}
}
const qAct = q => findAct(q.id);
const qDone = q => isComplete(q.sel);
const doneCount = () => myQs.filter(qDone).length;
const isPicked = id => myQs.some(q => q.id === id);
function updateBadges() {
  document.getElementById("q-count").textContent = `${myQs.length}/${MAX_Q}`;
  document.getElementById("a-count").textContent = `${doneCount()}/${myQs.length}`;
}
function goTab(tab) { document.querySelector(`.tab-btn[data-tab="${tab}"]`).click(); }

/* ===========================================================
 * ❓ 1. 질문 고르기 : 활동 종류별 질문 카드 → ✅ 이 질문 고르기
 * =========================================================== */
let cardCat = "all";
const CARD_CATS = [{ key: "all", label: "전체" }, { key: "book", label: "📘 교과서 표현" }, { key: "life", label: "🧒 우리 생활 20" }, ...ACT_CATS];
function toggleQuestion(a) {
  if (a.book) { speak(questionEn(a)); toast("📘 교과서 질문은 듣고 따라 말해요. 교과서 밖 질문 3개를 골라요!"); return; }
  const i = myQs.findIndex(q => q.id === a.id);
  if (i >= 0) {
    myQs.splice(i, 1);
    if (curQ >= myQs.length) curQ = Math.max(0, myQs.length - 1);
    toast(`${a.emoji} 질문을 뺐어요.`);
  } else {
    if (myQs.length >= MAX_Q) { toast(`질문은 ${MAX_Q}개까지 고를 수 있어요. 다른 질문을 빼고 골라 주세요.`); return; }
    myQs.push({ id: a.id, sel: {} });
    toast(`✅ ${questionEn(a)} → 고른 질문에 담았어요! (${myQs.length}/${MAX_Q})`);
    speak(questionEn(a));
  }
  persist();
  refreshAskCards();
  renderPicked();
  updateBadges();
}
function refreshAskCards() {
  document.querySelectorAll("#card-grid .card").forEach(c => {
    const on = isPicked(c.dataset.act);
    c.classList.toggle("picked", on);
    const b = c.querySelector(".pick-btn");
    b.classList.toggle("on", on);
    if (findAct(c.dataset.act).book) { b.classList.add("book-only"); b.textContent = "📘 교과서 질문 · 듣고 따라 말하기"; return; }
    b.textContent = on ? `✓ 고른 질문 ${myQs.findIndex(q => q.id === c.dataset.act) + 1} (빼기)` : "✅ 이 질문 고르기";
  });
}
function renderAskCards() {
  const cats = document.getElementById("card-cats");
  cats.innerHTML = "";
  CARD_CATS.forEach(c => {
    const b = document.createElement("button");
    b.className = "cat-btn" + (cardCat === c.key ? " active" : "");
    b.textContent = c.label;
    b.addEventListener("click", () => { cardCat = c.key; synth.cancel(); hidePopup(); renderAskCards(); });
    cats.appendChild(b);
  });
  const grid = document.getElementById("card-grid");
  grid.innerHTML = "";
  const list = ACTIVITIES.filter(a => cardCat === "all" || (cardCat === "book" ? a.book : cardCat === "life" ? a.life : a.cat === cardCat));
  list.forEach((a, i) => {
    const btn = document.createElement("button");
    btn.className = "pick-btn";
    btn.addEventListener("click", () => toggleQuestion(a));
    const card = makeCard({ id: a.id, emoji: a.emoji, en: questionEn(a), ko: questionKo(a) },
      { tone: i % 6, tag: actTag(a), extra: btn });
    card.dataset.act = a.id;
    if (a.book) card.classList.add("textbook");
    grid.appendChild(card);
  });
  document.getElementById("card-count").textContent = `${list.length}개`;
  refreshAskCards();
}
/* 아래에 붙는 "고른 질문" 막대 */
function renderPicked() {
  const bar = document.getElementById("picked-bar");
  bar.innerHTML = "";
  const title = document.createElement("div");
  title.className = "pb-title";
  title.innerHTML = `📋 고른 질문 <b>${myQs.length}/${MAX_Q}</b>`;
  const list = document.createElement("div");
  list.className = "pb-list";
  if (!myQs.length) list.innerHTML = '<span class="pb-empty">위 카드에서 ✅ 이 질문 고르기를 눌러요</span>';
  myQs.forEach((q, i) => {
    const a = qAct(q);
    const chip = document.createElement("span");
    chip.className = "pb-chip";
    chip.innerHTML = `<b>${i + 1}</b> ${a.emoji} ${a.q}`;
    const x = document.createElement("button");
    x.className = "pb-x"; x.textContent = "✕"; x.title = "빼기";
    x.addEventListener("click", () => toggleQuestion(a));
    chip.appendChild(x);
    list.appendChild(chip);
  });
  const go = document.createElement("button");
  go.className = "btn primary pb-go";
  go.textContent = "✍️ 2. 대답 만들러 가기 ▶";
  go.disabled = !myQs.length;
  go.addEventListener("click", () => goTab("answer"));
  bar.append(title, list, go);
}

/* ===========================================================
 * 📘 교과서 대화 · 핵심 낱말
 * =========================================================== */
function renderBook() {
  const kw = document.getElementById("key-words");
  kw.innerHTML = "";
  TEXTBOOK_WORDS.forEach(w => {
    const b = document.createElement("button");
    b.className = "key-word";
    b.innerHTML = `<span class="kw-emoji">${w.emoji}</span><b>${w.en}</b><span>${w.ko}</span>`;
    b.addEventListener("click", () => speak(w.en, 0.8));
    kw.appendChild(b);
  });
  const box = document.getElementById("book-dialogs");
  box.innerHTML = "";
  TEXTBOOK_DIALOGS.forEach((d, di) => {
    const a = findAct(d.img);
    const card = document.createElement("div");
    card.className = "book-card tone-" + (di % 6);
    const body = document.createElement("div");
    body.className = "br-dialogue";
    const rows = d.lines.map(([who, en, ko]) => {
      const row = document.createElement("div");
      row.className = "br-line " + (who === "A" ? "line-a" : "line-b");
      const w = document.createElement("span");
      w.className = "br-who";
      w.textContent = who === "A" ? "🙋 A" : "🙆 B";
      const bub = document.createElement("div");
      bub.className = "br-bubble";
      const s = document.createElement("div");
      s.className = "br-sentence";
      s.appendChild(buildWords(en));
      const k = document.createElement("div");
      k.className = "br-ko";
      k.textContent = ko;
      bub.append(s, k);
      bub.addEventListener("click", e => { if (!e.target.classList.contains("word")) speak(en); });
      row.append(w, bub);
      body.appendChild(row);
      return row;
    });
    const play = document.createElement("button");
    play.className = "btn primary small book-play";
    play.textContent = "🔊 대화 듣기";
    play.addEventListener("click", () => playLines(rows, d.lines.map(l => ({ en: l[1] }))));
    const side = document.createElement("div");
    side.className = "book-side";
    const num = document.createElement("div");
    num.className = "book-num";
    num.textContent = `Dialogue ${di + 1}`;
    side.append(num, makeVisual(a, "book-pic"), play);
    card.append(side, body);
    box.appendChild(card);
  });
}

/* ===========================================================
 * 💡 빈도 표현 · 반응 표현 도움말
 * =========================================================== */
function renderReactions() {
  const grid = document.getElementById("reaction-grid");
  grid.innerHTML = "";
  REACTIONS.forEach((r, i) => grid.appendChild(makeCard({ emoji: r.emoji, en: r.en, ko: r.ko }, { tone: i % 6, tag: r.when })));
  document.getElementById("reaction-count").textContent = `${REACTIONS.length}개`;
}
function renderLadder() {
  const lad = document.getElementById("freq-ladder");
  lad.innerHTML = `
    <div class="ladder lv-basic"><h3>🌱 초급</h3>
      <p>🔢 몇 번? <b>once</b> 한 번 · <b>twice</b> 두 번 · <b>three times</b> 세 번 · <b>four / five / six times</b></p>
      <p>📅 언제마다? <b>a day</b> 하루에 · <b>a week</b> 일주일에 · <b>a month</b> 한 달에 · <b>a year</b> 일 년에</p>
      <p class="ex">I brush my teeth twice a day.</p>
      <p class="ex">I go to the dentist twice a year.</p></div>
    <div class="ladder lv-mid"><h3>🌿 중급</h3>
      <p>📊 빈도부사는 동사 앞에: <b>always</b> 100% · <b>usually</b> 80% · <b>often</b> 60% · <b>sometimes</b> 30% · <b>never</b> 0%</p>
      <p>➕ 언제·누구와: <b>after meals</b> · <b>after school</b> · <b>in the morning</b> · <b>before bed</b> · <b>on weekends</b> · <b>with my family</b> · <b>with my friends</b></p>
      <p class="ex">I usually brush my teeth three times a day after meals.</p>
      <p class="ex">I often ride my bike twice a week with my friends.</p>
      <p class="ex">I never eat fast food.</p></div>`;
  lad.querySelectorAll(".ex").forEach(p => p.addEventListener("click", () => speak(p.textContent)));
}

/* ===========================================================
 * ✍️ 2. 대답 만들기 : 고른 질문마다 수준 + 빈도 → 대화 완성
 * =========================================================== */
let curQ = 0;
let setView = null;
function renderAnswerTabs() {
  const tabs = document.getElementById("set-tabs");
  tabs.innerHTML = "";
  myQs.forEach((q, i) => {
    const a = qAct(q);
    const b = document.createElement("button");
    b.className = "set-tab" + (i === curQ ? " active" : "") + (qDone(q) ? " done" : "");
    b.textContent = `질문 ${i + 1} ${a.emoji}${qDone(q) ? " ✓" : ""}`;
    b.addEventListener("click", () => { curQ = i; synth.cancel(); renderBuilder(); speak(questionEn(a)); });
    tabs.appendChild(b);
  });
}
function renderSetPreview() {
  const q = myQs[curQ], a = qAct(q);
  const pic = document.getElementById("set-pic");
  pic.innerHTML = "";
  pic.appendChild(makeVisual(a, "ho-visual"));
  setView = renderDialogue(document.getElementById("set-dialogue"), a, q.sel);
  const vis = document.getElementById("set-vis");
  vis.innerHTML = "";
  vis.appendChild(freqVisual(q.sel, a.emoji));
  const st = document.getElementById("set-status");
  const n = doneCount(), total = myQs.length;
  if (!qDone(q)) {
    st.className = "dlg-status";
    st.textContent = q.sel.n && !q.sel.per ? "👆 이제 📅 언제마다?(a day · a week …)를 골라요"
      : q.sel.per && !q.sel.n ? "👆 이제 🔢 몇 번?(once ~ six times)을 골라요"
      : "👆 🔢 몇 번?과 📅 언제마다?를 골라 내 대답을 완성해요";
  }
  else {
    const re = reaction(a, q.sel);
    st.className = "dlg-status ok " + re.mood;
    st.textContent = (re.mood === "more" ? "💪 친구가 더 자주 하라고 충고해요. → I'll try! " : re.mood === "less" ? "⚠️ 친구가 덜 하라고 충고해요. → I'll try! " : "✅ 대답 완성! ") +
      (n < total ? `(${n}/${total}) 다음 질문도 대답해 볼까요?` : "🎉 모든 질문에 대답했어요! 🎤 3. 연습하기로 가요.");
  }
  document.getElementById("set-listen").disabled = !qDone(q);
  const next = document.getElementById("set-next");
  next.hidden = total < 2;
  next.textContent = curQ < total - 1 ? "다음 질문 ▶" : "처음 질문으로 ↺";
}
function renderBuilder() {
  updateBadges();
  const empty = document.getElementById("answer-empty"), main = document.getElementById("answer-main");
  document.getElementById("answer-count").textContent = `${doneCount()}/${myQs.length}`;
  document.getElementById("go-practice").disabled = doneCount() === 0;
  renderSheetSummary();
  if (!myQs.length) { empty.hidden = false; main.hidden = true; return; }
  empty.hidden = true; main.hidden = false;
  curQ = Math.min(curQ, myQs.length - 1);
  const q = myQs[curQ];
  renderFreqChips(document.getElementById("build-freq"), mode, q.sel, () => {
    persist(); renderBuilder();
    if (qDone(q)) speak(answerEn(qAct(q), q.sel));
  });
  renderAnswerTabs();
  renderSetPreview();
}
document.getElementById("set-listen").addEventListener("click", () => { if (setView && setView.done) playLines(setView.rows, setView.lines); });
document.getElementById("set-random").addEventListener("click", () => {
  const q = myQs[curQ]; if (!q) return;
  q.sel = exampleSel(qAct(q), mode);
  persist(); renderBuilder();
  speak(dialogLines(qAct(q), q.sel).map(l => l.en).join(" "));
});
document.getElementById("set-clear").addEventListener("click", () => {
  const q = myQs[curQ]; if (!q) return;
  q.sel = {}; persist(); synth.cancel(); renderBuilder();
});
document.getElementById("set-next").addEventListener("click", () => {
  if (!myQs.length) return;
  curQ = (curQ + 1) % myQs.length; synth.cancel(); renderBuilder(); speak(questionEn(qAct(myQs[curQ])));
});
document.getElementById("go-practice").addEventListener("click", () => goTab("practice"));
document.querySelectorAll(".go-ask").forEach(b => b.addEventListener("click", () => goTab("ask")));
document.querySelectorAll(".go-answer").forEach(b => b.addEventListener("click", () => goTab("answer")));

/* 📝 워크시트에 적기 (워크시트 2번 표와 같은 순서) */
function sheetRow(label, en, ko) {
  const row = document.createElement("div");
  row.className = "sheet-row" + (en ? "" : " empty");
  const lab = document.createElement("div"); lab.className = "sheet-label"; lab.textContent = label;
  const val = document.createElement("div"); val.className = "sheet-val";
  if (en) {
    const e = document.createElement("div"); e.className = "en"; e.appendChild(buildWords(en));
    const k = document.createElement("div"); k.className = "ko"; k.textContent = ko;
    val.append(e, k);
  } else val.textContent = "아직 만들지 않았어요";
  const btn = document.createElement("button");
  btn.className = "speak-btn small"; btn.textContent = "🔊"; btn.disabled = !en;
  btn.addEventListener("click", () => en && speak(en));
  row.append(lab, val, btn);
  return row;
}
function renderSheetSummary() {
  const box = document.getElementById("sheet-summary");
  box.innerHTML = "";
  if (!myQs.length) { box.innerHTML = '<p class="practice-empty">질문을 고르면 여기에 정리돼요.</p>'; return; }
  myQs.forEach((q, i) => {
    const a = qAct(q), ok = qDone(q);
    box.appendChild(sheetRow(`질문 ${i + 1}`, questionEn(a), questionKo(a)));
    box.appendChild(sheetRow(`대답 ${i + 1}`, ok && answerEn(a, q.sel), ok && answerKo(a, q.sel)));
  });
}

/* ===========================================================
 * 👫 짝 활동 카드
 * =========================================================== */
function renderPairCards() {
  const box = document.getElementById("pair-cards");
  box.innerHTML = "";
  const done = myQs.map((q, i) => [q, i]).filter(([q]) => qDone(q));
  if (!done.length) {
    const p = document.createElement("p"); p.className = "practice-empty";
    p.innerHTML = "대답을 만들면 짝 활동 카드가 나와요.";
    box.appendChild(p); return;
  }
  done.forEach(([q, i]) => {
    const a = qAct(q);
    const card = document.createElement("div");
    card.className = "pair-card tone-" + (i % 6);
    const head = document.createElement("div"); head.className = "pair-head";
    head.innerHTML = `<span class="card-tag tag-combo">질문 ${i + 1}</span><span class="pair-emoji">${a.emoji}</span>`;
    const ask = document.createElement("div"); ask.className = "pair-line me";
    ask.innerHTML = `<div class="pair-who">🙋 내가 묻기</div>`;
    const qq = document.createElement("div"); qq.className = "pair-en"; qq.appendChild(buildWords(questionEn(a)));
    ask.appendChild(qq);
    const fr = document.createElement("div"); fr.className = "pair-line friend";
    fr.innerHTML = `<div class="pair-who">🙆 친구의 대답 적기</div>
      <div class="pair-write">친구 이름: <span class="write-line"></span></div>
      <div class="pair-write">I ${a.a} <span class="write-line wide"></span>.</div>`;
    const re = document.createElement("div"); re.className = "pair-line me";
    re.innerHTML = `<div class="pair-who">🙋 반응하기</div>
      <div class="pair-choice"><span class="pair-ok">👍 Good for you!</span><span class="pair-no">💪 You should ${a.q} more often.</span></div>`;
    const mine = document.createElement("div"); mine.className = "pair-line mine";
    mine.innerHTML = `<div class="pair-who">🙆 친구가 나에게 물으면 · 내 대답</div>`;
    const m = document.createElement("div"); m.className = "pair-en small"; m.appendChild(buildWords(answerEn(a, q.sel)));
    mine.appendChild(m);
    const tools = document.createElement("div"); tools.className = "ptools";
    const b1 = document.createElement("button"); b1.className = "btn small primary"; b1.textContent = "🔊 질문 듣기";
    b1.addEventListener("click", () => speak(questionEn(a)));
    const b2 = document.createElement("button"); b2.className = "btn small"; b2.textContent = "🔊 내 대답 듣기";
    b2.addEventListener("click", () => speak(answerEn(a, q.sel)));
    tools.append(b1, b2);
    card.append(head, ask, fr, re, mine, tools);
    box.appendChild(card);
  });
}

/* ===========================================================
 * 🎙️ 말하기 연습 (음성 인식으로 정확도 측정 + 내 목소리 녹음)
 * - 음성 인식: Web Speech API (Chrome 권장) + 순서 맞춤·부분 점수·단어별 색깔 피드백
 * - 녹음: MediaRecorder → ▶ 내 목소리로 다시 듣기 (새로고침하면 녹음은 사라져요)
 * =========================================================== */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const srSupported = !!SR;
const recSupported = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
let stats = {};          // 문장별 { attempts, best }
try { stats = JSON.parse(localStorage.getItem("howoften_stats") || "{}") || {}; } catch (e) {}
function saveStats() { try { localStorage.setItem("howoften_stats", JSON.stringify(stats)); } catch (e) {} }
const voiceClips = {};   // 문장 → 내 목소리 녹음 주소
let micBusy = false;

/* ---------- 정교한 발음 채점 ----------
 * 1) 줄임말 펼치기(I'm → i am)·숫자/동음어 정리 후 단어로 나눔
 * 2) 목표 문장과 들린 말을 "순서대로" 맞춰 봄 (동적 계획법 정렬)
 * 3) 단어마다 부분 점수: 같음 1 · 철자 한 글자 차이 0.85 · 소리가 비슷함 0.7 · 비슷한 편 0.5
 *    (한국 학생이 헷갈리는 r/l · f/p · v/b · th/s 는 비슷한 소리로 봐 줌)
 * 4) 가중치: 핵심 단어 1 (once · twice 포함) · 작은 단어(a, the, to …) 0.3 · 지명(Jeju 등) 0.6
 * 5) 덧붙인 말이 많으면 조금 감점 (최대 10%)
 */
const CONTRACTIONS = { "i'm": "i am", "i'll": "i will", "let's": "let us", "you're": "you are", "it's": "it is",
  "don't": "do not", "can't": "can not", "what's": "what is" };
const SAME_SOUND = { too: "to", two: "to", four: "for", "2": "to", "4": "for", "1": "one", "3": "three", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten", uh: "a", ah: "a", an: "a" };
const FUNCTION_WORDS = new Set(["a", "an", "the", "to", "of", "on", "in", "at", "for", "by", "my", "i", "am", "with", "and"]);

function tokenize(text) {
  const words = text.toLowerCase().replace(/[’`]/g, "'")
    .replace(/[^a-z0-9\s']/g, " ").split(/\s+/).filter(Boolean)
    .flatMap(w => (CONTRACTIONS[w] || w).split(" "))
    .map(w => SAME_SOUND[w] || w.replace(/'/g, ""));
  // "p c" 처럼 한 글자씩 들린 말은 붙여요 (a, i 는 그대로)
  const out = [];
  words.forEach(w => {
    const last = out[out.length - 1];
    if (/^[b-hj-z]$/.test(w) && last && /^[b-hj-z]+$/.test(last) && last.length < 4) out[out.length - 1] = last + w;
    else out.push(w);
  });
  return out;
}
/* 목표 문장 단어 + 가중치 (원래 대문자인 지명은 0.6) */
function targetWords(sentence) {
  const out = [];
  sentence.split(/\s+/).forEach((orig, gi) => {
    const isProper = gi > 0 && /^[A-Z][a-z]/.test(orig);
    tokenize(orig).forEach(w => out.push({
      w, group: gi, disp: orig.replace(/[.,!?]+$/, ""),
      weight: isProper ? 0.6 : FUNCTION_WORDS.has(w) ? 0.3 : 1,
    }));
  });
  return out;
}
function levenshtein(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
/* 소리 열쇠: 비슷하게 들리는 자음 철자를 한 가지로 모아요 (모음은 그대로 → kite ≠ cat) */
function soundKey(w) {
  const k = w.replace(/ph/g, "f").replace(/th/g, "s").replace(/ck/g, "k").replace(/c(?=[eiy])/g, "s").replace(/c/g, "k")
    .replace(/q/g, "k").replace(/x/g, "ks").replace(/z/g, "s").replace(/v/g, "b").replace(/f/g, "p")
    .replace(/r/g, "l").replace(/wh/g, "w").replace(/gh/g, "");
  return k.replace(/(.)\1+/g, "$1");
}
function wordSim(t, h) {
  if (t === h) return 1;
  const dist = levenshtein(t, h), len = Math.max(t.length, h.length);
  if (dist === 1 && len >= 3) return 0.85;
  if (soundKey(t) === soundKey(h)) return 0.7;
  if (len >= 4 && 1 - dist / len >= 0.6) return 0.5;
  return 0;
}
/* 순서대로 맞춰 보고 점수(0~100)와 단어별 결과를 돌려줘요 */
function scoreDetailed(sentence, heardText) {
  const T = targetWords(sentence), H = tokenize(heardText);
  const n = T.length, m = H.length;
  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1] + wordSim(T[i - 1].w, H[j - 1]) * T[i - 1].weight);
  const sims = Array(n).fill(0);
  let used = 0;
  for (let i = n, j = m; i > 0 && j > 0;) {
    const sim = wordSim(T[i - 1].w, H[j - 1]);
    if (sim > 0 && Math.abs(dp[i][j] - (dp[i - 1][j - 1] + sim * T[i - 1].weight)) < 1e-9) { sims[i - 1] = sim; used++; i--; j--; }
    else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
    else j--;
  }
  const totalW = T.reduce((a, x) => a + x.weight, 0);
  const extra = Math.max(0, m - used);
  const raw = totalW ? dp[n][m] / totalW : 0;
  const score = Math.max(0, Math.round((raw - Math.min(0.1, extra * 0.03)) * 100));
  // 원래 문장 단어 단위로 묶어요 (I'm = i + am → 둘 중 낮은 점수)
  const words = [];
  T.forEach((x, i) => {
    const last = words[words.length - 1];
    if (last && last.group === x.group) last.sim = Math.min(last.sim, sims[i]);
    else words.push({ w: x.disp, key: x.w, group: x.group, sim: sims[i] });
  });
  return { score, words };
}

/* 마이크 녹음 시작 → stop() 하면 녹음 파일(Blob)을 돌려줘요 */
function startRecorder() {
  if (!recSupported) return Promise.resolve(null);
  return navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
    const chunks = [];
    const mr = new MediaRecorder(stream);
    mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(res => {
      mr.onstop = () => {
        stream.getTracks().forEach(tr => tr.stop());
        res(chunks.length ? new Blob(chunks, { type: mr.mimeType || "audio/webm" }) : null);
      };
    });
    mr.start();
    return { stop() { if (mr.state !== "inactive") mr.stop(); return done; } };
  }).catch(() => null);
}

/* 한 번 말하기: 녹음 + 음성 인식 → done(점수, 들린 말, 오류, 녹음) */
function listenAndScore(target, done, onInterim) {
  micBusy = true;
  synth.cancel();
  startRecorder().then(recorder => {
    let best = { score: 0, words: [] }, heard = "", err = null, finished = false;
    const finals = [];   // 확정된 결과마다 후보 문장들
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(limit);
      // 후보 문장(최대 5개) 중 가장 잘 맞는 것으로 채점
      const cands = finals.length === 1 ? finals[0]
        : finals.length ? [finals.map(f => f[0]).join(" ")] : [];
      cands.forEach(c => { const r = scoreDetailed(target, c); if (r.score > best.score || !heard) { best = r; heard = c; } });
      (recorder ? recorder.stop() : Promise.resolve(null)).then(blob => {
        micBusy = false;
        done(best.score, heard, err, blob, best.words);
      });
    };
    let rec = null;
    // 너무 오래 말하지 않으면 끝내요 (음성 인식이 없으면 4초 동안 녹음만)
    const limit = setTimeout(() => { if (rec) { try { rec.stop(); } catch (e) { finish(); } } else finish(); }, srSupported ? 9000 : 4000);
    if (!srSupported) return;
    rec = new SR();
    rec.lang = "en-US"; rec.interimResults = true; rec.maxAlternatives = 5; rec.continuous = false;
    rec.onresult = e => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finals.push(Array.from(r, alt => alt.transcript));
        else interim += r[0].transcript;
      }
      if (onInterim) onInterim(finals.map(f => f[0]).join(" ") + " " + interim);
    };
    rec.onerror = e => { err = e.error; };
    rec.onend = finish;
    try { rec.start(); } catch (e) { err = "start"; finish(); }
  });
}

/* 문장별 기록: { attempts: 횟수, best: 최고, total: 정확도 합계 } → 평균 = total / attempts */
const statOf = en => {
  const st = stats[en] || { attempts: 0, best: 0, total: 0 };
  if (st.total == null) st.total = st.best * st.attempts;   // 예전 기록(합계 없음)은 최고 점수로 대신해요
  return st;
};
const avgOf = st => st.attempts ? Math.round(st.total / st.attempts) : null;

function statsText(en, last) {
  const st = statOf(en), avg = avgOf(st);
  return `이번 <b class="acc">${last != null ? last + "%" : "--"}</b>` +
    ` · 평균 <b class="avg">${avg != null ? avg + "%" : "--"}</b>` +
    ` · 최고 <b class="best">${st.best ? st.best + "%" : "--"}</b>` +
    ` · <b>${st.attempts}</b>회`;
}
/* 채점 결과 보여 주기: 점수 + 단어별 색깔(초록 맞음 · 노랑 비슷함 · 빨강 놓침) + 다시 연습할 단어 */
function showFeedback(fb, score, heard, words) {
  fb.innerHTML = "";
  fb.className = "mic-feedback " + (score >= 60 ? "good" : "bad");
  const head = document.createElement("div");
  head.className = "fb-head";
  head.textContent = score >= 85 ? `⭐ 훌륭해요! ${score}%` : score >= 60 ? `👍 좋아요! 한 번 더! ${score}%` : `🔁 다시 또박또박! ${score}%`;
  const line = document.createElement("div");
  line.className = "fb-words";
  words.forEach(x => {
    const sp = document.createElement("span");
    sp.className = "fw " + (x.sim >= 0.95 ? "ok" : x.sim >= 0.5 ? "close" : "miss");
    sp.textContent = x.w;
    line.appendChild(sp);
  });
  const missed = [...new Set(words.filter(x => x.sim < 0.95 && !FUNCTION_WORDS.has(x.key)).map(x => x.w))];
  fb.append(head, line);
  if (missed.length) {
    const tip = document.createElement("div");
    tip.className = "fb-tip";
    tip.append("🔁 다시 들어 볼 단어: ");
    missed.forEach(w => {
      const b = document.createElement("button");
      b.className = "fb-word-btn"; b.textContent = "🔊 " + w;
      b.addEventListener("click", () => speak(w, 0.75));
      tip.appendChild(b);
    });
    fb.appendChild(tip);
  }
  const h = document.createElement("div");
  h.className = "heard";
  h.textContent = "컴퓨터가 들은 말: " + (heard || "(못 들었어요)");
  fb.appendChild(h);
}

/* 계획표 한 줄의 말하기 도구: [🎙️ 말하기] [▶ 내 목소리] 정확도 · 최고 · 횟수 */
function makeMicTools(en) {
  const wrap = document.createElement("div");
  wrap.className = "plan-mic";
  const mic = document.createElement("button");
  mic.className = "mic-btn";
  mic.innerHTML = '<span class="mic-ico">🎙️</span><span class="mic-txt">말하기</span>';
  const play = document.createElement("button");
  play.className = "btn small play-btn";
  play.textContent = "▶ 내 목소리";
  play.disabled = !voiceClips[en];
  play.addEventListener("click", () => { synth.cancel(); new Audio(voiceClips[en]).play(); });
  const st = document.createElement("div");
  st.className = "pstats";
  st.innerHTML = statsText(en, null);
  const fb = document.createElement("div");
  fb.className = "mic-feedback";
  if (!srSupported && !recSupported) {
    mic.disabled = true;
    mic.title = "이 브라우저는 마이크 기능을 지원하지 않아요 (Chrome 권장)";
  }
  mic.addEventListener("click", () => {
    if (micBusy) return;
    mic.classList.add("recording");
    fb.className = "mic-feedback";
    fb.textContent = srSupported ? "🔴 듣고 있어요... 또박또박 말해 보세요!" : "🔴 녹음 중이에요 (4초)...";
    listenAndScore(en, (score, heard, err, blob, words) => {
      mic.classList.remove("recording");
      if (wrap._after) { const next = wrap._after; wrap._after = null; setTimeout(next, 900); }
      if (blob) {
        if (voiceClips[en]) URL.revokeObjectURL(voiceClips[en]);
        voiceClips[en] = URL.createObjectURL(blob);
        play.disabled = false;
      }
      if (!srSupported) {
        fb.className = "mic-feedback good";
        fb.textContent = blob ? "🎧 녹음 완료! ▶ 내 목소리로 들어 보세요. (정확도는 Chrome에서 볼 수 있어요)" : "마이크 권한을 허용해 주세요.";
        return;
      }
      if (err && score === 0) {
        fb.className = "mic-feedback bad";
        fb.textContent = err === "not-allowed" ? "마이크 권한을 허용해 주세요."
          : err === "no-speech" ? "소리가 안 들렸어요. 다시 말해 보세요." : "다시 시도해 주세요.";
        return;
      }
      const rec = statOf(en);
      rec.attempts++; rec.total += score; rec.best = Math.max(rec.best, score); stats[en] = rec; saveStats();
      renderPracticeSummary();
      st.innerHTML = statsText(en, score);
      showFeedback(fb, score, heard, words);
    }, live => {
      fb.className = "mic-feedback";
      fb.textContent = "🔴 듣고 있어요... 👂 " + live.trim();
    });
  });
  wrap.append(mic, play, st, fb);
  return wrap;
}

/* 🎙️ 연습 기록 요약: 만든 대화 문장들의 총 연습 횟수 · 평균 정확도 · 연습한 문장 수 */
function practiceSentences() {
  return myQs.filter(qDone).flatMap(q => dialogLines(qAct(q), q.sel).map(l => l.en));
}
function renderPracticeSummary() {
  const box = document.getElementById("practice-summary");
  if (!box) return;
  const sentences = [...new Set(practiceSentences())];
  let attempts = 0, total = 0, done = 0;
  sentences.forEach(en => {
    const st = statOf(en);
    attempts += st.attempts; total += st.total;
    if (st.attempts) done++;
  });
  const avg = attempts ? Math.round(total / attempts) : null;
  box.innerHTML =
    `<div class="ps-item"><span class="ps-label">🎙️ 총 연습</span><b class="ps-val">${attempts}회</b></div>` +
    `<div class="ps-item"><span class="ps-label">📊 평균 정확도</span><b class="ps-val">${avg != null ? avg + "%" : "--"}</b></div>` +
    `<div class="ps-item"><span class="ps-label">✅ 연습한 문장</span><b class="ps-val">${done} / ${sentences.length}</b></div>`;
  document.getElementById("stats-reset").disabled = attempts === 0;
}
/* 기록 지우기: 한 번 더 눌러야 지워져요 */
document.getElementById("stats-reset").addEventListener("click", () => {
  const b = document.getElementById("stats-reset");
  if (!b.dataset.armed) {
    b.dataset.armed = "1"; b.textContent = "⚠️ 한 번 더 누르면 지워져요";
    setTimeout(() => { delete b.dataset.armed; b.textContent = "🧹 기록 지우기"; }, 3000);
    return;
  }
  delete b.dataset.armed; b.textContent = "🧹 기록 지우기";
  stats = {}; saveStats(); renderPractice();
});

/* ===========================================================
 * 🎤 3. 연습하기 : 대화 카드마다 [🔊 대화 듣기] [🎙️ 연습하기] → 줄마다 말하기 + 🎭 역할극
 * =========================================================== */
function makePracticeCard(q, idx) {
  const a = qAct(q);
  const lines = dialogLines(a, q.sel);
  const card = document.createElement("div");
  card.className = "pcard pcard-dialog";
  const top = document.createElement("div");
  top.className = "card-top";
  top.innerHTML = `<div class="ptag-left"><span class="card-tag tag-combo">질문 ${idx + 1}</span><span class="pset-title">${a.emoji} ${a.q}</span></div>`;
  card.appendChild(top);
  const body = document.createElement("div");
  const rows = lines.map(l => {
    const row = document.createElement("div");
    row.className = "prow who-" + l.who.toLowerCase();
    const main = document.createElement("div");
    main.className = "prow-main";
    const sp = document.createElement("button");
    sp.className = "speak-btn small"; sp.textContent = "🔊"; sp.setAttribute("aria-label", "듣기");
    sp.addEventListener("click", () => speak(l.en));
    const txt = document.createElement("div");
    txt.className = "prow-text";
    const w = document.createElement("span"); w.className = "prow-who"; w.textContent = l.who === "A" ? "🙋 묻는 사람" : "🙆 대답하는 사람 (나)";
    const en = document.createElement("div"); en.className = "en"; en.appendChild(buildWords(l.en));
    const ko = document.createElement("div"); ko.className = "ko"; ko.textContent = l.ko;
    txt.append(w, en, ko);
    main.append(sp, txt);
    row.appendChild(main);
    row._who = l.who; row._en = l.en;
    body.appendChild(row);
    return row;
  });
  const tools = document.createElement("div"); tools.className = "ptools";
  const roleNote = document.createElement("div"); roleNote.className = "role-note";
  const listenBtn = document.createElement("button");
  listenBtn.className = "btn small"; listenBtn.textContent = "🔊 대화 듣기";
  listenBtn.addEventListener("click", () => playLines(rows, lines));
  const practiceBtn = document.createElement("button");
  practiceBtn.className = "btn primary practice-btn"; practiceBtn.textContent = "🎙️ 연습하기";
  const roleA = document.createElement("button");
  roleA.className = "btn small primary"; roleA.textContent = "🎭 내가 묻는 사람"; roleA.hidden = true;
  const roleB = document.createElement("button");
  roleB.className = "btn small primary"; roleB.textContent = "🎭 내가 대답하는 사람"; roleB.hidden = true;

  /* 🎙️ 연습하기 : 줄마다 말하기 버튼을 보여 줘요 (다시 누르면 접기) */
  let open = false;
  practiceBtn.addEventListener("click", () => {
    open = !open;
    card.classList.toggle("practicing", open);
    rows.forEach(r => {
      if (open && !r._mic) { r._mic = makeMicTools(r._en); r.appendChild(r._mic); }
      if (r._mic) r._mic.hidden = !open;
    });
    roleA.hidden = roleB.hidden = !open;
    practiceBtn.textContent = open ? "✖ 연습 접기" : "🎙️ 연습하기";
    roleNote.textContent = open ? "🎙️ 줄마다 말하기를 눌러 연습해요. 익숙해지면 🎭 역할극에 도전!" : "";
  });

  let playing = false;
  function rolePlay(me) {
    if (playing) return;
    playing = true; roleA.disabled = roleB.disabled = true;
    let i = 0;
    const step = () => {
      rows.forEach(r => r.classList.remove("turn"));
      if (i >= rows.length) {
        playing = false; roleA.disabled = roleB.disabled = false;
        roleNote.textContent = "🎉 역할극 끝! 잘했어요. 이번에는 다른 역할로 해 볼까요?";
        return;
      }
      const r = rows[i]; i++;
      r.classList.add("turn");
      if (r._who === me) {
        roleNote.innerHTML = `🎙️ 내 차례! 이 줄의 <b>🎙️ 말하기</b>를 누르고 "<b>${r._en}</b>" 라고 말해요.`;
        r._mic._after = step;
        r.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        roleNote.textContent = "👂 컴퓨터가 말해요. 잘 들어 보세요.";
        speakThen(r._en, () => setTimeout(step, 400));
      }
    };
    step();
  }
  roleA.addEventListener("click", () => rolePlay("A"));
  roleB.addEventListener("click", () => rolePlay("B"));
  tools.append(listenBtn, practiceBtn, roleA, roleB);
  card.append(body, tools, roleNote);
  return card;
}
/* 말한 뒤 다음으로 (음성이 없어도 넘어가도록 안전장치) */
function speakThen(text, cb) {
  let done = false;
  const finish = () => { if (!done) { done = true; cb(); } };
  const timer = setTimeout(finish, Math.min(9000, 1500 + text.length * 90));
  speak(text, null, null, () => { clearTimeout(timer); finish(); });
}
function renderPractice() {
  updateBadges();
  renderPairCards();
  const empty = document.getElementById("practice-empty");
  const list = document.getElementById("practice-list");
  list.innerHTML = "";
  const done = myQs.map((q, i) => [q, i]).filter(([q]) => qDone(q));
  empty.hidden = !!done.length;
  document.getElementById("practice-count").textContent = `${done.length}개 대화`;
  done.forEach(([q, i]) => list.appendChild(makePracticeCard(q, i)));
  const left = myQs.length - done.length;
  if (done.length && left > 0) {
    const note = document.createElement("p");
    note.className = "practice-empty";
    note.innerHTML = `아직 대답하지 않은 질문이 <b>${left}개</b> 있어요. <b>✍️ 2. 대답 만들기</b>에서 마저 만들어 보세요.`;
    list.appendChild(note);
  }
  renderPracticeSummary();
}

/* ===========================================================
 * ✏️ 4. 친구 대답 쓰기 (He / She)
 *  - 💡 규칙: 3인칭 단수 동사 -s · -es · -ies · has, my → his / her, doesn't + 동사원형
 *  - 🔁 바꿔 보기: 친구의 말(I ~) → 내가 쓰는 문장(He / She ~)
 *  - 📝 고쳐 보기: 워크시트에 쓴 문장을 넣으면 틀린 곳을 알려 주고 고친 문장을 보여 줘요
 *  - 👫 친구 대답 기록 (브라우저에 저장)
 * =========================================================== */
function conj3(v) {
  if (v === "have") return "has";
  if (v === "do" || v === "go") return v + "es";
  if (/(s|sh|ch|x|z|o)$/.test(v)) return v + "es";
  if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + "ies";
  return v + "s";
}
function conjRule(v) {
  if (v === "have") return "have는 특별해요 → has";
  if (v === "do" || v === "go") return `${v}처럼 o로 끝나면 +es`;
  const m = v.match(/(sh|ch|s|x|z)$/);
  if (m) return `${m[1]}로 끝나면 +es`;
  if (/[^aeiou]y$/.test(v)) return "자음 + y로 끝나면 y를 i로 바꾸고 +es";
  return "대부분의 동사는 +s";
}
const verbOf = a => a.a.split(" ")[0];
/* 친구 이름: 영어 글자만, 첫 글자는 대문자 (없으면 He / She) */
const cleanName = n => { const t = (n || "").replace(/[^A-Za-z .'-]/g, "").trim(); return t ? t[0].toUpperCase() + t.slice(1) : ""; };
const subjOf = f => cleanName(f.name) || (f.gender === "she" ? "She" : "He");
const restOf = (a, pron) => a.a.split(" ").slice(1).map(w => w === "my" ? pron : w);
/* 한국어 조사: 받침이 있으면 은, 없으면 는 */
function topic(name) {
  const c = name.charCodeAt(name.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return name + ((c - 0xac00) % 28 ? "은" : "는");
  return name + "는";
}
function negKo1(koA) {   // "이를 닦아" → "이를 안 닦아", "운동해" → "운동 안 해"
  const words = koA.split(" ");
  let last = words.pop();
  if (last.length > 2 && last.endsWith("시켜")) { words.push(last.slice(0, -2)); last = "시켜"; }
  else if (last.length > 1 && last.endsWith("해")) { words.push(last.slice(0, -1)); last = "해"; }
  return [...words, "안", last].join(" ");
}

/* 친구 대답 상태 */
const fr = { id: null, name: "", gender: "he", neg: false, sel: {} };
let friends = [];
try { friends = JSON.parse(localStorage.getItem("howoften_friends") || "[]") || []; } catch (e) {}
friends = (Array.isArray(friends) ? friends : []).filter(f => f && findAct(f.id));
function saveFriends() { try { localStorage.setItem("howoften_friends", JSON.stringify(friends)); } catch (e) {} }
const FRIEND_MAX = 20;

/* 친구가 한 말 (I ~) */
function friendSays(f) {
  const a = findAct(f.id);
  return f.neg ? `I don't ${a.a}.` : answerMain(a, f.sel);
}
/* 내가 쓰는 문장 (He / She ~) : 바뀐 낱말 표시 { t, mark } */
function heTokens(f) {
  const a = findAct(f.id);
  const pron = f.gender === "she" ? "her" : "his";
  const out = [{ t: subjOf(f), mark: "subj" }];
  const v = verbOf(a);
  const rest = restOf(a, pron).map(w => ({ t: w, mark: w === pron && a.a.split(" ").includes("my") ? "pron" : "" }));
  if (f.neg) {
    out.push({ t: "doesn't", mark: "neg" }, { t: v, mark: "base" }, ...rest);
  } else {
    const ad = advOf(f.sel);
    if (ad) out.push({ t: ad.en, mark: "" });
    out.push({ t: conj3(v), mark: "verb" }, ...rest);
    if (!isNever(f.sel) && hasFreq(f.sel)) freqEn(f.sel).split(" ").forEach(w => out.push({ t: w, mark: "" }));
    const ex = f.sel.extra && EXTRAS.find(x => x.key === f.sel.extra);
    if (ex) ex.en.split(" ").forEach(w => out.push({ t: w, mark: "" }));
  }
  out[out.length - 1] = { ...out[out.length - 1], t: out[out.length - 1].t + "." };
  return out;
}
const heSentence = f => heTokens(f).map(x => x.t).join(" ");
function heKo(f) {
  const a = findAct(f.id);
  const subj = topic(cleanName(f.name) || (f.gender === "she" ? "그녀" : "그"));
  if (f.neg) return `${subj} ${negKo1(a.koA)}.`;
  return answerKo(a, f.sel).replace(/^나는/, subj);
}
const friendReady = f => !!(f.id && (f.neg || isComplete(f.sel)));
function tokensHtml(tokens) {
  return tokens.map(x => x.mark ? `<span class="hl hl-${x.mark}">${x.t}</span>` : x.t).join(" ");
}

/* ---------- 💡 규칙 ---------- */
function renderRules() {
  const box = document.getElementById("rule-cards");
  const ex = (en, ko) => `<button class="rule-ex" data-say="${en.replace(/<[^>]+>/g, "")}">🔊 ${en}</button><span class="rule-ko">${ko}</span>`;
  box.innerHTML = `
    <div class="rule-grid">
      <div class="rule-card r1"><h3>① 주어가 He · She · 친구 이름(한 명)이면 동사에 <b>-s</b></h3>
        <ul>
          <li><b>대부분 +s</b> : play → play<u>s</u>, eat → eat<u>s</u>, read → read<u>s</u></li>
          <li><b>s · sh · ch · x · o 로 끝나면 +es</b> : brush → brush<u>es</u>, wash → wash<u>es</u>, watch → watch<u>es</u>, go → go<u>es</u>, do → do<u>es</u></li>
          <li><b>자음 + y 로 끝나면 y → i + es</b> : study → stud<u>ies</u>, fly → fl<u>ies</u> <small>(play는 모음 + y라서 plays)</small></li>
          <li><b>특별</b> : have → <u>has</u></li>
        </ul>
        <p>${ex("I <b>brush</b> my teeth. → He <b>brushes</b> his teeth.", "나는 이를 닦아. → 그는 이를 닦아.")}</p></div>
      <div class="rule-card r2"><h3>② my 는 <b>his</b>(남자) / <b>her</b>(여자)로</h3>
        <p>${ex("I wash <b>my</b> hands. → She washes <b>her</b> hands.", "나는 손을 씻어. → 그녀는 (그녀의) 손을 씻어.")}</p>
        <p>${ex("I ride <b>my</b> bike. → He rides <b>his</b> bike.", "")}</p></div>
      <div class="rule-card r3"><h3>③ 친구가 하지 않으면 <b>doesn't + 동사원형</b></h3>
        <p>doesn't 뒤에는 <b>s를 붙이지 않아요!</b></p>
        <p>${ex("I don't eat fast food. → He <b>doesn't eat</b> fast food.", "그는 패스트푸드를 안 먹어.")}</p>
        <p class="rule-bad">❌ He doesn't eat<s>s</s> fast food. &nbsp; ❌ He <s>don't</s> eat fast food.</p></div>
      <div class="rule-card r4"><h3>④ 빈도는 그대로 뒤에 붙여요</h3>
        <p>${ex("She plays soccer <b>twice a week</b>.", "그녀는 일주일에 두 번 축구를 해.")}</p>
        <p class="mid-only">🌿 빈도부사는 동사 앞에: ${ex("He <b>usually</b> walks his dog in the morning.", "")}</p>
        <p class="mid-only">🌿 never 뒤에도 -s: ${ex("She <b>never</b> drinks milk.", "")}</p></div>
    </div>`;
  box.querySelectorAll(".rule-ex").forEach(b => b.addEventListener("click", () => speak(b.dataset.say)));
}

/* ---------- 🔁 친구 대답 바꿔 보기 ---------- */
function renderConverter() {
  const box = document.getElementById("conv-box");
  if (!fr.picked || !findAct(fr.id)) fr.id = (myQs[0] || {}).id || fr.id || "brush";
  const a = findAct(fr.id);
  box.innerHTML = `
    <div class="conv-step"><span class="conv-num">1</span><b>어떤 질문의 대답이에요?</b></div>
    <div class="chip-row wrap conv-qs"></div>
    <label class="conv-other">다른 질문: <select class="conv-select"></select></label>
    <div class="conv-step"><span class="conv-num">2</span><b>누구의 대답이에요?</b></div>
    <div class="conv-who">
      <input class="conv-name" type="text" maxlength="16" placeholder="친구 이름 (영어로, 예: Minsu)" />
      <button class="cat-btn g-he">👦 He (남자)</button><button class="cat-btn g-she">👧 She (여자)</button>
    </div>
    <div class="conv-step"><span class="conv-num">3</span><b>친구가 해요?</b></div>
    <div class="conv-yn"><button class="cat-btn yn-yes">⭕ 해요</button><button class="cat-btn yn-no">❌ 안 해요 (doesn't)</button></div>
    <div class="conv-freq-wrap"><div class="conv-step"><span class="conv-num">4</span><b>친구가 말한 빈도</b></div><div class="ho-chips conv-freq"></div></div>
    <div class="conv-result"></div>`;
  const $ = s => box.querySelector(s);
  /* 1 질문 */
  const qs = $(".conv-qs");
  const mine = myQs.map(q => findAct(q.id));
  if (!mine.length) qs.innerHTML = '<span class="pb-empty">❓ 1번에서 고른 질문이 여기에 나와요. 아래에서 다른 질문을 골라도 돼요.</span>';
  mine.forEach((x, i) => {
    const c = document.createElement("button");
    c.className = "chip act" + (x.id === fr.id ? " on" : "");
    c.textContent = `질문 ${i + 1} ${x.emoji} ${x.q}`;
    c.addEventListener("click", () => { fr.id = x.id; fr.picked = true; renderConverter(); speak(questionEn(x)); });
    qs.appendChild(c);
  });
  const selEl = $(".conv-select");
  selEl.innerHTML = '<option value="">— 질문 고르기 —</option>' + ACTIVITIES.map(x => `<option value="${x.id}"${x.id === fr.id && !mine.includes(x) ? " selected" : ""}>${x.emoji} How often do you ${x.q}?</option>`).join("");
  selEl.addEventListener("change", () => { if (selEl.value) { fr.id = selEl.value; fr.picked = true; renderConverter(); } });
  /* 2 누구 */
  const nameEl = $(".conv-name");
  nameEl.value = fr.name;
  nameEl.addEventListener("input", () => { fr.name = nameEl.value; renderConvResult(); });
  $(".g-he").classList.toggle("active", fr.gender === "he");
  $(".g-she").classList.toggle("active", fr.gender === "she");
  $(".g-he").addEventListener("click", () => { fr.gender = "he"; renderConverter(); });
  $(".g-she").addEventListener("click", () => { fr.gender = "she"; renderConverter(); });
  /* 3 해요 / 안 해요 */
  $(".yn-yes").classList.toggle("active", !fr.neg);
  $(".yn-no").classList.toggle("active", fr.neg);
  $(".yn-yes").addEventListener("click", () => { fr.neg = false; renderConverter(); });
  $(".yn-no").addEventListener("click", () => { fr.neg = true; renderConverter(); });
  /* 4 빈도 */
  $(".conv-freq-wrap").hidden = fr.neg;
  renderFreqChips($(".conv-freq"), mode, fr.sel, () => { renderConverter(); if (friendReady(fr)) speak(heSentence(fr)); });
  renderConvResult();
}
function updateCheckTarget() {
  const el = document.querySelector("#check-box .check-target");
  const a = findAct(fr.id || "brush");
  if (el) el.innerHTML = `기준 질문: <b>${a.emoji} ${questionEn(a)}</b> <small>(위 🔁 바꿔 보기에서 고른 질문 · ${subjOf(fr)})</small>`;
}
function renderConvResult() {
  const box = document.querySelector("#conv-box .conv-result");
  if (!box) return;
  updateCheckTarget();
  const a = findAct(fr.id);
  box.innerHTML = "";
  if (!friendReady(fr)) {
    box.innerHTML = `<div class="dlg-status">👆 친구가 말한 <b>몇 번</b>과 <b>언제마다</b>를 골라요. (안 하면 ❌ 안 해요)</div>`;
    return;
  }
  const v = verbOf(a);
  const says = friendSays(fr);
  const he = heSentence(fr);
  box.innerHTML = `
    <div class="conv-flow">
      <div class="conv-line friend-says"><span class="conv-tag">🙆 친구가 한 말</span><span class="conv-en">${says}</span></div>
      <div class="conv-arrow">⬇️ He / She 로 바꿔 쓰기</div>
      <div class="conv-line me-write"><span class="conv-tag">✏️ 내가 쓰는 문장</span><span class="conv-en big">${tokensHtml(heTokens(fr))}</span><span class="conv-ko">${heKo(fr)}</span></div>
    </div>
    <ul class="conv-why">
      <li><span class="hl hl-subj">I</span> → <span class="hl hl-subj">${subjOf(fr)}</span> : 친구 한 명이 주어예요.</li>
      ${fr.neg
        ? `<li><span class="hl hl-neg">don't</span> → <span class="hl hl-neg">doesn't</span> , 뒤에는 동사원형 <span class="hl hl-base">${v}</span> (s 없음!)</li>`
        : `<li><span class="hl hl-verb">${v}</span> → <span class="hl hl-verb">${conj3(v)}</span> : ${conjRule(v)}</li>`}
      ${a.a.split(" ").includes("my") ? `<li><span class="hl hl-pron">my</span> → <span class="hl hl-pron">${fr.gender === "she" ? "her" : "his"}</span> : ${fr.gender === "she" ? "여자 친구는 her" : "남자 친구는 his"}</li>` : ""}
    </ul>
    <div class="fill-actions">
      <button class="btn primary conv-listen">🔊 듣기</button>
      <button class="btn ok conv-save">➕ 친구 대답 기록에 담기</button>
      <button class="btn ghost conv-check">📝 이 문장으로 고쳐 보기</button>
    </div>`;
  box.querySelector(".conv-listen").addEventListener("click", () => speak(he));
  box.querySelector(".conv-save").addEventListener("click", () => {
    if (friends.length >= FRIEND_MAX) { toast(`기록은 ${FRIEND_MAX}개까지 담을 수 있어요. ✕로 지우고 담아요.`); return; }
    friends.push({ id: fr.id, name: cleanName(fr.name), gender: fr.gender, neg: fr.neg, sel: { ...fr.sel } });
    saveFriends(); renderFriendList(); toast(`➕ ${he} → 친구 대답 기록에 담았어요!`);
  });
  box.querySelector(".conv-check").addEventListener("click", () => {
    document.getElementById("check-input").focus();
    document.getElementById("check-box").scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

/* ---------- 📝 내가 쓴 문장 고쳐 보기 ---------- */
function lev(a, b) { return levenshtein(a, b); }
/* 문장에 들어 있는 낱말로 어떤 활동인지 찾아요 (못 찾으면 바꿔 보기에서 고른 질문) */
const LITTLE = new Set(["my", "the", "a", "an", "to", "in", "on"]);
function detectAct(low) {
  let best = null, bestScore = 0;
  ACTIVITIES.forEach(x => {
    const words = x.a.split(" ");
    const v = words[0], v3 = conj3(v);
    const verbHit = low.some((t, i) => i > 0 && (t === v || t === v3 || (t[0] === v[0] && t.length > 2 && (levenshtein(t, v) <= 1 || levenshtein(t, v3) <= 1))));
    const content = words.slice(1).filter(w => !LITTLE.has(w.toLowerCase()));
    const hits = content.filter(w => low.includes(w.toLowerCase())).length;
    let score = hits * 2 + (verbHit ? 1.5 : 0);
    if (content.length && hits === content.length) score += 1;
    if (x.id === fr.id) score += 0.2;
    if (score > bestScore) { bestScore = score; best = x; }
  });
  return bestScore >= 2 ? best : null;
}
function checkSentence(raw) {
  const words0 = raw.replace(/[’‘`]/g, "'").trim().split(/\s+/).map(t => t.toLowerCase().replace(/[.,!?]+$/, ""));
  const a = detectAct(words0) || findAct(fr.id || "brush");
  const text = raw.replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const toks = text.split(" ");
  const low = toks.map(t => t.toLowerCase().replace(/[.,!?]+$/, ""));
  const fix = [];             // { msg, i (바꿀 낱말 위치), to }
  const v = verbOf(a), v3 = conj3(v);
  const subj = low[0];
  const pron = subj === "she" ? "her" : subj === "he" ? "his" : (fr.gender === "she" ? "her" : "his");
  if (["i", "you", "we", "they"].includes(subj)) {
    fix.push({ msg: `친구 한 명의 대답이니 주어는 <b>He</b> / <b>She</b> 또는 친구 이름으로 써요. (${toks[0]} → ${fr.gender === "she" ? "She" : "He"})`, i: 0, to: fr.gender === "she" ? "She" : "He" });
  }
  /* don't · doesn't */
  let neg = false;
  low.forEach((w, i) => {
    if (w === "doesn't" || w === "doesnt") { neg = true; if (w === "doesnt") fix.push({ msg: "doesn't 에는 ' (아포스트로피)를 넣어요.", i, to: "doesn't" }); }
    if (w === "does" && low[i + 1] === "not") neg = true;
    if (w === "don't" || w === "dont") { neg = true; fix.push({ msg: "He / She 는 <b>don't</b> 대신 <b>doesn't</b> 를 써요.", i, to: "doesn't" }); }
    if (w === "do" && low[i + 1] === "not") { neg = true; fix.push({ msg: "He / She 는 <b>do not</b> 대신 <b>does not</b> 을 써요.", i, to: "does" }); }
  });
  /* 동사 찾기 */
  const skip = new Set(["doesn't", "doesnt", "don't", "dont", "not", "always", "usually", "often", "sometimes", "never"]);
  /* do / does 는 "do not · does not" 일 때만 건너뛰어요 (do my homework 의 do 는 동사) */
  const isAux = i => (low[i] === "do" || low[i] === "does") && low[i + 1] === "not";
  const near = (w, t) => lev(w, t) <= (t.length <= 3 ? 1 : 2);
  let vi = -1;
  for (let i = 1; i < low.length; i++) {
    const w = low[i];
    if (skip.has(w) || isAux(i)) continue;
    if (v !== "do" && (w === "do" || w === "does")) continue;
    if (w === v || w === v3 || (w[0] === v[0] && (near(w, v) || near(w, v3)))) { vi = i; break; }
  }
  if (vi < 0) {
    fix.push({ msg: `고른 질문의 동사 <b>${v}</b> 가 보이지 않아요. 질문 <b>${questionEn(a)}</b> 에 맞게 써요.` });
  } else {
    const w = low[vi];
    if (neg) {
      if (w !== v) fix.push({ msg: `doesn't 뒤에는 <b>동사원형</b>을 써요. <b>${w}</b> → <b>${v}</b> (s를 붙이지 않아요!)`, i: vi, to: v });
    } else if (w !== v3) {
      fix.push({ msg: w === v
        ? `주어가 He / She 이면 동사에 s를 붙여요. <b>${v}</b> → <b>${v3}</b> (${conjRule(v)})`
        : `<b>${w}</b> → <b>${v3}</b> 로 고쳐요. (${conjRule(v)})`, i: vi, to: v3 });
    }
  }
  /* my → his / her */
  low.forEach((w, i) => {
    if (w === "my") fix.push({ msg: `<b>my</b> 는 친구에 맞게 <b>his</b>(남자) / <b>her</b>(여자)로 바꿔요. → ${pron}`, i, to: pron });
    if ((subj === "he" && w === "her") || (subj === "she" && w === "his")) {
      if (a.a.split(" ").includes("my")) fix.push({ msg: `주어가 <b>${toks[0]}</b> 이면 <b>${subj === "he" ? "his" : "her"}</b> 를 써요.`, i, to: subj === "he" ? "his" : "her" });
    }
  });
  /* English · TV · YouTube · K-pop 처럼 대문자로 쓰는 낱말 */
  a.a.split(" ").filter(w => /[A-Z]/.test(w)).forEach(w => {
    low.forEach((t, i) => { if (t === w.toLowerCase() && toks[i].replace(/[.,!?]+$/, "") !== w) fix.push({ msg: `<b>${w}</b> 는 대문자로 써요.`, i, to: w }); });
  });
  /* 대문자 · 마침표 */
  if (/^[a-z]/.test(toks[0])) fix.push({ msg: "문장의 첫 글자는 <b>대문자</b>로 써요.", i: 0, cap: true });
  if (!/[.!?]$/.test(text)) fix.push({ msg: "문장 끝에 <b>마침표(.)</b>를 찍어요.", end: true });
  /* 고친 문장 */
  const out = toks.slice();
  const changed = new Set();
  fix.forEach(f => {
    if (f.i == null) return;
    const punct = (out[f.i].match(/[.,!?]+$/) || [""])[0];
    let word = f.to != null ? f.to + punct : out[f.i];
    if (f.cap || f.i === 0) word = word[0].toUpperCase() + word.slice(1);
    out[f.i] = word; changed.add(f.i);
  });
  if (/^[a-z]/.test(out[0])) { out[0] = out[0][0].toUpperCase() + out[0].slice(1); changed.add(0); }
  if (!/[.!?]$/.test(out[out.length - 1])) out[out.length - 1] += ".";
  return { act: a, fix, corrected: out.join(" "), html: out.map((w, i) => changed.has(i) ? `<span class="hl hl-fix">${w}</span>` : w).join(" ") };
}
function renderCheck() {
  const box = document.getElementById("check-box");
  box.innerHTML = `
    <div class="check-target"></div>
    <div class="check-row">
      <input id="check-input" type="text" autocomplete="off" spellcheck="false" placeholder="예) He brush his teeth twice a day." />
      <button class="btn primary check-go">✅ 확인하기</button>
    </div>
    <div class="check-result"></div>`;
  updateCheckTarget();
  const input = box.querySelector("#check-input");
  const go = () => {
    const r = checkSentence(input.value);
    const out = box.querySelector(".check-result");
    if (r) box.querySelector(".check-target").innerHTML = `이 문장은 <b>${r.act.emoji} ${questionEn(r.act)}</b> 의 대답으로 살펴봤어요.`;
    if (!r) { out.innerHTML = '<div class="dlg-status">✏️ 워크시트에 쓴 문장을 그대로 적어요.</div>'; return; }
    if (!r.fix.length) {
      out.innerHTML = `<div class="check-ok">⭐ 잘 썼어요! 고칠 곳이 없어요.<div class="check-sent">${r.corrected}</div></div>`;
      speak(r.corrected);
      return;
    }
    out.innerHTML = `<div class="check-bad"><div class="check-head">🔧 고칠 곳이 ${r.fix.length}군데 있어요</div>
      <ol>${r.fix.map(f => `<li>${f.msg}</li>`).join("")}</ol>
      <div class="check-sent-label">✏️ 이렇게 고쳐 써요</div>
      <div class="check-sent">${r.html}</div>
      <div class="fill-actions"><button class="btn primary check-listen">🔊 고친 문장 듣기</button><button class="btn ghost check-use">⬆️ 입력 칸에 고친 문장 넣기</button></div></div>`;
    out.querySelector(".check-listen").addEventListener("click", () => speak(r.corrected));
    out.querySelector(".check-use").addEventListener("click", () => { input.value = r.corrected; go(); });
  };
  box.querySelector(".check-go").addEventListener("click", go);
  input.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
}

/* ---------- 👫 친구 대답 기록 ---------- */
function renderFriendList() {
  const box = document.getElementById("friend-list");
  document.getElementById("friend-count").textContent = `${friends.length}개`;
  box.innerHTML = "";
  if (!friends.length) {
    box.innerHTML = '<p class="practice-empty">아직 기록이 없어요. 위 🔁 바꿔 보기에서 <b>➕ 친구 대답 기록에 담기</b>를 눌러요.</p>';
    return;
  }
  friends.forEach((f, i) => {
    const a = findAct(f.id);
    const row = document.createElement("div");
    row.className = "friend-row tone-" + (i % 6);
    const who = document.createElement("div");
    who.className = "friend-who";
    who.innerHTML = `<span class="friend-emoji">${a.emoji}</span><span>${subjOf(f)}</span><small>${f.neg ? "❌ 안 해요" : "⭕ 해요"}</small>`;
    const body = document.createElement("div");
    body.className = "friend-body";
    body.innerHTML = `<div class="friend-q">Q. ${questionEn(a)}</div><div class="friend-says">🙆 ${friendSays(f)}</div>
      <div class="friend-he">✏️ ${tokensHtml(heTokens(f))}</div><div class="ko">${heKo(f)}</div>`;
    const tools = document.createElement("div");
    tools.className = "plan-tools";
    const sp = document.createElement("button");
    sp.className = "speak-btn small"; sp.textContent = "🔊"; sp.setAttribute("aria-label", "듣기");
    sp.addEventListener("click", () => speak(heSentence(f)));
    const del = document.createElement("button");
    del.className = "premove"; del.textContent = "✕"; del.title = "지우기";
    del.addEventListener("click", () => { friends.splice(i, 1); saveFriends(); renderFriendList(); });
    tools.append(sp, del);
    row.append(who, body, tools);
    box.appendChild(row);
  });
}
document.getElementById("friend-listen-all").addEventListener("click", () => {
  if (friends.length) speak(friends.map(heSentence).join(" "));
});

/* ---------- 📚 우리 앱의 동사 바꾸기 모음 ---------- */
function renderVerbTable() {
  const box = document.getElementById("verb-table");
  const groups = [
    { key: "s", label: "+s", test: v => conjRule(v) === "대부분의 동사는 +s" },
    { key: "es", label: "+es (s · sh · ch · x · o)", test: v => /\+es$/.test(conjRule(v)) && !/y를 i/.test(conjRule(v)) },
    { key: "ies", label: "y → ies", test: v => /y를 i/.test(conjRule(v)) },
    { key: "has", label: "특별 (have → has)", test: v => v === "have" },
  ];
  const verbs = [...new Set(ACTIVITIES.map(verbOf))];
  box.innerHTML = groups.map(g => {
    const list = verbs.filter(g.test);
    return `<div class="verb-group vg-${g.key}"><h3>${g.label} <span class="count">${list.length}개</span></h3><div class="verb-chips">${
      list.map(v => `<button class="verb-chip" data-say="${conj3(v)}">${v} → <b>${conj3(v)}</b></button>`).join("")}</div></div>`;
  }).join("");
  box.querySelectorAll(".verb-chip").forEach(b => b.addEventListener("click", () => speak(b.dataset.say, 0.8)));
}
let checkBuilt = false;
function renderFriendTab() {
  if (!checkBuilt) { renderCheck(); checkBuilt = true; }   // 입력한 문장은 탭을 옮겨도 그대로
  renderConverter(); renderFriendList();
}

/* ===========================================================
 * 🌱 초급 · 🌿 중급 (맨 위 탭) : 수준마다 고른 질문과 대답을 따로 저장해요
 * =========================================================== */
const MODE_GUIDE = {
  basic: "🌱 <b>초급</b>: <b>🔢 몇 번?</b>(once ~ six times)과 <b>📅 언제마다?</b>(a day · a week · a month · a year)를 골라 대답해요. 예) I brush my teeth <b>twice a day</b>.",
  mid: "🌿 <b>중급</b>: 초급 대답에 <b>📊 빈도부사</b>(always · usually · often · sometimes · never)를 동사 앞에 넣고, <b>➕ 언제·누구와</b>를 덧붙여요. 예) I <b>usually</b> brush my teeth twice a day <b>after meals</b>.",
};
function renderModeBar() {
  document.body.classList.toggle("mode-mid", mode === "mid");
  document.querySelectorAll(".mode-bar .mode-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
  document.querySelectorAll(".mode-guide").forEach(el => { el.innerHTML = MODE_GUIDE[mode]; });
}
function setMode(m) {
  if (m === mode) return;
  mode = m; myQs = qaStore[mode]; curQ = 0;
  persist(); synth.cancel(); hidePopup();
  renderModeBar(); refreshAskCards(); renderPicked(); renderBuilder(); updateBadges();
  if (document.getElementById("tab-practice").classList.contains("active")) renderPractice();
  if (document.getElementById("tab-friend").classList.contains("active")) renderFriendTab();
  toast(`${LEVEL_LABEL[mode]} 으로 바꿨어요. 고른 질문과 대답은 수준마다 따로 저장돼요.`);
}
document.querySelectorAll(".mode-bar .mode-btn").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));

/* ---------- 초기 렌더 ---------- */
renderModeBar();
renderBook();
renderAskCards();
renderPicked();
renderReactions();
renderLadder();
renderBuilder();
renderRules();
renderVerbTable();
renderFriendTab();
updateBadges();

/* ---------- 탭 전환 ---------- */
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    const tab = btn.dataset.tab;
    document.getElementById("tab-" + tab).classList.add("active");
    synth.cancel();
    hidePopup();
    if (tab === "practice") renderPractice();
    else if (tab === "answer") renderBuilder();
    else if (tab === "ask") { refreshAskCards(); renderPicked(); }
    else if (tab === "friend") renderFriendTab();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

/* ---------- 속도 조절 ---------- */
document.getElementById("rate").addEventListener("input", e => {
  speakRate = parseFloat(e.target.value);
});
