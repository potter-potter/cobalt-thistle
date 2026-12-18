"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const CardLogic = require("../card-logic.js");

test("a shuffled standard deck contains exactly 52 unique cards", () => {
  const deck = CardLogic.createDeck();
  const cardIds = deck.map(card => `${card.rank}${card.suit}`);
  const expectedCardIds = CardLogic.RANKS.flatMap(rank =>
    CardLogic.SUITS.map(suit => `${rank}${suit}`)
  );

  assert.equal(deck.length, 52);
  assert.equal(new Set(cardIds).size, 52);
  assert.deepEqual([...cardIds].sort(), expectedCardIds.sort());
});

test("Missing Card rounds reveal 12 unique cards and leave exactly one rank hidden", () => {
  const { missingCard, revealCards } = CardLogic.createMissingCardRound("♠", () => 0);
  const revealedRanks = revealCards.map(card => card.rank);

  assert.equal(revealCards.length, 12);
  assert.equal(new Set(revealedRanks).size, 12);
  assert.ok(revealCards.every(card => card.suit === "♠"));
  assert.equal(missingCard.suit, "♠");
  assert.ok(!revealedRanks.includes(missingCard.rank));
  assert.deepEqual(
    [...revealedRanks, missingCard.rank].sort(),
    [...CardLogic.RANKS].sort()
  );
  assert.throws(() => CardLogic.createMissingCardRound("?", () => 0), RangeError);
});

test("shuffle returns a new array without losing or duplicating cards", () => {
  const cards = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
  const shuffled = CardLogic.shuffle(cards, () => 0);

  assert.notStrictEqual(shuffled, cards);
  assert.deepEqual(cards.map(card => card.id), ["a", "b", "c", "d"]);
  assert.deepEqual(shuffled.map(card => card.id).sort(), ["a", "b", "c", "d"]);
});

test("countInFrame reports played and remaining cards", () => {
  const dealt = [
    { rank: "8", suit: "♠" },
    { rank: "8", suit: "♥" },
    { rank: "K", suit: "♠" }
  ];
  const isEight = card => card.rank === "8";

  assert.equal(CardLogic.countInFrame(dealt, 4, isEight, "played"), 2);
  assert.equal(CardLogic.countInFrame(dealt, 4, isEight, "remaining"), 2);
  assert.equal(CardLogic.countInFrame(dealt, 13, card => card.suit === "♠", "remaining"), 11);
  assert.throws(() => CardLogic.countInFrame(dealt, 4, isEight, "unknown"), RangeError);
});

test("mostPlayedSuits returns every suit tied for the highest count", () => {
  const dealt = [
    { rank: "2", suit: "♥" },
    { rank: "3", suit: "♥" },
    { rank: "4", suit: "♣" }
  ];

  assert.deepEqual(CardLogic.mostPlayedSuits(dealt), ["♥"]);
  assert.deepEqual(CardLogic.mostPlayedSuits([]), CardLogic.SUITS);
});

test("Hi-Lo counts low cards as +1, neutral cards as 0, and high cards as -1", () => {
  const cards = ["2", "6", "7", "9", "10", "J", "Q", "K", "A"]
    .map(rank => ({ rank, suit: "♠" }));

  assert.equal(CardLogic.hiloCount(cards), -3);
  assert.equal(CardLogic.hiloCount([]), 0);
});

test("random quiz stops stay within their inclusive configured ranges", () => {
  assert.equal(CardLogic.randomStopOffset("random8", () => 0), 8);
  assert.equal(CardLogic.randomStopOffset("random8", () => 0.999999), 20);
  assert.equal(CardLogic.randomStopOffset("random20", () => 0), 20);
  assert.equal(CardLogic.randomStopOffset("random20", () => 0.999999), 45);
  assert.throws(() => CardLogic.randomStopOffset("15"), RangeError);
});
