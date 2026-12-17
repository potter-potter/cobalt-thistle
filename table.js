"use strict";

const TABLE_SETTINGS_KEY = "cobaltThistleTableSettings";
const TABLE_STATS_KEY = "cobaltThistleTableStats";
const DEFAULT_TABLE_SETTINGS = {
  quizCadence: "every3",
  quizFocus: "both",
  showDrawCount: true,
  discardPeek: "top",
  highlightLegal: true
};
const DEFAULT_TABLE_STATS = { quizzes: 0, correct: 0, streak: 0 };

const tableEls = {
  settingsButton: document.querySelector("#tableSettingsButton"),
  botCount: document.querySelector("#botCount"),
  drawCountWrap: document.querySelector("#drawCountWrap"),
  drawCount: document.querySelector("#drawCount"),
  playerCount: document.querySelector("#playerCount"),
  activeRule: document.querySelector("#activeRule"),
  turnMessage: document.querySelector("#turnMessage"),
  topDiscard: document.querySelector("#topDiscard"),
  discardHistory: document.querySelector("#discardHistory"),
  lastMove: document.querySelector("#lastMove"),
  playerHand: document.querySelector("#playerHand"),
  stackHint: document.querySelector("#stackHint"),
  selectedPlaySummary: document.querySelector("#selectedPlaySummary"),
  wildSuitPicker: document.querySelector("#wildSuitPicker"),
  wildSuitOptions: document.querySelector("#wildSuitOptions"),
  drawButton: document.querySelector("#drawButton"),
  clearPlayButton: document.querySelector("#clearPlayButton"),
  playButton: document.querySelector("#playButton"),
  countCheckButton: document.querySelector("#countCheckButton"),
  countCheckResults: document.querySelector("#countCheckResults"),
  countEightsValue: document.querySelector("#countEightsValue"),
  countSpadesValue: document.querySelector("#countSpadesValue"),
  countHeartsValue: document.querySelector("#countHeartsValue"),
  countDiamondsValue: document.querySelector("#countDiamondsValue"),
  countClubsValue: document.querySelector("#countClubsValue"),
  tableNotice: document.querySelector("#tableNotice"),
  tableStats: document.querySelector("#tableStats"),
  reshuffleModal: document.querySelector("#reshuffleModal"),
  dismissReshuffleButton: document.querySelector("#dismissReshuffleButton"),
  quizModal: document.querySelector("#quizModal"),
  quizPrompt: document.querySelector("#quizPrompt"),
  quizAnswers: document.querySelector("#quizAnswers"),
  submitQuizButton: document.querySelector("#submitQuizButton"),
  quizFeedback: document.querySelector("#quizFeedback"),
  resumeTurnButton: document.querySelector("#resumeTurnButton"),
  settingsModal: document.querySelector("#settingsModal"),
  closeSettingsButton: document.querySelector("#closeTableSettingsButton"),
  quizCadenceSelect: document.querySelector("#quizCadenceSelect"),
  quizFocusSelect: document.querySelector("#quizFocusSelect"),
  showDrawCountInput: document.querySelector("#showDrawCountInput"),
  discardPeekSelect: document.querySelector("#discardPeekSelect"),
  highlightLegalInput: document.querySelector("#highlightLegalInput"),
  tableStorageNotice: document.querySelector("#tableStorageNotice"),
  resetStatsButton: document.querySelector("#resetTableStatsButton"),
  roundModal: document.querySelector("#roundModal"),
  roundTitle: document.querySelector("#roundTitle"),
  roundSummary: document.querySelector("#roundSummary"),
  playAgainButton: document.querySelector("#playAgainButton")
};

let settings = loadSettings();
let stats = loadStats();
let game = null;
let countNumbersVisible = false;
let suppressCountClick = false;
let selectedCards = [];
let selectedSuit = null;
let lockedDrawnCard = null;
let busy = false;
let quizActive = false;
let currentQuiz = null;
let selectedAnswer = null;
let turnsSinceQuiz = 0;
let quizTarget = 0;
let botTimer = null;
let afterReshuffle = null;
let lastMoveText = "";

function showStorageNotice() {
  tableEls.tableStorageNotice.hidden = false;
  tableEls.tableStorageNotice.textContent = "Table settings or quiz stats could not be saved in this browser.";
}

