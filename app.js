"use strict";

const { SUITS, RED_SUITS, RANKS } = CardLogic;

const PRESETS = {
  keyRank: { name: "Basic: Key Rank", label: "Key Rank", type: "rank", defaultRank: "8" },
  singleSuit: { name: "Basic: Single Suit", label: "Single Suit", type: "suit", defaultSuit: "♠" },
  twoBucket: { name: "Basic: Two-Bucket", label: "Two-Bucket", type: "two" },
  crazyEights: { name: "Crazy Eights / Uno", label: "Crazy Eights", type: "eights" },
  president: { name: "President / Daifugo", label: "President", type: "president" },
  trickTaking: { name: "Trick-Taking", label: "Trick-Taking", type: "tricks" },
  blackjack: { name: "Blackjack Hi-Lo", label: "Hi-Lo", type: "hilo" },
  missingCard: { name: "Missing Card 1 deck", label: "Missing Card 1 deck", type: "missingCard", defaultSuit: "♠" }
};

const els = {
  preset: document.querySelector("#presetSelect"),
  settingsButton: document.querySelector("#settingsButton"),
  progressText: document.querySelector("#progressText"),
  trackText: document.querySelector("#trackText"),
  progressToggle: document.querySelector("#progressToggle"),
  cardStage: document.querySelector("#cardStage"),
  card: document.querySelector("#card"),
  topCorner: document.querySelector("#topCorner"),
  centerSuit: document.querySelector("#centerSuit"),
  bottomCorner: document.querySelector("#bottomCorner"),
  dealHint: document.querySelector("#dealHint"),
  autoButton: document.querySelector("#autoButton"),
  quizNowButton: document.querySelector("#quizNowButton"),
  newDeckButton: document.querySelector("#newDeckButton"),
  statsButton: document.querySelector("#statsButton"),
  quizTitle: document.querySelector("#quizTitle"),
  quizModal: document.querySelector("#quizModal"),
  quizQuestions: document.querySelector("#quizQuestions"),
  submitQuizButton: document.querySelector("#submitQuizButton"),
  quizResult: document.querySelector("#quizResult"),
  feedbackText: document.querySelector("#feedbackText"),
  breakdown: document.querySelector("#breakdown"),
  continueButton: document.querySelector("#continueButton"),
  newQuizDeckButton: document.querySelector("#newQuizDeckButton"),
  settingsModal: document.querySelector("#settingsModal"),
  closeSettingsButton: document.querySelector("#closeSettingsButton"),
  rankSelect: document.querySelector("#rankSelect"),
  suitSelect: document.querySelector("#suitSelect"),
  countFrameSelect: document.querySelector("#countFrameSelect"),
  stopPointSelect: document.querySelector("#stopPointSelect"),
  speedSelect: document.querySelector("#speedSelect"),
  progressVisibleInput: document.querySelector("#progressVisibleInput"),
  statsModal: document.querySelector("#statsModal"),
  closeStatsButton: document.querySelector("#closeStatsButton"),
  streakStat: document.querySelector("#streakStat"),
  speedStat: document.querySelector("#speedStat"),
  quizStat: document.querySelector("#quizStat"),
  modeStats: document.querySelector("#modeStats"),
  accuracyStat: document.querySelector("#accuracyStat"),
  resetStatsButton: document.querySelector("#resetStatsButton")
};

let deck = [];
let dealt = [];
let presetKey = "keyRank";
let rank = "8";
let suit = "♠";
let countFrame = "remaining";
let stopPoint = "random20";
let autoSpeed = 1000;
let autoTimer = null;
let isAuto = false;
let progressVisible = true;
let quizNextStop = null;
let deckStartedAt = 0;
let deckAllCorrect = true;
let wakeLock = null;
let quizAnswers = {};
let missingCardRound = null;

const defaultStats = {
  streak: 0,
  bestSpeed: null,
  quizzes: 0,
  exact: 0,
  answers: 0,
  modes: {}
};

function loadStats() {
  try { return { ...defaultStats, ...JSON.parse(localStorage.getItem("cardCounterStats") || "{}") }; }
  catch { return { ...defaultStats }; }
}

let stats = loadStats();

function saveStats() {
  localStorage.setItem("cardCounterStats", JSON.stringify(stats));
}

function setRandomStop() {
  quizNextStop = dealt.length + CardLogic.randomStopOffset(stopPoint);
}

