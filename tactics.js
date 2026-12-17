"use strict";

const SUITS = ["♠", "♥", "♦", "♣"];
const RED_SUITS = ["♥", "♦"];
const HIGH_CARD_ORDER = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const STORAGE_KEY = "cobaltThistleTactics";

const GAME_LABELS = {
  "crazy-eights": "Crazy Eights",
  president: "President / Daifugo",
  "trick-taking": "Trick-Taking"
};

const PRINCIPLE_LABELS = {
  "boss-card-check": "Boss Card Check",
  "stack-ordering": "Stack Ordering",
  "void-exploitation": "Void Exploitation",
  "blocking-the-leader": "Blocking the Leader",
  "power-card-discipline": "Power-Card Discipline"
};

const VERDICTS = {
  optimal: { label: "✓ Optimal", className: "optimal" },
  risky: { label: "~ Playable, but risky", className: "risky" },
  blunder: { label: "✗ Blunder", className: "blunder" }
};

const els = {
  tabs: [...document.querySelectorAll(".tactics-tab")],
  views: {
    puzzles: document.querySelector("#puzzlesView"),
    void: document.querySelector("#voidView"),
    boss: document.querySelector("#bossView")
  },
  streakLabel: document.querySelector("#streakLabel"),
  streakValue: document.querySelector("#streakValue"),
  gameFilter: document.querySelector("#gameFilter"),
  principleFilter: document.querySelector("#principleFilter"),
  difficultyFilter: document.querySelector("#difficultyFilter"),
  puzzleCard: document.querySelector("#puzzleCard"),
  puzzleNumber: document.querySelector("#puzzleNumber"),
  gameTag: document.querySelector("#gameTag"),
  principleTag: document.querySelector("#principleTag"),
  difficultyTag: document.querySelector("#difficultyTag"),
  tableSummary: document.querySelector("#tableSummary"),
  opponentLine: document.querySelector("#opponentLine"),
  opponentSummary: document.querySelector("#opponentSummary"),
  puzzleIntel: document.querySelector("#puzzleIntel"),
  puzzlePrompt: document.querySelector("#puzzlePrompt"),
  puzzleRuleset: document.querySelector("#puzzleRuleset"),
  playHint: document.querySelector("#playHint"),
  playerHand: document.querySelector("#playerHand"),
  selectedPlay: document.querySelector("#selectedPlay"),
  declareSuitWrap: document.querySelector("#declareSuitWrap"),
  declareSuit: document.querySelector("#declareSuit"),
  actionChoices: document.querySelector("#actionChoices"),
  undoMoveButton: document.querySelector("#undoMoveButton"),
  clearMoveButton: document.querySelector("#clearMoveButton"),
  submitMoveButton: document.querySelector("#submitMoveButton"),
  puzzleResult: document.querySelector("#puzzleResult"),
  verdictText: document.querySelector("#verdictText"),
  explanationText: document.querySelector("#explanationText"),
  nextPuzzleButton: document.querySelector("#nextPuzzleButton"),
  randomPuzzleButton: document.querySelector("#randomPuzzleButton"),
  loadError: document.querySelector("#loadError"),
  storageNotice: document.querySelector("#storageNotice"),
  recallStage: document.querySelector("#recallStage"),
  recallCue: document.querySelector("#recallCue"),
  startRecallButton: document.querySelector("#startRecallButton"),
  recallAnswers: document.querySelector("#recallAnswers"),
  recallFeedback: document.querySelector("#recallFeedback"),
  nextRecallButton: document.querySelector("#nextRecallButton"),
  bossTimer: document.querySelector("#bossTimer"),
  bossScenario: document.querySelector("#bossScenario"),
  goneCards: document.querySelector("#goneCards"),
  bossCardFace: document.querySelector("#bossCardFace"),
  bossFeedback: document.querySelector("#bossFeedback"),
  bossAnswers: document.querySelector("#bossAnswers"),
  startBossButton: document.querySelector("#startBossButton"),
  bossSummary: document.querySelector("#bossSummary")
};

