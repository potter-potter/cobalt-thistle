"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const CardLogic = require("../card-logic.js");
const TableLogic = require("../table-logic.js");

function card(rank, suit) {
  return { rank, suit };
}

function fixture({
  playerHand = [card("K", "♠")],
  botHand = [card("Q", "♦")],
  drawPile = [],
  discardPile = [card("3", "♥")],
  discardOwners,
  activeSuit = "♥",
  activeRank = "3"
} = {}) {
  return {
    playerHand,
    botHand,
    drawPile,
    discardPile,
    discardOwners: discardOwners || discardPile.map(() => null),
    activeSuit,
    activeRank,
    botVoidClues: [],
    playerDrawsThisTurn: 0,
    winner: null,
    lastMove: null
  };
}

test("a new game deals 7 cards each and partitions all 52 unique cards", () => {
  const game = TableLogic.createGame();

  assert.equal(game.playerHand.length, 7);
  assert.equal(game.botHand.length, 7);
  assert.equal(game.discardPile.length, 1);
  assert.equal(game.drawPile.length, 37);
  assert.equal(TableLogic.validateGameCards(game), true);
  assert.equal(game.activeSuit, game.discardPile[0].suit);
  assert.equal(game.activeRank, game.discardPile[0].rank);
});

test("an opening eight starts with its printed suit active", () => {
  const deck = CardLogic.RANKS.flatMap(rank =>
    CardLogic.SUITS.map(suit => card(rank, suit))
  );
  const eightIndex = deck.findIndex(item => item.rank === "8" && item.suit === "♦");
  [deck[14], deck[eightIndex]] = [deck[eightIndex], deck[14]];

  const game = TableLogic.createGame({ deck });

  assert.equal(game.activeRank, "8");
  assert.equal(game.activeSuit, "♦");
  assert.equal(game.openingEightFreePlay, true);
});

test("an opening eight allows any first play, then normal suit and rank rules resume", () => {
  const deck = CardLogic.RANKS.flatMap(rank =>
    CardLogic.SUITS.map(suit => card(rank, suit))
  );
  const eightIndex = deck.findIndex(item => item.rank === "8" && item.suit === "♥");
  [deck[14], deck[eightIndex]] = [deck[eightIndex], deck[14]];

  const game = TableLogic.createGame({ deck });
  const legal = TableLogic.legalCards(
    game.playerHand,
    game.activeSuit,
    game.activeRank,
    game.openingEightFreePlay
  );
  const firstPlay = card("A", "♠");

  assert.deepEqual(legal, game.playerHand);
  assert.throws(() => TableLogic.drawOneForPlayer(game), /drawing is not allowed/);
  TableLogic.applyPlay(game, "player", [firstPlay]);

  assert.equal(game.openingEightFreePlay, false);
  assert.equal(game.activeSuit, "♠");
  assert.equal(game.activeRank, "A");
  assert.equal(TableLogic.isLegalCard(card("2", "♥"), game.activeSuit, game.activeRank), false);
  assert.throws(() => TableLogic.applyPlay(game, "player", [card("2", "♥")]), /must be legal/);
});

test("a game rejects an incomplete or duplicated deck", () => {
  const deck = CardLogic.createDeck();
  assert.throws(() => TableLogic.createGame({ deck: deck.slice(1) }), /52-card deck/);
  deck[0] = deck[1];
  assert.throws(() => TableLogic.createGame({ deck }), /52-card deck/);
});

test("cards are legal by suit, rank, or eight", () => {
  assert.equal(TableLogic.isLegalCard(card("5", "♥"), "♥", "3"), true);
  assert.equal(TableLogic.isLegalCard(card("3", "♠"), "♥", "3"), true);
  assert.equal(TableLogic.isLegalCard(card("8", "♣"), "♥", "3"), true);
  assert.equal(TableLogic.isLegalCard(card("K", "♠"), "♥", "3"), false);
});

test("playing an ordered same-rank stack sets the active card from its final card", () => {
  const game = fixture({
    playerHand: [card("7", "♥"), card("7", "♦"), card("K", "♣")],
    activeSuit: "♠",
    activeRank: "7"
  });

  TableLogic.applyPlay(game, "player", [card("7", "♥"), card("7", "♦")]);

  assert.deepEqual(game.discardPile.slice(-2), [card("7", "♥"), card("7", "♦")]);
  assert.equal(game.activeSuit, "♦");
  assert.equal(game.activeRank, "7");
  assert.deepEqual(game.playerHand, [card("K", "♣")]);
});