function isRandomStop() {
  return stopPoint === "random8" || stopPoint === "random20";
}

function newDeck() {
  stopAuto();
  const preset = PRESETS[presetKey];
  missingCardRound = preset.type === "missingCard"
    ? CardLogic.createMissingCardRound(suit)
    : null;
  deck = missingCardRound
    ? [...missingCardRound.revealCards]
    : CardLogic.createDeck();
  dealt = [];
  deckStartedAt = Date.now();
  deckAllCorrect = true;
  quizAnswers = {};
  if (preset.type === "missingCard") quizNextStop = null;
  else if (isRandomStop()) setRandomStop();
  else if (stopPoint === "15") quizNextStop = 15;
  else quizNextStop = 52;
  els.quizNowButton.hidden = preset.type === "missingCard";
  els.newDeckButton.textContent = preset.type === "missingCard" ? "New Round" : "New Deck";
  els.continueButton.textContent = preset.type === "missingCard" ? "New Round" : "Continue Deck";
  els.newQuizDeckButton.hidden = preset.type === "missingCard";
  renderCard(null);
  updateStatus();
  closeModals();
}

function isRed(card) { return RED_SUITS.includes(card.suit); }

function renderCard(card) {
  els.card.classList.remove("red", "flip");
  if (!card) {
    els.topCorner.textContent = "–";
    els.centerSuit.textContent = PRESETS[presetKey].type === "missingCard" ? suit : "♠";
    els.bottomCorner.textContent = "–";
    els.dealHint.textContent = PRESETS[presetKey].type === "missingCard" ? "Tap to reveal" : "Tap to deal";
    return;
  }
  els.topCorner.textContent = card.rank;
  els.centerSuit.textContent = card.suit;
  els.bottomCorner.textContent = card.rank;
  els.card.classList.toggle("red", isRed(card));
  els.dealHint.textContent = PRESETS[presetKey].type === "missingCard" ? "Tap for next card" : "";
  void els.card.offsetWidth;
  els.card.classList.add("flip");
  window.setTimeout(() => els.card.classList.remove("flip"), 80);
}

function updateStatus() {
  const preset = PRESETS[presetKey];
  const total = preset.type === "missingCard" ? 12 : 52;
  els.progressText.textContent = `${dealt.length} / ${total}`;
  els.progressText.hidden = !progressVisible;
  els.progressToggle.textContent = progressVisible ? "Hide" : "Show";
  els.progressToggle.setAttribute("aria-label", progressVisible ? "Hide progress" : "Show progress");

  if (preset.type === "rank") els.trackText.textContent = `Track: ${rank}s`;
  if (preset.type === "suit") els.trackText.textContent = `Track: ${suit}`;
  if (preset.type === "two") els.trackText.textContent = `Track: ${rank}s & ${suit}`;
  if (preset.type === "eights") els.trackText.textContent = "Track: 8s & Dry Suit";
  if (preset.type === "president") els.trackText.textContent = "Track: 2s & Aces";
  if (preset.type === "tricks") els.trackText.textContent = `Track: ${suit} & Q♠ / Aces`;
  if (preset.type === "hilo") els.trackText.textContent = `Hi-Lo: ${hiloCount()}`;
  if (preset.type === "missingCard") els.trackText.textContent = `Missing: ${suit}`;
}

function dealNext() {
  if (!els.quizModal.hidden || !els.settingsModal.hidden || !els.statsModal.hidden) return;
  const preset = PRESETS[presetKey];
  const total = preset.type === "missingCard" ? 12 : 52;
  if (dealt.length >= total) {
    stopAuto();
    return;
  }
  if (deck.length === 0) return;
  const card = deck.shift();
  dealt.push(card);
  renderCard(card);
  updateStatus();

  if (preset.type === "missingCard") {
    if (dealt.length === 12) {
      stopAuto();
      openQuiz();
    }
  } else if (dealt.length === 52) {
    stopAuto();
    openQuiz();
  } else if (stopPoint === "15" && dealt.length > 0 && dealt.length % 15 === 0) {
    stopAuto();
    openQuiz();
  } else if (isRandomStop() && dealt.length === quizNextStop) {
    stopAuto();
    openQuiz();
  }
}

function hiloCount() {
  return CardLogic.hiloCount(dealt);
}