const DEFAULT_STATS = { puzzleStreak: 0, voidStreak: 0, bossBest: 0 };

let library = null;
let stats = loadStats();
let activeView = "puzzles";
let currentPuzzle = null;
let selectedCards = [];
let selectedAction = null;
let puzzleScored = false;
let puzzleNumber = 0;
let puzzleBag = [];
let recallBag = [];
let bossBag = [];
let currentRecall = null;
let recallTimeout = null;
let currentBoss = null;
let bossTimer = null;
let bossNextTimeout = null;
let bossEndTime = 0;
let bossRunning = false;
let bossSubmitted = false;
let bossCorrect = 0;
let bossAttempts = 0;

function showStorageNotice() {
  els.storageNotice.hidden = false;
  els.storageNotice.textContent = "Progress could not be saved in this browser.";
}

function loadStats() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(saved);
    return {
      puzzleStreak: Number.isInteger(parsed.puzzleStreak) ? parsed.puzzleStreak : 0,
      voidStreak: Number.isInteger(parsed.voidStreak) ? parsed.voidStreak : 0,
      bossBest: Number.isInteger(parsed.bossBest) ? parsed.bossBest : 0
    };
  } catch (error) {
    console.warn("Could not load Card Tactics progress.", error);
    showStorageNotice();
    return { ...DEFAULT_STATS };
  }
}

function saveStats() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch (error) {
    console.warn("Could not save Card Tactics progress.", error);
    showStorageNotice();
  }
}

function updateStreak(value, label = "Streak") {
  els.streakLabel.textContent = label;
  els.streakValue.textContent = value;
}

function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function takeFromBag(items, bagName, previousId) {
  let bag = bagName === "recall" ? recallBag : bossBag;
  if (bag.length === 0) bag = shuffle(items);
  if (bag.length > 1 && bag[bag.length - 1].id === previousId) {
    [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
  }
  const item = bag.pop();
  if (bagName === "recall") recallBag = bag;
  else bossBag = bag;
  return item;
}

function parseCard(card) {
  return { rank: card.slice(0, -1), suit: card.slice(-1) };
}

function isRed(card) {
  return RED_SUITS.includes(parseCard(card).suit);
}

function expectedBossAnswer(scenario) {
  const { rank, suit } = parseCard(scenario.card);
  const rankIndex = HIGH_CARD_ORDER.indexOf(rank);
  const gone = new Set(scenario.gone);
  const higherCards = HIGH_CARD_ORDER.slice(rankIndex + 1).map(higherRank => `${higherRank}${suit}`);
  return higherCards.every(card => gone.has(card)) ? "unbeatable" : "beatable";
}

function validateLibrary(data) {
  if (!data || !data.rulesets || !Array.isArray(data.puzzles) || !Array.isArray(data.voidRecall) || !Array.isArray(data.bossCards)) {
    throw new Error("Puzzle library is missing a required collection.");
  }

  const puzzleIds = new Set();
  data.puzzles.forEach(puzzle => {
    if (!puzzle.id || puzzleIds.has(puzzle.id)) throw new Error("Puzzle IDs must be present and unique.");
    puzzleIds.add(puzzle.id);
    if (!GAME_LABELS[puzzle.game] || !PRINCIPLE_LABELS[puzzle.principle]) throw new Error(`Unknown tag in ${puzzle.id}.`);
    if (!data.rulesets[puzzle.ruleset]) throw new Error(`Missing ruleset description for ${puzzle.id}.`);
    if (!Array.isArray(puzzle.hand) || !Array.isArray(puzzle.answerKey) || puzzle.answerKey.length === 0) {
      throw new Error(`Puzzle ${puzzle.id} needs a hand and an answer key.`);
    }
    if (new Set(puzzle.hand).size !== puzzle.hand.length) throw new Error(`Puzzle ${puzzle.id} repeats a card in hand.`);
    puzzle.answerKey.forEach(answer => {
      if (answer.action && !["pass", "draw"].includes(answer.action)) throw new Error(`Unknown action in ${puzzle.id}.`);
      if (answer.play) {
        if (!Array.isArray(answer.play) || answer.play.length !== puzzle.playLength) throw new Error(`Invalid play length in ${puzzle.id}.`);
        if (answer.play.some(card => !puzzle.hand.includes(card))) throw new Error(`Answer uses a card outside the hand in ${puzzle.id}.`);
      }
      if (!answer.action && !answer.play) throw new Error(`Empty answer in ${puzzle.id}.`);
      if (!VERDICTS[answer.verdict] || !answer.explanation) throw new Error(`Incomplete feedback in ${puzzle.id}.`);
    });
  });

  const recallIds = new Set();
  data.voidRecall.forEach(scenario => {
    if (!scenario.id || recallIds.has(scenario.id) || !Array.isArray(scenario.events) || !scenario.events.length || !SUITS.includes(scenario.answer)) {
      throw new Error(`Invalid void-recall scenario ${scenario.id || ""}.`);
    }
    recallIds.add(scenario.id);
  });

  const bossIds = new Set();
  data.bossCards.forEach(scenario => {
    if (!scenario.id || bossIds.has(scenario.id) || !Array.isArray(scenario.gone) || !["unbeatable", "beatable"].includes(scenario.answer)) {
      throw new Error(`Invalid boss-card scenario ${scenario.id || ""}.`);
    }
    if (expectedBossAnswer(scenario) !== scenario.answer) throw new Error(`Boss-card answer is inconsistent in ${scenario.id}.`);
    bossIds.add(scenario.id);
  });
}

function fillFilter(select, values, labels, defaultLabel) {
  select.replaceChildren();
  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = defaultLabel;
  select.appendChild(allOption);
  values.forEach(value => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = labels[value] || value;
    select.appendChild(option);
  });
}