function loadSettings() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(TABLE_SETTINGS_KEY) || "{}");
    return {
      quizCadence: ["every3", "random3to5", "off"].includes(saved.quizCadence)
        ? saved.quizCadence
        : DEFAULT_TABLE_SETTINGS.quizCadence,
      quizFocus: ["both", "locations", "unseen"].includes(saved.quizFocus)
        ? saved.quizFocus
        : DEFAULT_TABLE_SETTINGS.quizFocus,
      showDrawCount: typeof saved.showDrawCount === "boolean"
        ? saved.showDrawCount
        : DEFAULT_TABLE_SETTINGS.showDrawCount,
      discardPeek: ["hidden", "top", "last3"].includes(saved.discardPeek)
        ? saved.discardPeek
        : DEFAULT_TABLE_SETTINGS.discardPeek,
      highlightLegal: typeof saved.highlightLegal === "boolean"
        ? saved.highlightLegal
        : DEFAULT_TABLE_SETTINGS.highlightLegal
    };
  } catch (error) {
    console.warn("Could not load Crazy Eights table settings.", error);
    showStorageNotice();
    return { ...DEFAULT_TABLE_SETTINGS };
  }
}

function saveSettings() {
  try {
    window.localStorage.setItem(TABLE_SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn("Could not save Crazy Eights table settings.", error);
    showStorageNotice();
  }
}

function loadStats() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(TABLE_STATS_KEY) || "{}");
    return {
      quizzes: Number.isInteger(saved.quizzes) && saved.quizzes >= 0 ? saved.quizzes : 0,
      correct: Number.isInteger(saved.correct) && saved.correct >= 0 ? saved.correct : 0,
      streak: Number.isInteger(saved.streak) && saved.streak >= 0 ? saved.streak : 0
    };
  } catch (error) {
    console.warn("Could not load Crazy Eights table stats.", error);
    showStorageNotice();
    return { ...DEFAULT_TABLE_STATS };
  }
}

function saveStats() {
  try {
    window.localStorage.setItem(TABLE_STATS_KEY, JSON.stringify(stats));
  } catch (error) {
    console.warn("Could not save Crazy Eights table stats.", error);
    showStorageNotice();
  }
}

function suitIsRed(suit) {
  return CardLogic.RED_SUITS.includes(suit);
}

function cardLabel(card) {
  return `${card.rank}${card.suit}`;
}

function clearSelection() {
  selectedCards = [];
  selectedSuit = null;
  lockedDrawnCard = null;
}

function setNotice(message, kind = "") {
  tableEls.tableNotice.textContent = message;
  tableEls.tableNotice.className = `table-notice${kind ? ` ${kind}` : ""}`;
}

function updateStats() {
  const accuracy = stats.quizzes
    ? Math.round(stats.correct / stats.quizzes * 100)
    : 0;
  tableEls.tableStats.textContent =
    `Quiz streak ${stats.streak} · accuracy ${accuracy}% (${stats.correct}/${stats.quizzes})`;
}

function renderCountCheck() {
  tableEls.countCheckResults.hidden = !countNumbersVisible;
  tableEls.countCheckButton.setAttribute("aria-pressed", String(countNumbersVisible));
  if (!countNumbersVisible) return;

  const counts = TableLogic.countUnknown(game);
  tableEls.countEightsValue.textContent = String(counts.eights);
  tableEls.countSpadesValue.textContent = String(counts.suits["♠"]);
  tableEls.countHeartsValue.textContent = String(counts.suits["♥"]);
  tableEls.countDiamondsValue.textContent = String(counts.suits["♦"]);
  tableEls.countClubsValue.textContent = String(counts.suits["♣"]);
}

function showCountCheck() {
  countNumbersVisible = true;
  renderCountCheck();
}

function hideCountCheck() {
  countNumbersVisible = false;
  renderCountCheck();
}