test("player and bot can both play same-rank stacks under the same rules", () => {
  const game = fixture({
    playerHand: [card("3", "♦"), card("3", "♣"), card("K", "♦")],
    botHand: [card("3", "♥"), card("3", "♠"), card("Q", "♥")],
    discardPile: [card("4", "♥")],
    activeSuit: "♦",
    activeRank: "3"
  });

  TableLogic.applyPlay(game, "player", [card("3", "♦"), card("3", "♣")]);
  const botMove = TableLogic.chooseBotMove(game);

  assert.equal(botMove.cards.length, 2);
  assert.ok(botMove.cards.every(played => played.rank === "3"));
  TableLogic.applyPlay(game, "bot", botMove.cards, botMove.declaredSuit);

  assert.equal(game.lastMove.side, "bot");
  assert.equal(game.lastMove.cards.length, 2);
  assert.ok(game.lastMove.cards.every(played => played.rank === "3"));
});

test("discard cards retain the side that played them", () => {
  const game = fixture({
    playerHand: [card("7", "♥")],
    botHand: [card("7", "♠")],
    activeSuit: "♥",
    activeRank: "3"
  });

  TableLogic.applyPlay(game, "player", [card("7", "♥")]);
  TableLogic.applyPlay(game, "bot", [card("7", "♠")]);

  assert.deepEqual(game.discardOwners, [null, "player", "bot"]);
});

test("playing cards preserves the full unique 52-card game partition", () => {
  const game = TableLogic.createGame();
  const playedCard = game.playerHand[0];
  game.activeSuit = playedCard.suit;

  TableLogic.applyPlay(game, "player", [playedCard], playedCard.rank === "8" ? "♣" : null);

  assert.equal(TableLogic.validateGameCards(game), true);
});

test("plays reject illegal cards, mixed ranks, oversized stacks, and stacked eights", () => {
  const game = fixture({
    playerHand: [card("7", "♥"), card("6", "♦"), card("8", "♣"), card("8", "♠"), card("7", "♦")],
    activeSuit: "♠",
    activeRank: "7"
  });

  assert.throws(() => TableLogic.applyPlay(game, "player", [card("6", "♦")]), /must be legal/);
  assert.throws(() => TableLogic.applyPlay(game, "player", [card("7", "♥"), card("6", "♦")]), /same rank/);
  assert.throws(() => TableLogic.applyPlay(game, "player", [
    card("7", "♥"), card("7", "♦"), card("7", "♣"), card("7", "♠"), card("7", "♥")
  ]), /between 1 and 4/);
  assert.throws(() => TableLogic.applyPlay(game, "player", [card("8", "♣"), card("8", "♠")], "♦"), /cannot be stacked/);
});

test("an eight requires a declared suit and makes the player win when it empties the hand", () => {
  const game = fixture({
    playerHand: [card("8", "♣")],
    activeSuit: "♥",
    activeRank: "3"
  });

  assert.throws(() => TableLogic.applyPlay(game, "player", [card("8", "♣")]), /requires declaring/);
  TableLogic.applyPlay(game, "player", [card("8", "♣")], "♦");

  assert.equal(game.activeRank, "8");
  assert.equal(game.activeSuit, "♦");
  assert.equal(game.winner, "player");
});

test("one draw press draws one card; a later legal eight waits for the player to choose a suit", () => {
  const game = fixture({
    drawPile: [card("7", "♣"), card("8", "♣"), card("3", "♣")]
  });

  const firstDraw = TableLogic.drawOneForPlayer(game);

  assert.deepEqual(firstDraw.drawnCard, card("7", "♣"));
  assert.equal(firstDraw.pendingPlayCard, null);
  assert.equal(firstDraw.passed, false);
  assert.deepEqual(game.drawPile, [card("8", "♣"), card("3", "♣")]);
  assert.equal(game.playerDrawsThisTurn, 1);

  const secondDraw = TableLogic.drawOneForPlayer(game);

  assert.deepEqual(secondDraw.drawnCard, card("8", "♣"));
  assert.deepEqual(secondDraw.pendingPlayCard, card("8", "♣"));
  assert.deepEqual(game.drawPile, [card("3", "♣")]);
  assert.equal(game.playerHand.some(item => item.rank === "8"), true);
  assert.equal(game.discardPile.length, 1);
  assert.equal(game.playerDrawsThisTurn, 2);

  TableLogic.applyPlay(game, "player", [secondDraw.pendingPlayCard], "♣");
  assert.deepEqual(game.discardPile.at(-1), card("8", "♣"));
});