function setupFilters() {
  const games = [...new Set(library.puzzles.map(puzzle => puzzle.game))].sort();
  const principles = [...new Set(library.puzzles.map(puzzle => puzzle.principle))].sort();
  const difficulties = [...new Set(library.puzzles.map(puzzle => puzzle.difficulty))].sort((a, b) => a - b);
  fillFilter(els.gameFilter, games, GAME_LABELS, "All games");
  fillFilter(els.principleFilter, principles, PRINCIPLE_LABELS, "All principles");
  fillFilter(els.difficultyFilter, difficulties, {}, "All difficulties");
  difficulties.forEach(difficulty => {
    const option = [...els.difficultyFilter.options].find(item => item.value === String(difficulty));
    if (option) option.textContent = `Level ${difficulty}`;
  });
}

function filteredPuzzles() {
  return library.puzzles.filter(puzzle =>
    (els.gameFilter.value === "all" || puzzle.game === els.gameFilter.value) &&
    (els.principleFilter.value === "all" || puzzle.principle === els.principleFilter.value) &&
    (els.difficultyFilter.value === "all" || String(puzzle.difficulty) === els.difficultyFilter.value)
  );
}

function resetPuzzlePool() {
  puzzleBag = shuffle(filteredPuzzles());
  puzzleNumber = 0;
  showNextPuzzle();
}

function showNextPuzzle() {
  if (puzzleBag.length === 0) {
    puzzleBag = shuffle(filteredPuzzles());
    if (puzzleBag.length > 1 && puzzleBag[puzzleBag.length - 1].id === currentPuzzle?.id) {
      [puzzleBag[0], puzzleBag[puzzleBag.length - 1]] = [puzzleBag[puzzleBag.length - 1], puzzleBag[0]];
    }
  }
  if (puzzleBag.length === 0) {
    currentPuzzle = null;
    els.puzzleCard.hidden = true;
    els.loadError.hidden = false;
    els.loadError.textContent = "No puzzles match those filters.";
    return;
  }
  els.puzzleCard.hidden = false;
  els.loadError.hidden = true;
  currentPuzzle = puzzleBag.pop();
  puzzleNumber++;
  selectedCards = [];
  selectedAction = null;
  puzzleScored = false;
  els.puzzleResult.hidden = true;
  els.nextPuzzleButton.hidden = true;
  els.declareSuit.value = "";
  renderPuzzle();
}

