# Cobalt Thistle

A zero-dependency card counting trainer for a standard 52-card deck. It runs in a mobile or desktop browser and keeps stats on your device.

## Run it locally

From the project directory, start a local web server:

```sh
python3 -m http.server 4173
```

Open [http://localhost:4173](http://localhost:4173). The app is static, so no install, build, account, or backend is needed. Stop the server with **Ctrl+C**.

## Run the logic tests

With Node.js installed, run:

```sh
npm test
```

The built-in Node test runner needs no additional packages. Tests cover 52-card
deck uniqueness, counting and table rules, the Crazy Eights bot and quizzes,
quiz-stop ranges, Tactics scoring, and puzzle data.

## What you can do

### Deal and practice

- Start a freshly shuffled, standard 52-card deck. The deck is shuffled with Fisher–Yates.
- Tap the card area to deal one card at a time, or press **Space** on a keyboard.
- Turn on auto-deal and pause/resume it. Choose a pace of 0.5, 0.75, 1, 1.5, or 2 seconds per card in **Settings**.
- See the current card in large type, with red suits shown in red and black suits in black.
- Show or hide the dealt-card progress counter.
- Start a new shuffled deck at any time.

### Choose what to count

Select a preset from the top menu:

| Preset | Quiz focus |
| --- | --- |
| **Basic: Key Rank** | How many of your selected rank remain or have been played (default: 8s) |
| **Basic: Single Suit** | How many cards of your selected suit remain or have been played (default: spades) |
| **Basic: Two-Bucket** | Count the selected rank and suit at the same time |
| **Crazy Eights / Uno** | Count remaining/played 8s and identify the suit with the most cards played |
| **President / Daifugo** | Count remaining/played 2s and aces |
| **Trick-Taking** | Count your selected suit, the queen of spades, and aces |
| **Blackjack Hi-Lo** | Practice the Hi-Lo running count: 2–6 add one, 7–9 count as zero, and 10–A subtract one |

Use **Settings** to choose the key rank, target suit, whether quiz questions ask for cards **remaining** or **played**, and when automatic quizzes interrupt the deal.

### Stop and quiz

- Choose **Quiz Now** to pause and test yourself at any point.
- Or configure automatic stops in Settings: a random point from 8–20 or 20–45 cards, every 15 cards, or at the end of the deck.
- Select an answer and tap **Check Answers**. Feedback marks each answer correct, close (off by one), or incorrect, and shows the correct answer.
- For tracked-card breakdowns, **light cards have been dealt** and **dark cards are still unseen**.
- Choose **Continue Deck** or start a **New Shuffled Deck** after the result.

For example, if the quiz asks **“How many 8s remain?”** and all four 8s have already appeared, the correct answer is **0**. A result like **“✓ 8s: Correct — 0; you answered 0”** means you got it right. In the card breakdown, all four 8s should be light, meaning they were dealt; none remain unseen.

### Card Tactics

Tap the small **T** button beside Settings to open the separate Card Tactics page. It includes:

- 25 static strategy puzzles for Crazy Eights, President / Daifugo, and trick-taking. Filter by game, principle, or difficulty, then select a card or ordered stack and submit your play.
- Immediate **Optimal**, **Playable, but risky**, or **Blunder** feedback with an explanation. Some scenarios also offer Pass or Draw.
- **Void Recall**, a short memory drill, and **Boss Flash**, a timed 30-second high-card drill.
- A local puzzle streak and best Boss Flash score, stored only in this browser.

### Crazy Eights Table

Tap the **8** button immediately to the left of **T** to play Crazy Eights against the computer. You must play a legal card when you have one; otherwise draw one card per press, up to three. If a drawn card is legal, it waits for you to play it; if three cards are unplayable, your turn passes. If the opening discard is an 8, your first play can be any card. Press and hold **Hold to Reveal Counts** to see unknown 8s and suit totals (draw pile plus bot hand), then release to hide them. Count quizzes may ask for suit cards unknown to you (in the draw pile or bot's hand), not bot-hand-only counts. Play same-rank stacks of up to four cards in order, declare a suit when playing an 8, and answer count quizzes during the round. The bot, quiz cadence, draw-pile count, discard history, and legal-card highlights are controlled from Table Settings.

The table runs in the browser without a backend. Quiz stats and preferences are stored locally; game hands are not uploaded.

### Track your stats

Open **Stats** to see your exact-answer streak, best recorded speed, quiz count, overall accuracy, and accuracy by preset. A best speed is recorded only when every quiz in a deck is answered exactly and the end-of-deck quiz is correct. Stats are stored locally in your browser using `localStorage`; **Reset Stats** clears them. They are not uploaded.

### Settings and device support

- Set the rank, suit, count framing, quiz stop point, and auto-deal speed.
- Hide or show progress.
- The layout is designed for phone and desktop browsers, with large touch controls and keyboard support.
- When available, the app requests a screen wake lock during auto-deal so the display is less likely to sleep.

## GitHub Pages

The app is hosted as a regular static website on GitHub Pages:

https://potter-potter.github.io/cobalt-thistle/

It needs an internet connection to load; it does not install as an app or work offline. Stats remain in the browser on the device and origin where you use it.