function renderDiscard() {
  const top = game.discardPile[game.discardPile.length - 1];
  tableEls.topDiscard.textContent = cardLabel(top);
  tableEls.topDiscard.classList.toggle("red", suitIsRed(top.suit));

  tableEls.discardHistory.replaceChildren();
  const historyCount = settings.discardPeek === "last3" ? 3 : settings.discardPeek === "top" ? 1 : 0;
  tableEls.discardHistory.hidden = historyCount === 0;
  const historyStart = Math.max(0, game.discardPile.length - historyCount);
  const history = historyCount
    ? game.discardPile.slice(historyStart).map((card, index) => ({
      card,
      owner: game.discardOwners[historyStart + index]
    })).reverse()
    : [];
  history.forEach(({ card, owner }) => {
    const entry = document.createElement("span");
    entry.className = "discard-entry";
    entry.setAttribute(
      "aria-label",
      `${cardLabel(card)}, ${owner === "bot" ? "bot" : owner === "player" ? "player" : "opening discard"}`
    );
    const chip = document.createElement("span");
    chip.className = `discard-chip${suitIsRed(card.suit) ? " red" : ""}`;
    chip.textContent = cardLabel(card);
    const ownerLabel = document.createElement("span");
    ownerLabel.className = "discard-owner";
    ownerLabel.textContent = owner === "bot" ? "B" : owner === "player" ? "P" : "–";
    entry.append(chip, ownerLabel);
    tableEls.discardHistory.appendChild(entry);
  });
}

function renderHand() {
  tableEls.playerHand.replaceChildren();
  tableEls.playerHand.classList.toggle("highlight-legal", settings.highlightLegal);
  const legal = new Set(TableLogic.legalCards(
    game.playerHand,
    game.activeSuit,
    game.activeRank,
    game.openingEightFreePlay
  ).map(card => `${card.rank}${card.suit}`));
  const playable = !busy && !quizActive && !game.winner;

  game.playerHand.forEach(card => {
    const key = cardLabel(card);
    const selectedIndex = selectedCards.findIndex(item => cardLabel(item) === key);
    const selectable = selectedIndex >= 0 || (selectedCards.length === 0
      ? legal.has(key)
      : selectedCards[0].rank !== "8" &&
        card.rank === selectedCards[0].rank &&
        selectedCards.length < TableLogic.MAX_STACK);
    const lockedFirstCard = lockedDrawnCard === key && selectedIndex === 0;
    const button = document.createElement("button");
    button.type = "button";
    button.className = `table-playing-card${suitIsRed(card.suit) ? " red" : ""}`;
    if (settings.highlightLegal) button.classList.add(legal.has(key) ? "legal" : "not-legal");
    if (selectedIndex >= 0) button.classList.add("selected");
    button.disabled = !playable || !selectable || lockedFirstCard;
    button.setAttribute(
      "aria-label",
      `${card.rank} ${card.suit}${selectedIndex >= 0 ? `, play order ${selectedIndex + 1}` : ""}${lockedFirstCard ? ", drawn card locked first" : ""}`
    );
    button.setAttribute("aria-pressed", selectedIndex >= 0 ? "true" : "false");
    const face = document.createElement("span");
    face.textContent = key;
    button.appendChild(face);
    if (selectedIndex >= 0) {
      const badge = document.createElement("span");
      badge.className = "table-order-badge";
      badge.textContent = String(selectedIndex + 1);
      button.appendChild(badge);
    }
    button.addEventListener("click", () => toggleCard(card));
    tableEls.playerHand.appendChild(button);
  });
}

function renderSuitPicker() {
  tableEls.wildSuitOptions.replaceChildren();
  const selected = selectedCards[selectedCards.length - 1];
  const needsSuit = selected && selected.rank === "8";
  tableEls.wildSuitPicker.hidden = !needsSuit;
  if (!needsSuit) return;

  CardLogic.SUITS.forEach(suit => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `wild-suit-button${suitIsRed(suit) ? " red" : ""}${selectedSuit === suit ? " selected" : ""}`;
    button.textContent = suit;
    button.setAttribute("aria-label", `Choose ${suit}`);
    button.setAttribute("aria-pressed", selectedSuit === suit ? "true" : "false");
    button.addEventListener("click", () => {
      selectedSuit = suit;
      render();
    });
    tableEls.wildSuitOptions.appendChild(button);
  });
}