function renderPuzzle() {
  const puzzle = currentPuzzle;
  els.puzzleNumber.textContent = `Puzzle ${puzzleNumber} · ${puzzle.id.toUpperCase()}`;
  els.gameTag.textContent = GAME_LABELS[puzzle.game];
  els.principleTag.textContent = PRINCIPLE_LABELS[puzzle.principle];
  els.difficultyTag.textContent = `Level ${puzzle.difficulty}`;
  els.tableSummary.textContent = puzzle.table;
  els.opponentLine.hidden = puzzle.opponentCards === undefined;
  els.opponentSummary.textContent = puzzle.opponentCards === undefined ? "" : `${puzzle.opponentCards} card${puzzle.opponentCards === 1 ? "" : "s"} left`;
  els.puzzleIntel.replaceChildren();
  puzzle.intel.forEach(note => {
    const item = document.createElement("li");
    item.textContent = note;
    els.puzzleIntel.appendChild(item);
  });
  els.puzzlePrompt.textContent = puzzle.prompt;
  els.puzzleRuleset.textContent = library.rulesets[puzzle.ruleset];
  els.playHint.textContent = puzzle.playLength === 1
    ? "Tap one card"
    : `Tap ${puzzle.playLength} cards in order`;
  renderHand();
  renderActionChoices();
  renderSelectedMove();
  updateMoveControls();
  els.verdictText.className = "verdict";
  updateStreak(stats.puzzleStreak);
}

function availableCards() {
  return new Set(currentPuzzle.answerKey.flatMap(answer => answer.play || []));
}

function renderHand() {
  const cardsAllowed = availableCards();
  els.playerHand.replaceChildren();
  currentPuzzle.hand.forEach(card => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tactics-playing-card";
    button.textContent = card;
    button.setAttribute("aria-label", card);
    const selectedIndex = selectedCards.indexOf(card);
    button.setAttribute("aria-pressed", selectedIndex !== -1 ? "true" : "false");
    if (isRed(card)) button.classList.add("red");
    if (selectedIndex !== -1) {
      const order = document.createElement("span");
      order.className = "play-order";
      order.textContent = selectedIndex + 1;
      button.replaceChildren(order, document.createTextNode(card));
    }
    button.disabled = puzzleScored || !cardsAllowed.has(card) || (selectedCards.length >= currentPuzzle.playLength && selectedIndex === -1);
    button.addEventListener("click", () => toggleCard(card));
    els.playerHand.appendChild(button);
  });
}

function renderActionChoices() {
  const actions = [...new Set(currentPuzzle.answerKey.map(answer => answer.action).filter(Boolean))];
  els.actionChoices.replaceChildren();
  els.actionChoices.hidden = actions.length === 0;
  actions.forEach(action => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "control-button secondary";
    button.textContent = action === "pass" ? "Pass" : "Draw";
    button.setAttribute("aria-pressed", selectedAction === action ? "true" : "false");
    if (selectedAction === action) button.classList.add("action-selected");
    button.disabled = puzzleScored;
    button.addEventListener("click", () => {
      selectedCards = [];
      selectedAction = selectedAction === action ? null : action;
      els.declareSuit.value = "";
      if (!puzzleScored) els.puzzleResult.hidden = true;
      renderHand();
      renderActionChoices();
      renderSelectedMove();
      updateMoveControls();
    });
    els.actionChoices.appendChild(button);
  });
}

function toggleCard(card) {
  if (puzzleScored) return;
  els.puzzleResult.hidden = true;
  selectedAction = null;
  const index = selectedCards.indexOf(card);
  if (index >= 0) {
    selectedCards.splice(index, 1);
  } else if (currentPuzzle.playLength === 1) {
    selectedCards = [card];
  } else if (selectedCards.length < currentPuzzle.playLength) {
    selectedCards.push(card);
  }
  if (!selectedCards.some(selected => currentPuzzle.game === "crazy-eights" && parseCard(selected).rank === "8")) {
    els.declareSuit.value = "";
  }
  renderHand();
  renderActionChoices();
  renderSelectedMove();
  updateMoveControls();
}

