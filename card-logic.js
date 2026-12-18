"use strict";

(function exposeCardLogic(root) {
  const SUITS = Object.freeze(["♠", "♥", "♦", "♣"]);
  const RED_SUITS = Object.freeze(["♥", "♦"]);
  const RANKS = Object.freeze(["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]);

  function shuffle(items, random = Math.random) {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  function createDeck(random = Math.random) {
    const cards = [];
    for (const rank of RANKS) {
      for (const suit of SUITS) cards.push({ rank, suit });
    }
    return shuffle(cards, random);
  }

  function createMissingCardRound(suit, random = Math.random) {
    if (!SUITS.includes(suit)) throw new RangeError(`Unknown suit: ${suit}`);
    const cards = shuffle(RANKS.map(rank => ({ rank, suit })), random);
    const missingCard = cards.pop();
    return { missingCard, revealCards: cards };
  }

  function countInFrame(cards, total, filter, frame) {
    if (frame !== "played" && frame !== "remaining") {
      throw new RangeError(`Unknown count frame: ${frame}`);
    }
    const played = cards.filter(filter).length;
    return frame === "played" ? played : total - played;
  }

  function mostPlayedSuits(cards) {
    const playedBySuit = SUITS.map(suit => [
      suit,
      cards.filter(card => card.suit === suit).length
    ]);
    const maxPlayed = Math.max(...playedBySuit.map(([, count]) => count));
    return playedBySuit
      .filter(([, count]) => count === maxPlayed)
      .map(([suit]) => suit);
  }

  function hiloCount(cards) {
    return cards.reduce((count, card) => {
      const value = card.rank === "A"
        ? 11
        : /^[0-9]+$/.test(card.rank)
          ? Number(card.rank)
          : 10;
      if (value === 11 || value === 10) return count - 1;
      if (value >= 2 && value <= 6) return count + 1;
      return count;
    }, 0);
  }

  function randomStopOffset(stopPoint, random = Math.random) {
    const bounds = stopPoint === "random8"
      ? [8, 20]
      : stopPoint === "random20"
        ? [20, 45]
        : null;
    if (!bounds) throw new RangeError(`Unknown random stop point: ${stopPoint}`);
    const [min, max] = bounds;
    return min + Math.floor(random() * (max - min + 1));
  }

  const logic = Object.freeze({
    SUITS,
    RED_SUITS,
    RANKS,
    shuffle,
    createDeck,
    createMissingCardRound,
    countInFrame,
    mostPlayedSuits,
    hiloCount,
    randomStopOffset
  });

  if (typeof module === "object" && module.exports) module.exports = logic;
  else root.CardLogic = logic;
})(globalThis);