function renderActions() {
  const canInteract = !busy && !quizActive && !game.winner;
  const legalCount = TableLogic.legalCards(
    game.playerHand,
    game.activeSuit,
    game.activeRank,
    game.openingEightFreePlay
  ).length;
  const needsWildSuit = selectedCards.length > 0 &&
    selectedCards[selectedCards.length - 1].rank === "8";

  tableEls.drawButton.disabled = !canInteract || legalCount > 0 || selectedCards.length > 0;
  tableEls.drawButton.textContent = legalCount > 0
    ? "Draw (Locked)"
    : (game.drawPile.length === 0 && game.discardPile.length <= 1
      ? "Draw (Empty)"
      : `Draw (${game.playerDrawsThisTurn + 1}/3)`);
  tableEls.drawButton.title = legalCount > 0
    ? "You must play a legal card in your hand."
    : "Draw one card. If it is not playable, draw the next card; pass after three draws.";
  tableEls.clearPlayButton.disabled = !canInteract || selectedCards.length === 0 || lockedDrawnCard !== null;
  tableEls.playButton.disabled = !canInteract ||
    selectedCards.length === 0 ||
    (needsWildSuit && !selectedSuit);
  tableEls.playButton.textContent = lockedDrawnCard && selectedCards.length === 1
    ? "Play Drawn"
    : "Play Stack";
  tableEls.playButton.setAttribute(
    "aria-label",
    lockedDrawnCard && selectedCards.length === 1 ? "Play drawn card" : "Play selected stack"
  );
}

function render() {
  const top = game.discardPile[game.discardPile.length - 1];
  const legalCount = TableLogic.legalCards(
    game.playerHand,
    game.activeSuit,
    game.activeRank,
    game.openingEightFreePlay
  ).length;
  tableEls.botCount.textContent = `${game.botHand.length} cards`;
  tableEls.playerCount.textContent = `${game.playerHand.length} cards`;
  tableEls.drawCount.textContent = String(game.drawPile.length);
  tableEls.drawCountWrap.hidden = !settings.showDrawCount;
  tableEls.activeRule.textContent = game.openingEightFreePlay
    ? "Opening 8: play any card"
    : game.activeRank === "8"
    ? `Play ${game.activeSuit} or 8`
    : `Play ${game.activeSuit} or ${game.activeRank} or 8`;
  if (busy) {
    tableEls.turnMessage.textContent = "Bot is thinking…";
  } else if (quizActive) {
    tableEls.turnMessage.textContent = "Your turn is paused for a count quiz.";
  } else if (game.winner) {
    tableEls.turnMessage.textContent = "Round complete.";
  } else if (game.openingEightFreePlay) {
    tableEls.turnMessage.textContent = "The opening 8 lets you play any card.";
  } else if (lockedDrawnCard) {
    tableEls.turnMessage.textContent = selectedCards[0].rank === "8"
      ? `You drew ${cardLabel(selectedCards[0])}. Choose a suit, then play it.`
      : `You drew ${cardLabel(selectedCards[0])}. Play it to end your turn.`;
  } else if (legalCount > 0) {
    tableEls.turnMessage.textContent = "Must play: a legal card is in your hand.";
  } else {
    tableEls.turnMessage.textContent = "Draw one card. If unplayable, draw again (up to 3); play any legal draw yourself.";
  }

  tableEls.stackHint.textContent = selectedCards.length
    ? `${selectedCards.length}/4 selected in tap order`
    : "Tap a legal card; add up to 3 more of that rank.";
  tableEls.selectedPlaySummary.textContent = selectedCards.length
    ? `Play order: ${selectedCards.map(cardLabel).join(" → ")}${selectedSuit ? ` · declare ${selectedSuit}` : ""}`
    : "No cards selected";
  tableEls.lastMove.textContent = lastMoveText;
  renderDiscard();
  renderHand();
  renderSuitPicker();
  renderActions();
  renderCountCheck();
  updateStats();
}