function renderSelectedMove() {
  els.selectedPlay.replaceChildren();
  if (selectedAction) {
    els.selectedPlay.textContent = selectedAction === "pass" ? "Pass" : "Draw";
  } else if (selectedCards.length === 0) {
    els.selectedPlay.textContent = "—";
  } else {
    selectedCards.forEach(card => {
      const chip = document.createElement("span");
      chip.className = "selected-play-card";
      chip.textContent = card;
      els.selectedPlay.appendChild(chip);
    });
  }
  const needsSuit = selectedCards.some(card => currentPuzzle.game === "crazy-eights" && parseCard(card).rank === "8");
  els.declareSuitWrap.hidden = !needsSuit;
}

function updateMoveControls() {
  const hasSelectedWild = selectedCards.some(card => currentPuzzle.game === "crazy-eights" && parseCard(card).rank === "8");
  const completePlay = selectedCards.length === currentPuzzle.playLength;
  const completeAction = selectedAction !== null;
  els.submitMoveButton.disabled = puzzleScored || (!completeAction && !completePlay) || (hasSelectedWild && !els.declareSuit.value);
  els.undoMoveButton.disabled = puzzleScored || selectedCards.length === 0;
  els.clearMoveButton.disabled = puzzleScored || (selectedCards.length === 0 && selectedAction === null && !els.declareSuit.value);
}

function sameArray(first, second) {
  return first.length === second.length && first.every((value, index) => value === second[index]);
}

function matchingAnswer() {
  return currentPuzzle.answerKey.find(answer => {
    if (answer.action) return answer.action === selectedAction && selectedCards.length === 0;
    return !selectedAction &&
      sameArray(answer.play, selectedCards) &&
      (answer.declareSuit || "") === (els.declareSuit.value || "");
  });
}

function recordPuzzleAnswer(verdict) {
  stats.puzzleStreak = verdict === "optimal" ? stats.puzzleStreak + 1 : 0;
  saveStats();
  updateStreak(stats.puzzleStreak);
}

function submitMove() {
  if (!currentPuzzle || els.submitMoveButton.disabled) return;
  const answer = matchingAnswer();
  els.puzzleResult.hidden = false;
  if (!answer) {
    els.verdictText.textContent = "Not scored";
    els.verdictText.className = "verdict unscored";
    els.explanationText.textContent = "That move is not covered by this puzzle's answer key. Adjust your play and try again.";
    els.nextPuzzleButton.hidden = true;
    return;
  }

  const verdict = VERDICTS[answer.verdict];
  els.verdictText.textContent = verdict.label;
  els.verdictText.className = `verdict ${verdict.className}`;
  els.explanationText.textContent = answer.explanation;
  els.nextPuzzleButton.hidden = false;
  puzzleScored = true;
  recordPuzzleAnswer(answer.verdict);
  renderHand();
  renderActionChoices();
  updateMoveControls();
}

function bindPuzzleEvents() {
  [els.gameFilter, els.principleFilter, els.difficultyFilter].forEach(select => {
    select.addEventListener("change", resetPuzzlePool);
  });
  els.nextPuzzleButton.addEventListener("click", showNextPuzzle);
  els.randomPuzzleButton.addEventListener("click", showNextPuzzle);
  els.submitMoveButton.addEventListener("click", submitMove);
  els.undoMoveButton.addEventListener("click", () => {
    els.puzzleResult.hidden = true;
    selectedCards.pop();
    renderHand();
    renderSelectedMove();
    updateMoveControls();
  });
  els.clearMoveButton.addEventListener("click", () => {
    els.puzzleResult.hidden = true;
    selectedCards = [];
    selectedAction = null;
    els.declareSuit.value = "";
    renderHand();
    renderActionChoices();
    renderSelectedMove();
    updateMoveControls();
  });
  els.declareSuit.addEventListener("change", () => {
    els.puzzleResult.hidden = true;
    updateMoveControls();
  });
}