test("a legal card drawn later in the turn is pending, never played automatically", () => {
  const game = fixture({ drawPile: [card("7", "♣"), card("3", "♠")] });

  const firstDraw = TableLogic.drawOneForPlayer(game);

  assert.deepEqual(firstDraw.drawnCard, card("7", "♣"));
  assert.equal(firstDraw.pendingPlayCard, null);
  assert.equal(firstDraw.passed, false);
  assert.deepEqual(game.drawPile, [card("3", "♠")]);

  const secondDraw = TableLogic.drawOneForPlayer(game);

  assert.deepEqual(secondDraw.drawnCard, card("3", "♠"));
  assert.deepEqual(secondDraw.pendingPlayCard, card("3", "♠"));
  assert.deepEqual(game.discardPile, [card("3", "♥")]);
  assert.equal(game.drawPile.length, 0);
  assert.equal(game.winner, null);

  TableLogic.applyPlay(game, "player", [secondDraw.pendingPlayCard]);

  assert.equal(game.discardPile.at(-1).rank, "3");
});

test("a drawn playable card leads a stack with matching-rank cards already in hand", () => {
  const game = fixture({
    playerHand: [card("A", "♥"), card("K", "♣")],
    drawPile: [card("A", "♦")],
    activeSuit: "♦",
    activeRank: "3"
  });
  const result = TableLogic.drawOneForPlayer(game);

  assert.deepEqual(result.pendingPlayCard, card("A", "♦"));
  assert.equal(TableLogic.isLegalCard(card("A", "♥"), game.activeSuit, game.activeRank), false);
  assert.throws(
    () => TableLogic.applyPlay(game, "player", [card("A", "♥"), result.pendingPlayCard]),
    /first card in a play must be legal/
  );

  TableLogic.applyPlay(game, "player", [result.pendingPlayCard, card("A", "♥")]);

  assert.deepEqual(game.discardPile.slice(-2), [card("A", "♦"), card("A", "♥")]);
  assert.equal(game.activeRank, "A");
  assert.equal(game.activeSuit, "♥");
  assert.deepEqual(game.playerHand, [card("K", "♣")]);
});

test("drawing three unplayable cards adds them to hand and passes", () => {
  const game = fixture({
    drawPile: [card("7", "♣"), card("2", "♦"), card("K", "♠")]
  });

  const results = [
    TableLogic.drawOneForPlayer(game),
    TableLogic.drawOneForPlayer(game),
    TableLogic.drawOneForPlayer(game)
  ];

  assert.deepEqual(results.map(result => result.drawnCard), [
    card("7", "♣"), card("2", "♦"), card("K", "♠")
  ]);
  assert.equal(results[0].passed, false);
  assert.equal(results[1].passed, false);
  assert.equal(results[2].passed, true);
  assert.equal(game.playerHand.length, 4);
  assert.equal(game.drawPile.length, 0);
  assert.equal(game.playerDrawsThisTurn, 3);
  assert.throws(() => TableLogic.drawOneForPlayer(game), /maximum number of cards/);
});

test("a player cannot draw when a legal card is already in hand", () => {
  const game = fixture({ playerHand: [card("8", "♣")], drawPile: [card("2", "♦")] });
  assert.throws(() => TableLogic.drawOneForPlayer(game), /drawing is not allowed/);
});

