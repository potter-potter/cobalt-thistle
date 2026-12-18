"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

test("Counter loads card logic before the app", () => {
  const html = fs.readFileSync("index.html", "utf8");
  const logicScript = html.indexOf('<script src="./card-logic.js"></script>');
  const appScript = html.indexOf('<script src="./app.js"></script>');

  assert.notEqual(logicScript, -1);
  assert.notEqual(appScript, -1);
  assert.ok(logicScript < appScript);
});

test("Counter places the Crazy Eights button immediately before Tactics", () => {
  const html = fs.readFileSync("index.html", "utf8");
  const tableLink = html.indexOf('class="table-link" href="./table.html"');
  const tacticsLink = html.indexOf('class="tactics-link" href="tactics.html"');

  assert.notEqual(tableLink, -1);
  assert.notEqual(tacticsLink, -1);
  assert.ok(tableLink < tacticsLink);
});

test("Missing Card is available as a preset without adding a bottom control", () => {
  const html = fs.readFileSync("index.html", "utf8");
  const js = fs.readFileSync("app.js", "utf8");

  assert.match(js, /missingCard: \{ name: "Missing Card 1 deck"[^}]*type: "missingCard"/);
  assert.match(js, /preset\.type === "missingCard" \? 12 : 52/);
  assert.match(js, /Which \$\{suit\} card was missing\?/);
  assert.doesNotMatch(html, /missingCardDrillButton|missingCardModal/);
  assert.doesNotMatch(html, /drill-launch-row/);
});

test("Tactics loads tactics logic before its app", () => {
  const html = fs.readFileSync("tactics.html", "utf8");
  const logicScript = html.indexOf('<script src="./tactics-logic.js"></script>');
  const appScript = html.indexOf('<script src="./tactics.js"></script>');

  assert.notEqual(logicScript, -1);
  assert.notEqual(appScript, -1);
  assert.ok(logicScript < appScript);
});

test("Card Tactics uses page scrolling so the hand stays reachable on mobile", () => {
  const css = fs.readFileSync("styles.css", "utf8");

  assert.match(css, /\.tactics-document body\s*\{[^}]*overflow: visible;/);
  assert.match(css, /\.tactics-app\s*\{[^}]*min-height: 100dvh;[^}]*overflow: visible;/);
});

test("Crazy Eights Table loads its shared and table logic before the app", () => {
  const html = fs.readFileSync("table.html", "utf8");
  const cardLogicScript = html.indexOf('<script src="./card-logic.js"></script>');
  const tableLogicScript = html.indexOf('<script src="./table-logic.js"></script>');
  const appScript = html.indexOf('<script src="./table.js"></script>');

  assert.notEqual(cardLogicScript, -1);
  assert.notEqual(tableLogicScript, -1);
  assert.notEqual(appScript, -1);
  assert.ok(cardLogicScript < tableLogicScript);
  assert.ok(tableLogicScript < appScript);
});

test("logic helpers expose browser globals without CommonJS", () => {
  const cardContext = vm.createContext({});
  const tacticsContext = vm.createContext({});
  const tableContext = vm.createContext({});
  vm.runInContext(fs.readFileSync("card-logic.js", "utf8"), cardContext);
  vm.runInContext(fs.readFileSync("tactics-logic.js", "utf8"), tacticsContext);
  vm.runInContext(fs.readFileSync("card-logic.js", "utf8"), tableContext);
  vm.runInContext(fs.readFileSync("table-logic.js", "utf8"), tableContext);

  assert.equal(cardContext.CardLogic.createDeck().length, 52);
  assert.equal(tacticsContext.TacticsLogic.parseCard("10♥").rank, "10");
  assert.equal(tableContext.TableLogic.createGame().drawPile.length, 37);
});

test("table UI selectors all exist in its HTML", () => {
  const html = fs.readFileSync("table.html", "utf8");
  const js = fs.readFileSync("table.js", "utf8");
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  for (const [, id] of js.matchAll(/document\.querySelector\(["']#([^"']+)["']\)/g)) {
    assert.ok(ids.has(id), `Missing #${id} in table.html`);
  }
});

test("bot draw notices hide drawn cards while revealing cards only when played", () => {
  const js = fs.readFileSync("table.js", "utf8");

  assert.match(js, /function hiddenDraws\(cards\)\s*\{\s*return cards\.map\(\(\) => "X"\)\.join\(", "\);/);
  assert.match(js, /hiddenDraws\(result\.drawnCards\).*result\.playedCards\.map\(cardLabel\)/);
  assert.doesNotMatch(js, /result\.drawnCards\.map\(cardLabel\)/);
});

test("discard reshuffles require an explicit Continue action", () => {
  const html = fs.readFileSync("table.html", "utf8");
  const js = fs.readFileSync("table.js", "utf8");

  assert.match(html, /id="reshuffleModal"[^]*role="dialog"[^]*id="dismissReshuffleButton"[^]*>Continue</);
  assert.match(js, /dismissReshuffleButton\.addEventListener\("click", dismissReshufflePopup\)/);
  assert.match(js, /if \(result\.reshuffled\) \{\s*showReshufflePopup/);
});

test("discard history displays the player or bot beneath each card", () => {
  const js = fs.readFileSync("table.js", "utf8");

  assert.match(js, /className = "discard-owner"/);
  assert.match(js, /owner === "bot" \? "B" : owner === "player" \? "P"/);
  assert.match(js, /game\.discardOwners\[historyStart \+ index\]/);
});

test("the drawn card stays first while matching-rank hand cards can be stacked", () => {
  const js = fs.readFileSync("table.js", "utf8");

  assert.match(js, /const lockedFirstCard = lockedDrawnCard === key && selectedIndex === 0/);
  assert.match(js, /if \(lockedDrawnCard && index === 0\) return/);
  assert.match(js, /card\.rank === selectedCards\[0\]\.rank/);
  assert.doesNotMatch(js, /lockedDrawnCard !== null \|\| !selectable/);
});

test("the drawn card stays first while matching-rank hand cards can be stacked", () => {
  const js = fs.readFileSync("table.js", "utf8");

  assert.match(js, /const lockedFirstCard = lockedDrawnCard === key && selectedIndex === 0/);
  assert.match(js, /if \(lockedDrawnCard && index === 0\) return/);
  assert.match(js, /card\.rank === selectedCards\[0\]\.rank/);
  assert.doesNotMatch(js, /lockedDrawnCard !== null \|\| !selectable/);
});