function stopAuto() {
  if (autoTimer) window.clearInterval(autoTimer);
  autoTimer = null;
  isAuto = false;
  els.autoButton.textContent = `Auto: ${(autoSpeed / 1000).toFixed(autoSpeed % 1000 ? 2 : 1)}s`;
  releaseWakeLock();
}

async function acquireWakeLock() {
  try {
    if ("wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen");
  } catch {}
}

async function releaseWakeLock() {
  if (wakeLock) {
    try { await wakeLock.release(); } catch {}
    wakeLock = null;
  }
}

function toggleAuto() {
  if (isAuto) {
    stopAuto();
    return;
  }
  const total = PRESETS[presetKey].type === "missingCard" ? 12 : 52;
  if (dealt.length >= total) newDeck();
  isAuto = true;
  els.autoButton.textContent = "Pause";
  acquireWakeLock();
  autoTimer = window.setInterval(dealNext, autoSpeed);
  dealNext();
}

function numericAnswers(max) {
  const wrap = document.createElement("div");
  wrap.className = "quiz-answer-grid";
  for (let i = 0; i <= max; i++) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = i;
    button.dataset.value = i;
    wrap.appendChild(button);
  }
  return wrap;
}

function suitAnswers() {
  const wrap = document.createElement("div");
  wrap.className = "quiz-answer-grid";
  SUITS.forEach(s => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = s;
    button.dataset.value = s;
    wrap.appendChild(button);
  });
  return wrap;
}

function cardRankAnswers(suit) {
  const wrap = document.createElement("div");
  wrap.className = "quiz-answer-grid";
  RANKS.forEach(cardRank => {
    const button = document.createElement("button");
    const card = { rank: cardRank, suit };
    button.type = "button";
    button.textContent = `${cardRank}${suit}`;
    button.classList.toggle("red", isRed(card));
    button.dataset.value = cardRank;
    wrap.appendChild(button);
  });
  return wrap;
}

function hiloAnswers() {
  const wrap = document.createElement("div");
  wrap.className = "quiz-answer-grid";
  for (let i = -20; i <= 20; i++) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = i > 0 ? `+${i}` : String(i);
    button.dataset.value = i;
    wrap.appendChild(button);
  }
  return wrap;
}

function addQuestion(id, prompt, answerControl) {
  const question = document.createElement("div");
  question.className = "quiz-question";
  question.dataset.id = id;
  const label = document.createElement("label");
  label.textContent = prompt;
  question.appendChild(label);
  question.appendChild(answerControl);
  answerControl.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    answerControl.querySelectorAll("button").forEach(b => b.classList.remove("selected"));
    button.classList.add("selected");
    quizAnswers[id] = button.dataset.value;
  });
  els.quizQuestions.appendChild(question);
}

function openQuiz() {
  els.quizQuestions.replaceChildren();
  els.quizResult.hidden = true;
  els.submitQuizButton.hidden = false;
  quizAnswers = {};
  const preset = PRESETS[presetKey];
  const frame = countFrame === "remaining" ? "remain" : "have been played";

  els.quizTitle.textContent = preset.type === "missingCard"
    ? "Missing Card 1 deck"
    : "Stop & Quiz";
  if (preset.type === "missingCard") {
    addQuestion("missingCard", `Which ${suit} card was missing?`, cardRankAnswers(suit));
  } else if (preset.type === "rank") {
    addQuestion("rank", `How many ${rank}s ${frame}?`, numericAnswers(4));
  } else if (preset.type === "suit") {
    addQuestion("suit", `How many ${suit} cards ${frame}?`, numericAnswers(13));
  } else if (preset.type === "two") {
    addQuestion("rank", `How many ${rank}s ${frame}?`, numericAnswers(4));
    addQuestion("suit", `How many ${suit} cards ${frame}?`, numericAnswers(13));
  } else if (preset.type === "eights") {
    addQuestion("rank", `How many 8s ${frame}?`, numericAnswers(4));
    addQuestion("drySuit", "Which suit has the most cards played?", suitAnswers());
  } else if (preset.type === "president") {
    addQuestion("twos", `How many 2s ${frame}?`, numericAnswers(4));
    addQuestion("aces", `How many aces ${frame}?`, numericAnswers(4));
  } else if (preset.type === "tricks") {
    addQuestion("trump", `How many ${suit} cards ${frame}?`, numericAnswers(13));
    addQuestion("queenSpades", `How many cards in Q♠ ${countFrame === "remaining" ? "remain" : "played"}?`, numericAnswers(1));
    addQuestion("aces", `How many aces ${frame}?`, numericAnswers(4));
  } else if (preset.type === "hilo") {
    addQuestion("hilo", "What is the current Hi-Lo running count?", hiloAnswers());
  }

  els.quizModal.hidden = false;
}