function setActiveView(viewName) {
  if (activeView === "void") cancelRecall();
  if (activeView === "boss" && bossRunning) finishBossDrill(true);
  activeView = viewName;
  Object.entries(els.views).forEach(([name, view]) => {
    view.hidden = name !== viewName;
  });
  els.tabs.forEach(tab => {
    const active = tab.dataset.view === viewName;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-pressed", active ? "true" : "false");
  });
  if (viewName === "puzzles") updateStreak(stats.puzzleStreak);
  if (viewName === "void") updateStreak(stats.voidStreak, "Void");
  if (viewName === "boss") updateStreak(stats.bossBest, "Best");
}

function bindTabs() {
  els.tabs.forEach(tab => tab.addEventListener("click", () => setActiveView(tab.dataset.view)));
}

function clearRecallTimer() {
  if (recallTimeout) window.clearTimeout(recallTimeout);
  recallTimeout = null;
}

function cancelRecall() {
  clearRecallTimer();
  currentRecall = null;
  els.recallCue.textContent = "Ready when you are.";
  els.startRecallButton.hidden = false;
  els.recallAnswers.hidden = true;
  els.recallAnswers.replaceChildren();
  els.nextRecallButton.hidden = true;
  els.recallFeedback.textContent = "";
  els.recallFeedback.className = "drill-feedback";
}

function startRecall() {
  if (!library.voidRecall.length) return;
  clearRecallTimer();
  currentRecall = takeFromBag(library.voidRecall, "recall", currentRecall?.id);
  els.startRecallButton.hidden = true;
  els.nextRecallButton.hidden = true;
  els.recallAnswers.hidden = true;
  els.recallAnswers.replaceChildren();
  els.recallFeedback.textContent = "";
  els.recallFeedback.className = "drill-feedback";
  showRecallEvent(0);
}

function showRecallEvent(index) {
  if (index >= currentRecall.events.length) {
    els.recallCue.textContent = "Which suit was Bot A confirmed void in?";
    showRecallAnswers();
    return;
  }
  els.recallCue.textContent = currentRecall.events[index];
  recallTimeout = window.setTimeout(() => showRecallEvent(index + 1), 1500);
}

function showRecallAnswers() {
  els.recallAnswers.replaceChildren();
  SUITS.forEach(suit => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = suit;
    button.dataset.suit = suit;
    button.setAttribute("aria-label", `${suit} suit`);
    if (RED_SUITS.includes(suit)) button.classList.add("red");
    button.addEventListener("click", () => submitRecallAnswer(suit));
    els.recallAnswers.appendChild(button);
  });
  els.recallAnswers.hidden = false;
}

function submitRecallAnswer(suit) {
  if (!currentRecall || !els.recallAnswers.hidden) return;
  els.recallAnswers.hidden = true;
  const correct = suit === currentRecall.answer;
  stats.voidStreak = correct ? stats.voidStreak + 1 : 0;
  saveStats();
  updateStreak(stats.voidStreak, "Void");
  els.recallFeedback.textContent = correct
    ? `✓ Correct — ${suit} was confirmed void. ${currentRecall.explanation}`
    : `✗ The confirmed void was ${currentRecall.answer}. ${currentRecall.explanation}`;
  els.recallFeedback.className = `drill-feedback ${correct ? "correct" : "incorrect"}`;
  els.nextRecallButton.hidden = false;
}

function renderBossScenario() {
  if (bossBag.length === 0) bossBag = shuffle(library.bossCards);
  currentBoss = bossBag.pop();
  els.bossScenario.hidden = false;
  els.goneCards.replaceChildren();
  currentBoss.gone.forEach(card => {
    const chip = document.createElement("span");
    chip.className = "gone-card";
    if (isRed(card)) chip.classList.add("red");
    chip.textContent = card;
    els.goneCards.appendChild(chip);
  });
  els.bossCardFace.textContent = currentBoss.card;
  els.bossCardFace.classList.toggle("red", isRed(currentBoss.card));
  els.bossAnswers.hidden = false;
  els.bossAnswers.querySelectorAll("button").forEach(button => { button.disabled = false; });
  bossSubmitted = false;
  els.bossFeedback.textContent = "";
}