function toggleCard(card) {
  if (busy || quizActive || game.winner) return;
  const index = selectedCards.findIndex(selected => cardLabel(selected) === cardLabel(card));
  if (index >= 0) {
    if (lockedDrawnCard && index === 0) return;
    selectedCards.splice(index, 1);
    selectedSuit = null;
    render();
    return;
  }

  if (selectedCards.length === 0) {
    if (!TableLogic.isLegalCard(
      card,
      game.activeSuit,
      game.activeRank,
      game.openingEightFreePlay
    )) {
      setNotice("That card is not legal. Play the active suit, active rank, or an 8.");
      return;
    }
    selectedCards.push(card);
  } else {
    if (selectedCards[0].rank === "8") {
      setNotice("Eights are played one at a time.");
      return;
    }
    if (card.rank !== selectedCards[0].rank) {
      setNotice("A stack can only contain cards of the same rank.");
      return;
    }
    if (selectedCards.length >= TableLogic.MAX_STACK) {
      setNotice("A stack can contain at most four cards.");
      return;
    }
    selectedCards.push(card);
  }
  selectedSuit = null;
  setNotice("");
  render();
}

function describePlay(side, cards) {
  const who = side === "player" ? "You" : "Bot";
  return `${who} played ${cards.map(cardLabel).join(" → ")}`;
}

function hiddenDraws(cards) {
  return cards.map(() => "X").join(", ");
}

function describeBotAction(result) {
  let message;
  const suitChoice = result.declaredSuit
    ? ` and chose ${result.declaredSuit} as the active suit`
    : "";
  if (result.type === "played") {
    message = `Bot played ${result.cards.map(cardLabel).join(" → ")}${suitChoice}.`;
  } else if (result.type === "draw-play") {
    message = `Bot drew ${hiddenDraws(result.drawnCards)} and played ${result.playedCards.map(cardLabel).join(" → ")}${suitChoice}.`;
  } else if (result.type === "pass") {
    message = result.drawnCards.length
      ? `Bot drew ${hiddenDraws(result.drawnCards)} and passed.`
      : "Bot passed; no cards were available to draw.";
  } else {
    message = "Bot's turn ended.";
  }
  return result.reshuffled
    ? `${message} The discard pile was reshuffled.`
    : message;
}

function showReshufflePopup(onDismiss) {
  afterReshuffle = onDismiss;
  tableEls.reshuffleModal.hidden = false;
  tableEls.dismissReshuffleButton.focus();
}

function dismissReshufflePopup() {
  const callback = afterReshuffle;
  afterReshuffle = null;
  tableEls.reshuffleModal.hidden = true;
  if (callback) callback();
}

function finishPlayerTurn() {
  if (game.winner) {
    finishRound();
    return;
  }
  game.playerDrawsThisTurn = 0;
  busy = true;
  render();
  botTimer = window.setTimeout(() => {
    botTimer = null;
    const result = TableLogic.playBotTurn(game);
    setNotice(describeBotAction(result), "bot-action");
    if (result.type === "played") {
      lastMoveText = `${describePlay("bot", result.cards)}${result.declaredSuit ? ` · chose ${result.declaredSuit}` : ""}`;
    } else if (result.type === "draw-play") {
      lastMoveText = `Bot drew ${hiddenDraws(result.drawnCards)} and played ${result.playedCards.map(cardLabel).join(" → ")}${result.declaredSuit ? ` · chose ${result.declaredSuit}` : ""}`;
    } else if (result.type === "pass") {
      lastMoveText = result.drawnCards.length
        ? `Bot drew ${hiddenDraws(result.drawnCards)} and passed`
        : "Bot had no legal play and passed";
    }

    if (result.reshuffled) {
      showReshufflePopup(() => finishBotTurn(result));
      render();
      return;
    }

    finishBotTurn(result);
  }, 600);
}

function finishBotTurn(result) {
  if (game.winner) {
    busy = false;
    render();
    finishRound();
    return;
  }

  busy = false;
  turnsSinceQuiz++;
  render();
  if (TableLogic.isQuizDue(turnsSinceQuiz, quizTarget)) openQuiz();
}

function playSelected() {
  if (busy || quizActive || game.winner || selectedCards.length === 0) return;
  try {
    TableLogic.applyPlay(game, "player", selectedCards, selectedSuit);
  } catch (error) {
    setNotice(error.message, "error");
    return;
  }
  lastMoveText = describePlay("player", selectedCards);
  clearSelection();
  setNotice("");
  render();
  finishPlayerTurn();
}