function frameCount(total, filter) {
  return CardLogic.countInFrame(dealt, total, filter, countFrame);
}

function actualDrySuit() {
  return CardLogic.mostPlayedSuits(dealt);
}

function hiloAnswerLabel(count) {
  return count > 0 ? `+${count}` : String(count);
}

function submitQuiz() {
  const preset = PRESETS[presetKey];
  const questions = [...els.quizQuestions.querySelectorAll(".quiz-question")];
  const missing = questions.some(question => !quizAnswers[question.dataset.id]);
  if (missing) {
    els.feedbackText.textContent = "Choose an answer for every question.";
    els.quizResult.hidden = false;
    els.submitQuizButton.hidden = true;
    els.breakdown.replaceChildren();
    return;
  }

  const checks = [];
  if (preset.type === "missingCard") {
    checks.push({
      id: "missingCard",
      label: "Missing card",
      actual: missingCardRound.missingCard.rank,
      type: "card"
    });
  } else if (preset.type === "rank") {
    checks.push({ id: "rank", label: `${rank}s`, actual: frameCount(4, c => c.rank === rank), type: "number" });
  } else if (preset.type === "suit") {
    checks.push({ id: "suit", label: `${suit} cards`, actual: frameCount(13, c => c.suit === suit), type: "number" });
  } else if (preset.type === "two") {
    checks.push({ id: "rank", label: `${rank}s`, actual: frameCount(4, c => c.rank === rank), type: "number" });
    checks.push({ id: "suit", label: `${suit} cards`, actual: frameCount(13, c => c.suit === suit), type: "number" });
  } else if (preset.type === "eights") {
    checks.push({ id: "rank", label: "8s", actual: frameCount(4, c => c.rank === "8"), type: "number" });
    checks.push({ id: "drySuit", label: "Dry Suit", actual: actualDrySuit(), type: "suit" });
  } else if (preset.type === "president") {
    checks.push({ id: "twos", label: "2s", actual: frameCount(4, c => c.rank === "2"), type: "number" });
    checks.push({ id: "aces", label: "Aces", actual: frameCount(4, c => c.rank === "A"), type: "number" });
  } else if (preset.type === "tricks") {
    checks.push({ id: "trump", label: `${suit} cards`, actual: frameCount(13, c => c.suit === suit), type: "number" });
    checks.push({ id: "queenSpades", label: "Q♠", actual: frameCount(1, c => c.rank === "Q" && c.suit === "♠"), type: "number" });
    checks.push({ id: "aces", label: "Aces", actual: frameCount(4, c => c.rank === "A"), type: "number" });
  } else if (preset.type === "hilo") {
    checks.push({ id: "hilo", label: "Hi-Lo", actual: hiloCount(), type: "hilo" });
  }

  let exactCount = 0;
  els.breakdown.replaceChildren();
  checks.forEach(check => {
    const guess = quizAnswers[check.id];
    let diff = 0;
    let exact = false;
    let close = false;
    if (check.type === "number") {
      diff = Number(guess) - check.actual;
      exact = diff === 0;
      close = Math.abs(diff) === 1;
    } else if (check.type === "hilo") {
      const guessNumber = Number(guess);
      diff = guessNumber - check.actual;
      exact = diff === 0;
      close = Math.abs(diff) === 1;
    } else if (check.type === "card") {
      exact = guess === check.actual;
      diff = exact ? 0 : 1;
    } else {
      exact = check.actual.includes(guess);
      diff = exact ? 0 : 1;
    }
    if (exact) exactCount++;

    const status = document.createElement("p");
    const actualText = formatActual(check);
    const guessText = formatGuess(check, guess);
    status.textContent = exact
      ? `✓ ${check.label}: Correct — ${actualText}${check.type === "suit" ? "" : `; you answered ${guessText}`}`
      : close
        ? `±1 ${check.label}: you answered ${guessText}; correct answer ${actualText}`
        : `✗ ${check.label}: you answered ${guessText}; correct answer ${actualText} (off by ${Math.abs(diff)})`;
    els.breakdown.appendChild(status);
  });

  els.feedbackText.textContent = exactCount === checks.length
    ? `✓ Exact — ${exactCount}/${checks.length}`
    : `Result — ${exactCount}/${checks.length} exact`;

  stats.answers += checks.length;
  stats.exact += exactCount;
  stats.quizzes++;
  stats.streak = exactCount === checks.length ? stats.streak + 1 : 0;
  const mode = stats.modes[presetKey] || { answers: 0, exact: 0 };
  mode.answers += checks.length;
  mode.exact += exactCount;
  stats.modes[presetKey] = mode;
  saveStats();
  renderBreakdown();
  els.quizResult.hidden = false;
  els.submitQuizButton.hidden = true;

  if (exactCount !== checks.length) deckAllCorrect = false;
  if (dealt.length === 52 && deckAllCorrect) {
    const seconds = (Date.now() - deckStartedAt) / 1000;
    if (!stats.bestSpeed || seconds < stats.bestSpeed) stats.bestSpeed = seconds;
    saveStats();
  }
}

