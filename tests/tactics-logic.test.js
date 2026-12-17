"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const TacticsLogic = require("../tactics-logic.js");

test("parseCard separates rank and suit, including ten", () => {
  assert.deepEqual(TacticsLogic.parseCard("10♦"), { rank: "10", suit: "♦" });
  assert.deepEqual(TacticsLogic.parseCard("A♠"), { rank: "A", suit: "♠" });
  assert.throws(() => TacticsLogic.parseCard("1♠"), RangeError);
});

test("boss-card answer is unbeatable only when every higher same-suit card is gone", () => {
  assert.equal(TacticsLogic.expectedBossAnswer({
    card: "Q♠",
    gone: ["K♠", "A♠"]
  }), "unbeatable");
  assert.equal(TacticsLogic.expectedBossAnswer({
    card: "Q♠",
    gone: ["A♠"]
  }), "beatable");
});

test("ordered plays compare exactly and do not ignore card order", () => {
  assert.equal(TacticsLogic.sameArray(["7♥", "7♣"], ["7♥", "7♣"]), true);
  assert.equal(TacticsLogic.sameArray(["7♥", "7♣"], ["7♣", "7♥"]), false);
});
