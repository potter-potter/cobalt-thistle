"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const library = require("../puzzles.json");
const TacticsLogic = require("../tactics-logic.js");

test("puzzle, recall, and boss scenario IDs are present and unique", () => {
  for (const collection of [library.puzzles, library.voidRecall, library.bossCards]) {
    const ids = collection.map(item => item.id);
    assert.ok(ids.every(Boolean));
    assert.equal(new Set(ids).size, ids.length);
  }
});

test("puzzle answers use cards from the hand and valid play lengths", () => {
  for (const puzzle of library.puzzles) {
    assert.equal(new Set(puzzle.hand).size, puzzle.hand.length, puzzle.id);
    assert.ok(puzzle.answerKey.length > 0, puzzle.id);

    for (const answer of puzzle.answerKey) {
      if (answer.action) {
        assert.ok(["pass", "draw"].includes(answer.action), puzzle.id);
        continue;
      }
      assert.equal(answer.play.length, puzzle.playLength, puzzle.id);
      assert.ok(answer.play.every(card => puzzle.hand.includes(card)), puzzle.id);
    }
  }
});

test("every Boss Flash answer matches the card ranks and gone cards", () => {
  for (const scenario of library.bossCards) {
    assert.equal(
      scenario.answer,
      TacticsLogic.expectedBossAnswer(scenario),
      scenario.id
    );
  }
});

test("void-recall answers use a valid suit", () => {
  for (const scenario of library.voidRecall) {
    assert.ok(TacticsLogic.SUITS.includes(scenario.answer), scenario.id);
    assert.ok(scenario.events.length > 0, scenario.id);
  }
});