function formatGuess(check, guess) {
  if (check.type === "card") return `${guess}${suit}`;
  return check.type === "hilo" ? hiloAnswerLabel(Number(guess)) : guess;
}

function formatActual(check) {
  if (check.type === "hilo") return hiloAnswerLabel(check.actual);
  if (check.type === "suit") return check.actual.join(" or ");
  if (check.type === "card") return `${check.actual}${suit}`;
  return check.actual;
}

function renderBreakdown() {
  const preset = PRESETS[presetKey];
  const breakdown = document.createElement("div");
  let cards = [];
  let title = "";
  if (preset.type === "missingCard") { cards = RANKS.map(r => ({ rank: r, suit })); title = `Missing ${suit}`; }
  else if (preset.type === "rank") { cards = RANKS.includes(rank) ? SUITS.map(s => ({ rank, suit: s })) : []; title = `${rank}s`; }
  else if (preset.type === "suit") { cards = RANKS.map(r => ({ rank: r, suit })); title = suit; }
  else if (preset.type === "two") {
    cards = SUITS.map(s => ({ rank, suit: s })).concat(RANKS.map(r => ({ rank: r, suit })));
  } else if (preset.type === "eights") { cards = SUITS.map(s => ({ rank: "8", suit: s })); title = "8s"; }
  else if (preset.type === "president") { cards = SUITS.map(s => ({ rank: "2", suit: s })).concat(SUITS.map(s => ({ rank: "A", suit: s }))); title = "2s / Aces"; }
  else if (preset.type === "tricks") { cards = RANKS.map(r => ({ rank: r, suit })).concat(SUITS.map(s => ({ rank: "A", suit: s })), [{ rank: "Q", suit: "♠" }]); title = `${suit} / Aces / Q♠`; }

  if (cards.length) {
    const legend = document.createElement("p");
    legend.className = "breakdown-legend";
    legend.textContent = "Light cards have been dealt; dark cards are still unseen.";
    breakdown.appendChild(legend);
    const row = document.createElement("div");
    row.className = "breakdown-row";
    const label = document.createElement("strong");
    label.textContent = title || "Tracked";
    const grid = document.createElement("div");
    grid.className = "mini-cards";
    cards.forEach(card => {
      const mini = document.createElement("span");
      mini.className = "mini-card";
      const played = dealt.some(c => c.rank === card.rank && c.suit === card.suit);
      if (played) mini.classList.add("played");
      if (isRed(card)) mini.classList.add("red");
      mini.textContent = `${card.rank}${card.suit}`;
      grid.appendChild(mini);
    });
    row.appendChild(label);
    row.appendChild(grid);
    breakdown.appendChild(row);
  }
  els.breakdown.appendChild(breakdown);
}

function closeModals() {
  els.quizModal.hidden = true;
  els.settingsModal.hidden = true;
  els.statsModal.hidden = true;
}

function openSettings() {
  els.settingsModal.hidden = false;
  els.rankSelect.value = rank;
  els.suitSelect.value = suit;
  els.countFrameSelect.value = countFrame;
  els.stopPointSelect.value = stopPoint;
  els.speedSelect.value = String(autoSpeed);
  els.progressVisibleInput.checked = progressVisible;
}

