"use strict";

(function exposeTacticsLogic(root) {
  const SUITS = Object.freeze(["♠", "♥", "♦", "♣"]);
  const HIGH_CARD_ORDER = Object.freeze(["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"]);

  function parseCard(card) {
    const rank = card.slice(0, -1);
    const suit = card.slice(-1);
    if (!HIGH_CARD_ORDER.includes(rank) || !SUITS.includes(suit)) {
      throw new RangeError(`Invalid card: ${card}`);
    }
    return { rank, suit };
  }

  function expectedBossAnswer(scenario) {
    const { rank, suit } = parseCard(scenario.card);
    const rankIndex = HIGH_CARD_ORDER.indexOf(rank);
    if (!Array.isArray(scenario.gone)) throw new TypeError("Boss scenario must include gone cards.");
    const gone = new Set(scenario.gone);
    const higherCards = HIGH_CARD_ORDER
      .slice(rankIndex + 1)
      .map(higherRank => `${higherRank}${suit}`);
    return higherCards.every(card => gone.has(card)) ? "unbeatable" : "beatable";
  }

  function sameArray(first, second) {
    return first.length === second.length && first.every((value, index) => value === second[index]);
  }

  const logic = Object.freeze({ SUITS, HIGH_CARD_ORDER, parseCard, expectedBossAnswer, sameArray });
  if (typeof module === "object" && module.exports) module.exports = logic;
  else root.TacticsLogic = logic;
})(globalThis);