function drawForPlayer() {
  if (busy || quizActive || game.winner) return;
  try {
    const result = TableLogic.drawOneForPlayer(game);
    if (result.reshuffled) setNotice("Discard reshuffled into draw pile.");
    if (result.pendingPlayCard) {
      selectedCards = [result.pendingPlayCard];
      lockedDrawnCard = cardLabel(result.pendingPlayCard);
      selectedSuit = null;
      lastMoveText = `You drew ${cardLabel(result.pendingPlayCard)}. Play it to end your turn.`;
      render();
      if (result.reshuffled) showReshufflePopup(() => {});
      return;
    }
    lastMoveText = result.drawnCard
      ? result.passed
        ? `You drew ${cardLabel(result.drawnCard)}. No playable card after ${game.playerDrawsThisTurn} draw${game.playerDrawsThisTurn === 1 ? "" : "s"}; you passed.`
        : `You drew ${cardLabel(result.drawnCard)}. Draw the next card if this one is unplayable.`
      : "No cards were available; you passed.";
    if (!result.reshuffled) setNotice("");
    render();
    if (result.reshuffled) {
      showReshufflePopup(() => {
        if (result.passed) finishPlayerTurn();
      });
    } else if (result.passed) {
      finishPlayerTurn();
    }
  } catch (error) {
    setNotice(error.message, "error");
  }
}

function openQuiz() {
  quizActive = true;
  currentQuiz = TableLogic.createQuiz(game, settings.quizFocus);
  selectedAnswer = null;
  tableEls.quizPrompt.textContent = currentQuiz.prompt;
  tableEls.quizAnswers.replaceChildren();
  currentQuiz.choices.forEach(choice => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `table-quiz-answer${typeof choice === "string" && suitIsRed(choice) ? " red" : ""}`;
    button.textContent = String(choice);
    button.addEventListener("click", () => {
      selectedAnswer = String(choice);
      tableEls.quizAnswers.querySelectorAll("button").forEach(answer => {
        answer.classList.toggle("selected", answer === button);
        answer.setAttribute("aria-pressed", answer === button ? "true" : "false");
      });
      tableEls.submitQuizButton.disabled = false;
    });
    button.setAttribute("aria-pressed", "false");
    tableEls.quizAnswers.appendChild(button);
  });
  tableEls.submitQuizButton.hidden = false;
  tableEls.submitQuizButton.disabled = true;
  tableEls.quizFeedback.hidden = true;
  tableEls.resumeTurnButton.hidden = true;
  tableEls.quizModal.hidden = false;
  render();
}

function submitQuiz() {
  if (!currentQuiz || selectedAnswer === null) return;
  const result = TableLogic.evaluateQuizAnswer(currentQuiz, selectedAnswer);
  stats.quizzes++;
  if (result.exact) {
    stats.correct++;
    stats.streak++;
  } else {
    stats.streak = 0;
  }
  saveStats();
  updateStats();

  const verdict = result.exact
    ? "✓ Exact"
    : result.close
      ? `±1 Close — correct answer: ${currentQuiz.correctAnswer}`
      : `✗ Not quite — correct answer: ${currentQuiz.correctAnswer}`;
  tableEls.quizFeedback.textContent = `${verdict}. ${result.breakdown}`;
  tableEls.quizFeedback.hidden = false;
  tableEls.quizAnswers.querySelectorAll("button").forEach(button => { button.disabled = true; });
  tableEls.submitQuizButton.hidden = true;
  tableEls.resumeTurnButton.hidden = false;
}

function resumeTurn() {
  if (currentQuiz?.type === "botVoid") game.botVoidClues.pop();
  currentQuiz = null;
  selectedAnswer = null;
  quizActive = false;
  tableEls.quizModal.hidden = true;
  turnsSinceQuiz = 0;
  quizTarget = TableLogic.nextQuizInterval(settings.quizCadence);
  render();
}

function finishRound() {
  if (!game.winner) return;
  busy = false;
  tableEls.roundTitle.textContent = game.winner === "player" ? "You win!" : "Bot wins";
  tableEls.roundSummary.textContent = `${game.playerHand.length} cards in your hand · ${game.botHand.length} cards in the bot's hand`;
  tableEls.roundModal.hidden = false;
}