function openStats() {
  stopAuto();
  els.streakStat.textContent = stats.streak;
  els.speedStat.textContent = stats.bestSpeed ? `${stats.bestSpeed.toFixed(1)}s` : "—";
  els.quizStat.textContent = stats.quizzes;
  els.accuracyStat.textContent = stats.answers ? `${Math.round(stats.exact / stats.answers * 100)}%` : "0%";
  els.modeStats.replaceChildren();
  for (const [key, value] of Object.entries(stats.modes)) {
    const row = document.createElement("div");
    row.className = "mode-stat";
    const name = document.createElement("span");
    name.textContent = PRESETS[key]?.name || key;
    const accuracy = document.createElement("strong");
    accuracy.textContent = value.answers ? `${Math.round(value.exact / value.answers * 100)}%` : "0%";
    row.append(name, accuracy);
    els.modeStats.appendChild(row);
  }
  els.statsModal.hidden = false;
}

function initSelectors() {
  for (const [key, preset] of Object.entries(PRESETS)) {
    const option = document.createElement("option");
    option.value = key;
    option.textContent = preset.name;
    els.preset.appendChild(option);
  }
  RANKS.forEach(r => {
    const option = document.createElement("option");
    option.value = r;
    option.textContent = r;
    els.rankSelect.appendChild(option);
  });
  SUITS.forEach(s => {
    const option = document.createElement("option");
    option.value = s;
    option.textContent = s;
    els.suitSelect.appendChild(option);
  });
}

els.preset.addEventListener("change", () => {
  presetKey = els.preset.value;
  const preset = PRESETS[presetKey];
  if (preset.defaultRank) rank = preset.defaultRank;
  if (preset.defaultSuit) suit = preset.defaultSuit;
  newDeck();
});

els.cardStage.addEventListener("click", dealNext);
els.cardStage.addEventListener("keydown", event => {
  if (event.key === "Enter") dealNext();
});
window.addEventListener("keydown", event => {
  if (event.code === "Space" && els.quizModal.hidden && els.settingsModal.hidden && els.statsModal.hidden) {
    event.preventDefault();
    dealNext();
  }
});

els.autoButton.addEventListener("click", toggleAuto);
els.quizNowButton.addEventListener("click", () => {
  stopAuto();
  openQuiz();
});
els.newDeckButton.addEventListener("click", newDeck);
els.newQuizDeckButton.addEventListener("click", newDeck);
els.continueButton.addEventListener("click", () => {
  if (PRESETS[presetKey].type === "missingCard") {
    newDeck();
    return;
  }
  els.quizModal.hidden = true;
  if (isRandomStop()) setRandomStop();
  else if (stopPoint === "15") quizNextStop = dealt.length + 15;
});
els.submitQuizButton.addEventListener("click", submitQuiz);

els.settingsButton.addEventListener("click", openSettings);
els.closeSettingsButton.addEventListener("click", () => els.settingsModal.hidden = true);
els.statsButton.addEventListener("click", openStats);
els.closeStatsButton.addEventListener("click", () => els.statsModal.hidden = true);

els.rankSelect.addEventListener("change", () => { rank = els.rankSelect.value; newDeck(); });
els.suitSelect.addEventListener("change", () => { suit = els.suitSelect.value; newDeck(); });
els.countFrameSelect.addEventListener("change", () => { countFrame = els.countFrameSelect.value; });
els.stopPointSelect.addEventListener("change", () => {
  stopPoint = els.stopPointSelect.value;
  if (isRandomStop()) setRandomStop();
  else if (stopPoint === "15") quizNextStop = dealt.length + 15;
  else quizNextStop = 52;
});
els.speedSelect.addEventListener("change", () => {
  autoSpeed = Number(els.speedSelect.value);
  if (isAuto) { stopAuto(); toggleAuto(); } else updateStatus();
  els.autoButton.textContent = `Auto: ${(autoSpeed / 1000).toFixed(autoSpeed % 1000 ? 2 : 1)}s`;
});
els.progressVisibleInput.addEventListener("change", () => { progressVisible = els.progressVisibleInput.checked; updateStatus(); });
els.progressToggle.addEventListener("click", () => {
  progressVisible = !progressVisible;
  els.progressVisibleInput.checked = progressVisible;
  updateStatus();
});
els.resetStatsButton.addEventListener("click", () => {
  stats = { ...defaultStats, modes: {} };
  saveStats();
  openStats();
});

[els.quizModal, els.settingsModal, els.statsModal].forEach(modal => {
  modal.addEventListener("click", event => {
    if (event.target === modal) modal.hidden = true;
  });
});

initSelectors();
newDeck();
