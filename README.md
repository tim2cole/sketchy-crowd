# Sketchy Crowd

A party drawing game. One big screen, everyone's phones, and Sketchy Etchy, a pencil who narrates and judges you all.

## Play at home, on your own wifi

You need [Node.js](https://nodejs.org) 18 or newer on the computer that runs the game.

    npm install
    npm start

1. On the computer or TV, open `http://localhost:3000/tv`.
2. Players on the **same wifi** scan the QR code, or type the address and room code. Nothing to install.
3. 2 to 12 players. 4 to 8 is best. The first player to join can start from their phone.

If phones can't connect, allow Node.js through the computer's firewall, and avoid guest wifi, which often blocks devices from seeing each other.

## How a round goes

- Everyone draws a different secret prompt at the same time, with 80 seconds on the clock.
- Each drawing is replayed on the TV. Everyone except the artist picks from 4 options.
- A right guess scores 500 to 1000, faster is better. The artist scores up to 1000, depending on how many people got it.
- A game is 3 rounds, and the last is worth double. It ends with a gallery of every drawing.

## Make it yours

- Lobby music: an original tune, written as code in `tools/music.py`.
- Prompts: `server/prompts.js`. Each line is a set of similar prompts; the wrong answers come from the same line.
- Etchy's jokes: `server/narrator.js`.
- Etchy's voice is Jester, a voice built into Apple devices, so run the TV screen on a Mac to hear it. Other devices play the recordings in `public/voice`, one clip for each line and prompt. Those can't say player names; the captions show them.
- After changing a prompt or a joke, record the new clips with `tools/record.py` (instructions inside). `npm test` fails if any are missing. Without a clip, that line shows as a caption only.

## Play over the internet, on Cloudflare

The game also runs as a Cloudflare Worker, so players can join from any network. Each room is its own Durable Object.

From the Cloudflare dashboard: **Workers & Pages → Create application**, import this GitHub repository, keep the name `sketchy-crowd` and the default deploy command (`npx wrangler deploy`), and deploy. Later pushes to `main` redeploy by themselves.

Or from a terminal:

    npx wrangler login
    npm run deploy

Then open `https://<your worker address>/tv` on the TV. The QR code points phones to the right place.

- Deploying while people are playing ends their game, because rooms live in memory.
- A room closes after 30 minutes with no activity, so a forgotten TV tab doesn't use up your allowance.
- `npm run dev` runs the Worker version on your own computer.

## Tests

    npm test

## Family friendly

Every built-in prompt and joke is written for all ages. Names and drawings come from the players and are not filtered; in the lobby, click a name on the TV to remove that player.
