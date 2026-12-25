# Sketchy Crowd

A party drawing game. One big screen, everyone's phones, and Sketchy Etchy, a pencil who narrates and judges you all.

## Play

You need [Node.js](https://nodejs.org) 18 or newer on the computer that runs the game.

    npm install
    npm start

1. On the computer or TV, open `http://localhost:3000/tv`.
2. Players on the **same wifi** scan the QR code, or type the address and room code. Nothing to install.
3. 2 to 12 players. 4 to 8 is best. The first player to join can start from their phone.

If phones can't connect, allow Node.js through the computer's firewall, and avoid guest wifi, which often blocks devices from seeing each other.

## How a round goes

- Everyone draws a different secret prompt at the same time.
- Each drawing is replayed on the TV. Everyone except the artist picks from 4 options.
- A right guess scores 500 to 1000, faster is better. The artist scores up to 1000, depending on how many people got it.
- The last round of a multi-round game is worth double. The game ends with a gallery of every drawing.

## Make it yours

- Prompts: `server/prompts.js`. Each line is a set of similar prompts; the wrong answers come from the same line.
- Etchy's jokes: `server/narrator.js`.
- Etchy's voice is the TV browser's own text-to-speech. Pick a voice in the lobby. Browsers without one show captions only.

## Play over the internet

Run it on any host that supports Node.js and WebSockets, as **one** instance (rooms live in memory, so a restart ends games).
It listens on `PORT` (default 3000). Set `PUBLIC_URL` if phones should use a different address from the TV.

## Tests

    npm test

## Family friendly

Every built-in prompt and joke is written for all ages. Names and drawings come from the players and are not filtered; in the lobby, click a name on the TV to remove that player.
