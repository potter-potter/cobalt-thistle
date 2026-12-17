"use strict";

(function exposeTableLogic(root, factory) {
  const cardLogic = typeof module === "object" && module.exports
    ? require("./card-logic.js")
    : root.CardLogic;
  const logic = factory(cardLogic);
  if (typeof module === "object" && module.exports) module.exports = logic;
  else root.TableLogic = logic;
})(globalThis, function createTableLogic(CardLogic) {
  const { SUITS, RANKS } = CardLogic;
  const MAX_DRAW = 3;
  const MAX_STACK = 4;

  function cardKey(card) {
    return `${card.rank}${card.suit}`;
  }

  function isStandardDeck(deck) {
    if (!Array.isArray(deck) || deck.length !== 52) return false;
    const keys = new Set(deck.map(cardKey));
    if (keys.size !== 52) return false;
    return deck.every(card => RANKS.includes(card.rank) && SUITS.includes(card.suit));
  }

  function validateGameCards(game) {
    const cards = [
      ...game.playerHand,
      ...game.botHand,
      ...game.drawPile,
      ...game.discardPile
    ];
    if (cards.length !== 52 || new Set(cards.map(cardKey)).size !== 52) {
      throw new Error("Game state must contain all 52 unique cards.");
    }
    if (!cards.every(card => RANKS.includes(card.rank) && SUITS.includes(card.suit))) {
      throw new Error("Game state contains an invalid card.");
    }
    return true;
  }

  function createGame({ deck, random = Math.random } = {}) {
    const cards = deck || CardLogic.createDeck(random);
    if (!isStandardDeck(cards)) throw new Error("A game requires a complete 52-card deck.");
    const openingCard = cards[14];
    const game = {
      playerHand: cards.slice(0, 7),
      botHand: cards.slice(7, 14),
      discardPile: [openingCard],
      discardOwners: [null],
      drawPile: cards.slice(15),
      activeSuit: openingCard.suit,
      activeRank: openingCard.rank,
      openingEightFreePlay: openingCard.rank === "8",
      playerDrawsThisTurn: 0,
      botVoidClues: [],
      winner: null,
      lastMove: null
    };
    validateGameCards(game);
    return game;
  }

  function isLegalCard(card, activeSuit, activeRank, freePlay = false) {
    return freePlay || card.rank === "8" || card.suit === activeSuit || card.rank === activeRank;
  }

  function legalCards(hand, activeSuit, activeRank, freePlay = false) {
    return hand.filter(card => isLegalCard(card, activeSuit, activeRank, freePlay));
  }

  function validateStack(hand, cards, activeSuit, activeRank, freePlay = false) {
    if (!Array.isArray(cards) || cards.length < 1 || cards.length > MAX_STACK) {
      throw new RangeError(`A play must contain between 1 and ${MAX_STACK} cards.`);
    }
    const keys = cards.map(cardKey);
    if (new Set(keys).size !== keys.length || keys.some(key => !hand.some(card => cardKey(card) === key))) {
      throw new Error("Every played card must be a distinct card in the player's hand.");
    }
    if (cards.some(card => card.rank !== cards[0].rank)) {
      throw new Error("A stack must contain cards of the same rank.");
    }
    if (cards[0].rank === "8" && cards.length !== 1) {
      throw new Error("Eights cannot be stacked.");
    }
    if (!isLegalCard(cards[0], activeSuit, activeRank, freePlay)) {
      throw new Error("The first card in a play must be legal.");
    }
    return true;
  }

  function applyPlay(game, side, cards, declaredSuit) {
    if (side !== "player" && side !== "bot") throw new RangeError(`Unknown player: ${side}`);
    const handKey = side === "player" ? "playerHand" : "botHand";
    const hand = game[handKey];
    validateStack(hand, cards, game.activeSuit, game.activeRank, game.openingEightFreePlay);
    const lastCard = cards[cards.length - 1];
    if (lastCard.rank === "8" && !SUITS.includes(declaredSuit)) {
      throw new Error("Playing an eight requires declaring a suit.");
    }

    const playedKeys = new Set(cards.map(cardKey));
    game[handKey] = hand.filter(card => !playedKeys.has(cardKey(card)));
    game.discardPile.push(...cards);
    game.discardOwners.push(...cards.map(() => side));
    game.activeRank = lastCard.rank;
    game.activeSuit = lastCard.rank === "8" ? declaredSuit : lastCard.suit;
    game.openingEightFreePlay = false;
    game.playerDrawsThisTurn = 0;
    game.winner = game[handKey].length === 0 ? side : null;
    game.lastMove = {
      side,
      cards: cards.map(card => ({ ...card })),
      declaredSuit: lastCard.rank === "8" ? declaredSuit : null
    };
    return game;
  }

  function reshuffleDiscards(game, random) {
    if (game.drawPile.length > 0 || game.discardPile.length <= 1) return false;
    const topCard = game.discardPile[game.discardPile.length - 1];
    const topOwner = game.discardOwners[game.discardOwners.length - 1] || null;
    game.drawPile = CardLogic.shuffle(game.discardPile.slice(0, -1), random);
    game.discardPile = [topCard];
    game.discardOwners = [topOwner];
    return game.drawPile.length > 0;
  }

  function mostRepresentedSuit(hand, fallbackSuit) {
    const counts = SUITS.map(suit => [suit, hand.filter(card => card.suit === suit).length]);
    const max = Math.max(...counts.map(([, count]) => count));
    if (max === 0 && SUITS.includes(fallbackSuit)) return fallbackSuit;
    return counts.find(([, count]) => count === max)[0];
  }

  function drawOneForPlayer(game, { random = Math.random } = {}) {
    if (game.winner) throw new Error("The round is already over.");
    if (game.playerDrawsThisTurn >= MAX_DRAW) {
      throw new Error("The player has already drawn the maximum number of cards this turn.");
    }
    if (legalCards(
      game.playerHand,
      game.activeSuit,
      game.activeRank,
      game.openingEightFreePlay
    ).length > 0) {
      throw new Error("A legal card is already in hand; drawing is not allowed.");
    }

    const result = {
      drawnCard: null,
      pendingPlayCard: null,
      reshuffled: false,
      passed: false
    };
    if (game.drawPile.length === 0) {
      result.reshuffled = reshuffleDiscards(game, random);
    }
    if (game.drawPile.length === 0) {
      result.passed = true;
      return result;
    }

    const card = game.drawPile.shift();
    game.playerHand.push(card);
    game.playerDrawsThisTurn++;
    result.drawnCard = card;
    if (isLegalCard(card, game.activeSuit, game.activeRank, game.openingEightFreePlay)) {
      result.pendingPlayCard = card;
      return result;
    }
    const noMoreCards = game.drawPile.length === 0 && game.discardPile.length <= 1;
    result.passed = game.playerDrawsThisTurn >= MAX_DRAW || noMoreCards;
    return result;
  }

  function drawUntilPlayable(game, side, { random = Math.random, chooseWildSuit } = {}) {
    if (side !== "bot") throw new RangeError("drawUntilPlayable is reserved for the bot.");
    if (game.winner) throw new Error("The round is already over.");
    const hand = game.botHand;
    if (legalCards(hand, game.activeSuit, game.activeRank, game.openingEightFreePlay).length > 0) {
      throw new Error("A legal card is already in hand; drawing is not allowed.");
    }
    const voidSuit = game.activeSuit;
    game.botVoidClues.push(voidSuit);
    const result = {
      drawnCards: [],
      playedCard: null,
      playedCards: [],
      pendingPlayCard: null,
      declaredSuit: null,
      reshuffled: false,
      passed: false,
      voidSuit: side === "bot" ? voidSuit : null
    };

    for (let draw = 0; draw < MAX_DRAW; draw++) {
      if (game.drawPile.length === 0) {
        result.reshuffled = reshuffleDiscards(game, random) || result.reshuffled;
      }
      if (game.drawPile.length === 0) break;

      const card = game.drawPile.shift();
      hand.push(card);
      result.drawnCards.push(card);
      if (!isLegalCard(card, game.activeSuit, game.activeRank, game.openingEightFreePlay)) continue;

      const stackCards = card.rank === "8"
        ? [card]
        : [card, ...hand.filter(held =>
          cardKey(held) !== cardKey(card) && held.rank === card.rank
        ).slice(0, MAX_STACK - 1)];
      const stackKeys = new Set(stackCards.map(cardKey));
      const remainingHand = hand.filter(held => !stackKeys.has(cardKey(held)));
      const orderedCards = chooseBotStack(
        stackCards,
        remainingHand,
        game.activeSuit,
        game.activeRank
      );
      const lastCard = orderedCards[orderedCards.length - 1];
      const declaredSuit = lastCard.rank === "8"
        ? (chooseWildSuit ? chooseWildSuit(game, lastCard) : mostRepresentedSuit(remainingHand, game.activeSuit))
        : null;
      applyPlay(game, "bot", orderedCards, declaredSuit);
      result.playedCards = orderedCards;
      result.playedCard = lastCard;
      result.declaredSuit = declaredSuit;
      return result;
    }

    result.passed = true;
    return result;
  }

  function chooseBotStack(cards, remainingHand, activeSuit, activeRank) {
    if (cards.length < 2) return cards;
    const firstCard = cards.find(card => isLegalCard(card, activeSuit, activeRank));
    if (!firstCard) throw new Error("A bot stack must begin with a legal card.");
    const remainingCards = cards.filter(card => card !== firstCard);
    const suitCount = suit => remainingHand.filter(card => card.suit === suit).length;
    const lastCard = remainingCards.reduce((best, card) =>
      suitCount(card.suit) > suitCount(best.suit) ? card : best
    );
    return [firstCard, ...remainingCards.filter(card => card !== lastCard), lastCard];
  }

  function chooseBotMove(game) {
    const hand = game.botHand;
    const legal = legalCards(hand, game.activeSuit, game.activeRank, game.openingEightFreePlay);
    if (legal.length === 0) return null;

    const oneRank = hand.length <= MAX_STACK &&
      hand.every(card => card.rank === hand[0].rank) &&
      isLegalCard(hand[0], game.activeSuit, game.activeRank, game.openingEightFreePlay);
    if (oneRank && (hand[0].rank !== "8" || hand.length === 1)) {
      const ordered = hand[0].rank === "8"
        ? hand
        : chooseBotStack(hand, [], game.activeSuit, game.activeRank);
      const declaredSuit = hand[0].rank === "8"
        ? mostRepresentedSuit(hand.slice(1), game.activeSuit)
        : null;
      return { cards: ordered, declaredSuit, wins: true };
    }

    const groups = new Map();
    for (const card of legal) {
      if (card.rank === "8") continue;
      if (!groups.has(card.rank)) groups.set(card.rank, hand.filter(held => held.rank === card.rank));
    }
    const stack = [...groups.values()]
      .filter(cards => cards.length > 1)
      .sort((first, second) => second.length - first.length)[0];
    if (stack) {
      const cards = stack.slice(0, MAX_STACK);
      const selectedKeys = new Set(cards.map(cardKey));
      const remaining = hand.filter(card => !selectedKeys.has(cardKey(card)));
      return {
        cards: chooseBotStack(cards, remaining, game.activeSuit, game.activeRank),
        declaredSuit: null,
        wins: false
      };
    }

    const nonEights = legal.filter(card => card.rank !== "8");
    if (nonEights.length > 0) {
      const card = nonEights.reduce((best, candidate) => {
        const remainingSuitCount = hand.filter(held =>
          cardKey(held) !== cardKey(candidate) && held.suit === candidate.suit
        ).length;
        const bestSuitCount = hand.filter(held =>
          cardKey(held) !== cardKey(best) && held.suit === best.suit
        ).length;
        const score = remainingSuitCount - (remainingSuitCount === 1 ? 10 : 0);
        const bestScore = bestSuitCount - (bestSuitCount === 1 ? 10 : 0);
        return score > bestScore ? candidate : best;
      });
      return { cards: [card], declaredSuit: null, wins: false };
    }

    const card = legal[0];
    const remaining = hand.filter(held => cardKey(held) !== cardKey(card));
    return {
      cards: [card],
      declaredSuit: mostRepresentedSuit(remaining, game.activeSuit),
      wins: hand.length === 1
    };
  }

  function playBotTurn(game, random = Math.random) {
    if (game.winner) return { type: "finished" };
    const move = chooseBotMove(game);
    if (move) {
      applyPlay(game, "bot", move.cards, move.declaredSuit);
      return { type: "played", ...move };
    }
    const draw = drawUntilPlayable(game, "bot", { random });
    return { type: draw.playedCard ? "draw-play" : "pass", ...draw };
  }

  function countCards(cards, predicate) {
    return cards.filter(predicate).length;
  }

  function countUnknown(game) {
    const cards = [...game.botHand, ...game.drawPile];
    return {
      eights: countCards(cards, card => card.rank === "8"),
      suits: Object.fromEntries(SUITS.map(suit => [
        suit,
        countCards(cards, card => card.suit === suit)
      ]))
    };
  }

  function rankPlural(rank) {
    return rank === "A" ? "aces" : `${rank}s`;
  }

  function createQuiz(game, focus = "both", random = Math.random) {
    const questionTypes = {
      locations: ["unknownSuit"],
      unseen: ["unseenRank"],
      both: ["unknownSuit", "unseenRank"]
    }[focus];
    if (!questionTypes) throw new RangeError(`Unknown quiz focus: ${focus}`);
    const choices = [...questionTypes];
    if (focus !== "unseen" && game.botVoidClues.length > 0) choices.push("botVoid");
    const type = choices[Math.floor(random() * choices.length)];
    if (type === "botVoid") {
      const suit = game.botVoidClues[game.botVoidClues.length - 1];
      return {
        type,
        prompt: "The bot had to draw on a previous turn. Which suit was it out of?",
        choices: [...SUITS],
        correctAnswer: suit,
        breakdown: `The bot had no legal play while ${suit} was active, so it drew.`
      };
    }

    if (type === "unknownSuit") {
      const suit = SUITS[Math.floor(random() * SUITS.length)];
      const answer = countCards(
        [...game.drawPile, ...game.botHand],
        card => card.suit === suit
      );
      const inHand = countCards(game.playerHand, card => card.suit === suit);
      const discarded = countCards(game.discardPile, card => card.suit === suit);
      return {
        type,
        prompt: `How many ${suit} cards are unknown to you (in the draw pile or bot's hand)?`,
        choices: Array.from({ length: 14 }, (_, value) => value),
        correctAnswer: answer,
        breakdown: `13 total ${suit} cards − ${inHand} in your hand − ${discarded} in the discard pile = ${answer} unknown to you.`
      };
    }

    const rank = RANKS[Math.floor(random() * RANKS.length)];
    const answer = countCards(
      [...game.drawPile, ...game.botHand],
      card => card.rank === rank
    );
    const inHand = countCards(game.playerHand, card => card.rank === rank);
    const discarded = countCards(game.discardPile, card => card.rank === rank);
    const rankName = rankPlural(rank);
    return {
      type,
      prompt: `How many ${rankName} are unseen (in the draw pile or bot's hand)?`,
      choices: Array.from({ length: 5 }, (_, value) => value),
      correctAnswer: answer,
      breakdown: `4 total ${rankName} − ${inHand} in your hand − ${discarded} in the discard pile = ${answer} unseen.`
    };
  }

  function evaluateQuizAnswer(quiz, guess) {
    if (quiz.type === "botVoid") {
      const exact = guess === quiz.correctAnswer;
      return { exact, close: false, diff: exact ? 0 : null, breakdown: quiz.breakdown };
    }
    const numericGuess = Number(guess);
    const diff = numericGuess - quiz.correctAnswer;
    return {
      exact: diff === 0,
      close: Math.abs(diff) === 1,
      diff,
      breakdown: quiz.breakdown
    };
  }

  function nextQuizInterval(cadence, random = Math.random) {
    if (cadence === "off") return 0;
    if (cadence === "every3") return 3;
    if (cadence === "random3to5") return 3 + Math.floor(random() * 3);
    throw new RangeError(`Unknown quiz cadence: ${cadence}`);
  }

  function isQuizDue(completedTurns, interval) {
    return interval > 0 && completedTurns >= interval;
  }

  return Object.freeze({
    MAX_DRAW,
    MAX_STACK,
    createGame,
    validateGameCards,
    isLegalCard,
    legalCards,
    validateStack,
    applyPlay,
    drawUntilPlayable,
    drawOneForPlayer,
    chooseBotMove,
    playBotTurn,
    countUnknown,
    createQuiz,
    evaluateQuizAnswer,
    nextQuizInterval,
    isQuizDue
  });
});