test("reshuffling leaves the top discard in place and conserves cards", () => {
  const game = fixture({
    playerHand: [card("K", "♠")],
    drawPile: [],
    discardPile: [card("3", "♥"), card("7", "♣")],
    discardOwners: ["player", "bot"],
    activeSuit: "♦",
    activeRank: "2"
  });

  const result = TableLogic.drawOneForPlayer(game, { random: () => 0 });

  assert.equal(result.reshuffled, true);
  assert.deepEqual(game.discardPile, [card("7", "♣")]);
  assert.deepEqual(game.discardOwners, ["bot"]);
  assert.equal(result.passed, true);
});

test("reshuffling a real game preserves all 52 unique cards", () => {
  const standardDeck = CardLogic.RANKS.flatMap(rank =>
    CardLogic.SUITS.map(suit => card(rank, suit))
  );
  const playerHand = ["A♠", "2♠", "3♠", "4♠", "5♠", "6♠", "7♠"];
  const openingCard = "9♥";
  const excluded = new Set([...playerHand, openingCard]);
  const remaining = standardDeck.filter(item => !excluded.has(`${item.rank}${item.suit}`));
  const deck = [
    ...playerHand.map(item => card(item.slice(0, -1), item.slice(-1))),
    ...remaining.slice(0, 7),
    card("9", "♥"),
    ...remaining.slice(7)
  ];
  const game = TableLogic.createGame({ deck });
  game.discardPile = [...game.drawPile, game.discardPile[0]];
  game.discardOwners = Array(game.discardPile.length).fill(null);
  game.drawPile = [];

  const result = TableLogic.drawOneForPlayer(game, { random: () => 0 });

  assert.equal(result.reshuffled, true);
  assert.equal(TableLogic.validateGameCards(game), true);
});

test("the bot prefers a non-eight stack and orders its last card by remaining suit", () => {
  const game = fixture({
    botHand: [card("7", "♠"), card("7", "♥"), card("8", "♦"), card("K", "♥")],
    activeSuit: "♠",
    activeRank: "3"
  });

  const move = TableLogic.chooseBotMove(game);
  assert.deepEqual(move.cards, [card("7", "♠"), card("7", "♥")]);
  assert.equal(move.cards.at(-1).suit, "♥");
});

test("the bot starts a stack with a card legal by suit", () => {
  const game = fixture({
    botHand: [
      card("A", "♥"),
      card("J", "♥"),
      card("K", "♠"),
      card("5", "♠"),
      card("K", "♣")
    ],
    activeSuit: "♠",
    activeRank: "2"
  });

  const result = TableLogic.playBotTurn(game);

  assert.deepEqual(result.cards, [card("K", "♠"), card("K", "♣")]);
  assert.equal(game.activeSuit, "♣");
});

test("the bot stacks its whole hand when one legal stack wins immediately", () => {
  const game = fixture({
    botHand: [card("5", "♠"), card("5", "♥")],
    activeSuit: "♦",
    activeRank: "5"
  });

  const result = TableLogic.playBotTurn(game);

  assert.equal(result.type, "played");
  assert.equal(result.wins, true);
  assert.equal(game.winner, "bot");
});

test("the bot declares its most-held suit when playing an eight", () => {
  const game = fixture({
    botHand: [card("8", "♣"), card("K", "♦"), card("Q", "♦")],
    activeSuit: "♥",
    activeRank: "3"
  });

  const result = TableLogic.playBotTurn(game);

  assert.equal(result.type, "played");
  assert.equal(result.declaredSuit, "♦");
  assert.equal(game.activeSuit, "♦");
  assert.equal(game.lastMove.declaredSuit, "♦");
});

test("the bot follows the draw rule and records the active suit as a void", () => {
  const game = fixture({
    botHand: [card("K", "♠")],
    drawPile: [card("7", "♣"), card("8", "♣"), card("3", "♣")]
  });

  const result = TableLogic.playBotTurn(game, () => 0);

  assert.equal(result.type, "draw-play");
  assert.deepEqual(result.drawnCards, [card("7", "♣"), card("8", "♣")]);
  assert.equal(result.declaredSuit, "♠");
  assert.deepEqual(game.botVoidClues, ["♥"]);
  assert.equal(game.activeSuit, "♠");
});