function beginNewGame() {
  if (botTimer) window.clearTimeout(botTimer);
  botTimer = null;
  afterReshuffle = null;
  game = TableLogic.createGame();
  countNumbersVisible = false;
  clearSelection();
  busy = false;
  quizActive = false;
  currentQuiz = null;
  selectedAnswer = null;
  turnsSinceQuiz = 0;
  quizTarget = TableLogic.nextQuizInterval(settings.quizCadence);
  lastMoveText = "";
  tableEls.quizModal.hidden = true;
  tableEls.settingsModal.hidden = true;
  tableEls.roundModal.hidden = true;
  tableEls.reshuffleModal.hidden = true;
  setNotice("New round started.");
  render();
}

function updateSettingsFromForm(key, value) {
  settings[key] = value;
  saveSettings();
  if (key === "quizCadence") {
    turnsSinceQuiz = 0;
    quizTarget = TableLogic.nextQuizInterval(settings.quizCadence);
  }
  render();
}

function openSettings() {
  tableEls.quizCadenceSelect.value = settings.quizCadence;
  tableEls.quizFocusSelect.value = settings.quizFocus;
  tableEls.showDrawCountInput.checked = settings.showDrawCount;
  tableEls.discardPeekSelect.value = settings.discardPeek;
  tableEls.highlightLegalInput.checked = settings.highlightLegal;
  tableEls.settingsModal.hidden = false;
}

tableEls.settingsButton.addEventListener("click", openSettings);
tableEls.dismissReshuffleButton.addEventListener("click", dismissReshufflePopup);
tableEls.closeSettingsButton.addEventListener("click", () => { tableEls.settingsModal.hidden = true; });
tableEls.settingsModal.addEventListener("click", event => {
  if (event.target === tableEls.settingsModal) tableEls.settingsModal.hidden = true;
});
tableEls.quizCadenceSelect.addEventListener("change", () => updateSettingsFromForm("quizCadence", tableEls.quizCadenceSelect.value));
tableEls.quizFocusSelect.addEventListener("change", () => updateSettingsFromForm("quizFocus", tableEls.quizFocusSelect.value));
tableEls.showDrawCountInput.addEventListener("change", () => updateSettingsFromForm("showDrawCount", tableEls.showDrawCountInput.checked));
tableEls.discardPeekSelect.addEventListener("change", () => updateSettingsFromForm("discardPeek", tableEls.discardPeekSelect.value));
tableEls.highlightLegalInput.addEventListener("change", () => updateSettingsFromForm("highlightLegal", tableEls.highlightLegalInput.checked));
tableEls.resetStatsButton.addEventListener("click", () => {
  stats = { ...DEFAULT_TABLE_STATS };
  saveStats();
  updateStats();
});
tableEls.drawButton.addEventListener("click", drawForPlayer);
tableEls.clearPlayButton.addEventListener("click", () => {
  if (lockedDrawnCard) return;
  clearSelection();
  setNotice("");
  render();
});
tableEls.playButton.addEventListener("click", playSelected);
tableEls.countCheckButton.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;
  if (typeof event.currentTarget.setPointerCapture === "function") {
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  showCountCheck();
});
tableEls.countCheckButton.addEventListener("pointerup", hideCountCheck);
tableEls.countCheckButton.addEventListener("pointercancel", hideCountCheck);
tableEls.countCheckButton.addEventListener("lostpointercapture", hideCountCheck);
tableEls.countCheckButton.addEventListener("keydown", event => {
  if (event.key !== " " && event.key !== "Enter") return;
  event.preventDefault();
  suppressCountClick = true;
  showCountCheck();
});
tableEls.countCheckButton.addEventListener("keyup", event => {
  if (event.key !== " " && event.key !== "Enter") return;
  event.preventDefault();
  hideCountCheck();
  window.setTimeout(() => { suppressCountClick = false; }, 0);
});
tableEls.countCheckButton.addEventListener("click", event => {
  if (event.detail === 0 && !suppressCountClick) {
    countNumbersVisible ? hideCountCheck() : showCountCheck();
  }
});
tableEls.countCheckButton.addEventListener("blur", () => {
  suppressCountClick = false;
  hideCountCheck();
});
window.addEventListener("blur", hideCountCheck);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hideCountCheck();
});
tableEls.submitQuizButton.addEventListener("click", submitQuiz);
tableEls.resumeTurnButton.addEventListener("click", resumeTurn);
tableEls.playAgainButton.addEventListener("click", beginNewGame);

beginNewGame();