function startBossDrill() {
  if (!library.bossCards.length) return;
  if (bossTimer) window.clearInterval(bossTimer);
  if (bossNextTimeout) window.clearTimeout(bossNextTimeout);
  bossRunning = true;
  bossCorrect = 0;
  bossAttempts = 0;
  bossEndTime = Date.now() + 30000;
  els.bossSummary.hidden = true;
  els.startBossButton.hidden = true;
  els.bossTimer.textContent = "30";
  renderBossScenario();
  bossTimer = window.setInterval(updateBossTimer, 250);
}

function updateBossTimer() {
  const remaining = Math.max(0, Math.ceil((bossEndTime - Date.now()) / 1000));
  els.bossTimer.textContent = String(remaining);
  if (remaining === 0) finishBossDrill(false);
}

function submitBossAnswer(answer) {
  if (!bossRunning || bossSubmitted || !currentBoss) return;
  bossSubmitted = true;
  bossAttempts++;
  const correct = answer === currentBoss.answer;
  if (correct) bossCorrect++;
  els.bossAnswers.querySelectorAll("button").forEach(button => { button.disabled = true; });
  const expected = currentBoss.answer === "unbeatable" ? "BOSS — unbeatable" : "Beatable";
  els.bossFeedback.textContent = correct
    ? `✓ Correct — ${currentBoss.explanation}`
    : `The answer is ${expected}. ${currentBoss.explanation}`;
  bossNextTimeout = window.setTimeout(() => {
    if (bossRunning) renderBossScenario();
  }, 650);
}

function finishBossDrill(stoppedEarly) {
  if (!bossRunning) return;
  bossRunning = false;
  if (bossTimer) window.clearInterval(bossTimer);
  if (bossNextTimeout) window.clearTimeout(bossNextTimeout);
  bossTimer = null;
  bossNextTimeout = null;
  if (bossCorrect > stats.bossBest) stats.bossBest = bossCorrect;
  saveStats();
  updateStreak(stats.bossBest, "Best");
  els.bossTimer.textContent = stoppedEarly ? "—" : "0";
  els.bossScenario.hidden = true;
  els.bossAnswers.hidden = true;
  els.startBossButton.hidden = false;
  els.startBossButton.textContent = "Run Again";
  els.bossSummary.textContent = `${stoppedEarly ? "Drill stopped" : "Time"} — ${bossCorrect} correct out of ${bossAttempts}.`;
  els.bossSummary.hidden = false;
}

function bindDrills() {
  els.startRecallButton.addEventListener("click", startRecall);
  els.nextRecallButton.addEventListener("click", startRecall);
  els.startBossButton.addEventListener("click", startBossDrill);
  els.bossAnswers.addEventListener("click", event => {
    const button = event.target.closest("button[data-boss-answer]");
    if (button) submitBossAnswer(button.dataset.bossAnswer);
  });
}

async function initialize() {
  bindTabs();
  bindPuzzleEvents();
  bindDrills();
  updateStreak(stats.puzzleStreak);
  try {
    const response = await fetch("./puzzles.json", { credentials: "omit", cache: "no-cache" });
    if (!response.ok) throw new Error(`Puzzle data request failed with status ${response.status}.`);
    const data = await response.json();
    validateLibrary(data);
    library = data;
    setupFilters();
    resetPuzzlePool();
  } catch (error) {
    console.error("Card Tactics could not initialize.", error);
    els.puzzleCard.hidden = true;
    els.randomPuzzleButton.hidden = true;
    els.loadError.hidden = false;
    els.loadError.textContent = "Puzzle data could not be loaded. Check your connection and reload the page.";
  }
}

initialize();