test("the bot stacks matching hand cards after its drawn card in draw-first order", () => {
  const game = fixture({
    botHand: [
      card("A", "♥"), card("A", "♣"), card("A", "♠"),
      card("K", "♥"), card("Q", "♥"), card("J", "♠")
    ],
    drawPile: [card("A", "♦")],
    activeSuit: "♦",
    activeRank: "3"
  });

  const result = TableLogic.playBotTurn(game);

  assert.equal(result.type, "draw-play");
  assert.deepEqual(result.drawnCards, [card("A", "♦")]);
  assert.deepEqual(result.playedCards, [
    card("A", "♦"), card("A", "♣"), card("A", "♠"), card("A", "♥")
  ]);
  assert.deepEqual(result.playedCard, card("A", "♥"));
  assert.deepEqual(game.lastMove.cards, result.playedCards);
  assert.equal(game.activeSuit, "♥");
  assert.deepEqual(game.botHand, [card("K", "♥"), card("Q", "♥"), card("J", "♠")]);
});

test("unseen-rank quizzes count draw pile plus bot hand and grade close answers", () => {
  const game = fixture({
    playerHand: [card("8", "♠")],
    botHand: [card("8", "♥"), card("2", "♣")],
    drawPile: [card("8", "♦"), card("K", "♠")],
    discardPile: [card("8", "♣")],
    activeSuit: "♣",
    activeRank: "8"
  });
  const quiz = TableLogic.createQuiz(game, "unseen", () => 0.6);

  assert.equal(quiz.type, "unseenRank");
  assert.equal(quiz.correctAnswer, 2);
  assert.match(quiz.breakdown, /4 total 8s/);
  assert.equal(TableLogic.evaluateQuizAnswer(quiz, "1").close, true);
  assert.equal(TableLogic.evaluateQuizAnswer(quiz, "2").exact, true);
});

test("suit quizzes ask for combined unknown counts, never hidden-zone-only counts", () => {
  const game = fixture({
    playerHand: [card("2", "♠")],
    botHand: [card("3", "♠"), card("4", "♥")],
    drawPile: [card("5", "♠"), card("6", "♦")],
    discardPile: [card("3", "♥")],
    activeSuit: "♥",
    activeRank: "3"
  });
  const unknownQuiz = TableLogic.createQuiz(game, "locations", () => 0);

  assert.equal(unknownQuiz.type, "unknownSuit");
  assert.match(unknownQuiz.prompt, /unknown to you/);
  assert.equal(unknownQuiz.correctAnswer, 2);
  assert.match(unknownQuiz.breakdown, /13 total ♠ cards − 1 in your hand − 0 in the discard pile = 2 unknown/);
  assert.equal(TableLogic.evaluateQuizAnswer(unknownQuiz, "2").exact, true);
  assert.equal(TableLogic.evaluateQuizAnswer(unknownQuiz, "1").exact, false);
});

test("hold-to-reveal counts exclude the player's hand and discard pile", () => {
  const game = fixture({
    playerHand: [card("8", "♠"), card("A", "♥"), card("2", "♥")],
    botHand: [card("8", "♥"), card("K", "♣")],
    drawPile: [card("8", "♦"), card("3", "♦"), card("4", "♣")],
    discardPile: [card("8", "♣"), card("2", "♠")]
  });

  assert.deepEqual(TableLogic.countUnknown(game), {
    eights: 2,
    suits: { "♠": 0, "♥": 1, "♦": 2, "♣": 2 }
  });
});

test("a bot-void quiz asks about a recorded active suit", () => {
  const game = fixture();
  game.botVoidClues.push("♦");
  const quiz = TableLogic.createQuiz(game, "both", () => 0.99);

  assert.equal(quiz.type, "botVoid");
  assert.equal(quiz.correctAnswer, "♦");
  assert.equal(TableLogic.evaluateQuizAnswer(quiz, "♦").exact, true);
});

test("quiz cadence intervals match settings", () => {
  assert.equal(TableLogic.nextQuizInterval("every3"), 3);
  assert.equal(TableLogic.nextQuizInterval("random3to5", () => 0), 3);
  assert.equal(TableLogic.nextQuizInterval("random3to5", () => 0.999999), 5);
  assert.equal(TableLogic.nextQuizInterval("off"), 0);
  assert.equal(TableLogic.isQuizDue(2, 3), false);
  assert.equal(TableLogic.isQuizDue(3, 3), true);
  assert.equal(TableLogic.isQuizDue(10, 0), false);
});
