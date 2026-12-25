import { families } from './prompts.js';

// Everything Etchy says. His voice is recorded: after changing a line or a
// prompt, record the new clips with tools/record.py (npm test says if any are missing).
//
//   " / "   starts a new caption
//   " || "  splits what the caption shows from what the recording says. Recordings
//           can't know players' names, so those only appear in captions.
//   {answer} is spoken with that prompt's own clip.
const LINES = {
  lobby: ["Get your phones out, artists! The code is on the screen."],
  welcome: [
    "Good evening, and welcome to Sketchy Crowd! / I'm Sketchy Etchy. I'm a number two pencil, but tonight, I'm number one!",
    "Welcome to Sketchy Crowd, the art show where nobody can draw! / I'm your host, Sketchy Etchy. Please, keep me away from the sharpener!",
    "It's Sketchy Crowd! / I'm Sketchy Etchy, and I've seen great art. I have a feeling that streak ends tonight."
  ],
  rules: [
    "Here's how it works. Your phone gives you a secret prompt. Draw it! / Then everyone else picks what they think it is. / Good guesses score points, and so do drawings people can actually recognize. Three rounds. Let's go!"
  ],
  round: [
    "Round two! Same rules, fresh paper, lower expectations.",
    "Round two! Shake out your wrists. Wiggle those fingers. Look like you've done this before.",
    "Welcome to round two! Statistically, somebody has to improve."
  ],
  lastRound: [
    "This is round three, the final round, and everything is worth double! Yes, even the stick figures.",
    "Final round! Double points! Anybody can still win this. Even the stick figure people."
  ],
  draw: [
    "Look at your phones. Your prompt is waiting. Draw!",
    "Prompts are on your phones. No letters, no numbers, no crying. Go!",
    "Fingers ready? Your prompt is on your phone. Make me proud. Or make me laugh!"
  ],
  firstDone: [
    "{name} is already finished. That's either confidence or surrender. || Somebody's already finished! That's either confidence, or surrender.",
    "{name} is done! Speed is not a style, but all right. || We have a finisher! Speed is not a style, but, all right.",
    "And {name} puts the pen down first. Bold. Possibly foolish. || And the first pen goes down! Bold. Possibly foolish."
  ],
  hurry: [
    "Twenty seconds left! If it has no legs, add legs!",
    "Twenty seconds! Now is a good time to make it look like something.",
    "Twenty seconds, artists! Panic is a valid technique!"
  ],
  firstArt: [
    "Pens down! Let's see what you've done. First up, a piece by {name}. || Pens down! Let's see what you've done. First up, this beauty!",
    "Time's up! The gallery is open, and the insurance is void. We begin with {name}. || Time's up! The gallery is open, and the insurance is void. We begin with this!"
  ],
  art: [
    "Next, a work by {name}. I use the word work loosely. || Next, a work of art. I use the word art loosely.",
    "Now this one is from {name}. Tilt your head. No, more than that. || Now, this one. Tilt your head. No, more than that.",
    "Feast your eyes on {name}'s latest. And save room for dessert. || Feast your eyes on this one! And save room for dessert.",
    "Our next artist is {name}. I'm told this took real courage. || Our next artist! I'm told this took real courage.",
    "Ah. {name}. Bold use of, whatever that is. || Ah! Bold use of, whatever that is.",
    "Coming up, {name}'s masterpiece. I felt something. It may have been my eraser. || Coming up, a masterpiece! I felt something. It may have been my eraser.",
    "This one's by {name}. It took under two minutes, and I believe it. || This one took under two minutes, and I believe it.",
    "Behold, an original {name}. There is only one like it in the whole world. || Behold, an original! There is only one like it in the whole world.",
    "Hold the phone! It's {name}. Or did you hold the phone while drawing? || Hold the phone! Or, did you hold the phone while drawing this?",
    "Now showing, {name}. My cousin, the crayon, wept. || Now showing! My cousin, the crayon, wept.",
    "{name}, everybody! Somewhere, a refrigerator is waiting for this. || Ooh! Somewhere, a refrigerator is waiting for this.",
    "Next up, {name}. I have questions. So many questions. || Next up! I have questions. So many questions."
  ],
  blank: [
    "Next, {name}, with a blank page. Minimalism! No points, but very soothing. || Next, a blank page. Minimalism! No points, but very soothing.",
    "{name} has submitted nothing at all. It's still in my top five. Zero points. || Nothing at all! It's still in my top five. Zero points."
  ],
  guess: [
    "So what is it? Pick on your phones!",
    "What on earth are we looking at? Choose now!",
    "One of these is the real prompt. Lock in your guess!",
    "Be honest, but be quick. What is it?"
  ],
  all: [
    "It was {answer}! / Everybody got it! {name}, you can actually draw. I'm shaken. || Everybody got it! You can actually draw! I'm shaken.",
    "It was {answer}! / Every single one of you knew. Take a bow, {name}! || Every single one of you knew! Artist, take a bow!"
  ],
  none: [
    "It was {answer}! / Nobody got it. Not one. {name}, I loved it anyway. || Nobody got it. Not one! I loved it anyway.",
    "The answer was {answer}! / Zero correct guesses. {name}, your art is ahead of its time. By centuries. || Zero correct guesses. This art is ahead of its time. By centuries!"
  ],
  some: [
    "It was {answer}! / {count} of you saw it. The rest of you saw something else, and I'd love to know how. || Some of you saw it. The rest of you saw something else, and I'd love to know how.",
    "It was {answer}! / That's {count} correct. {name}, I'd call that a qualified success. || I'd call that, a qualified success!",
    "The answer was {answer}! / {count} got it right. Points for them, and points for {name}! || Points for the good guessers, and points for the artist!"
  ],
  one: [
    "It was {answer}! / Only {who} understood. {who} and {name} should start a club. || Only one person understood. You two should start a club!",
    "It was {answer}! / Only {who} got it. Great minds doodle alike. || Only one of you got it! Great minds doodle alike."
  ],
  scores: [
    "Let's see the scores! {name} is in the lead. Everyone else, now is your moment. || Let's see the scores! We have a leader. Everyone else, now is your moment.",
    "Here's where we stand. {name} is on top, and it's a long way down. || Here's where we stand! It's lonely at the top, and it's a long way down.",
    "The scoreboard says {name} is winning. I checked it twice, too. || The scoreboard has spoken! I checked it twice, too."
  ],
  scoresTie: ["Let's see the scores. It's a tie at the top! I love a messy finish."],
  final: [
    "And that's the show! Your winner is {name}! / Museums will not be calling, but we're all very impressed. || And that's the show! We have a winner! / Museums will not be calling, but we're all very impressed.",
    "It's all over! {name} wins Sketchy Crowd! / Put that on your refrigerator! || It's all over! We have a winner! / Put that on your refrigerator!"
  ],
  finalTie: ["It's all over, and it's a tie! {name} share the crown. It was not built for sharing. || It's all over, and it's a tie! You'll have to share the crown. It was not built for sharing."]
};

/** "It was {answer}! / caption || spoken" -> [{ text, say: [spoken pieces] }] */
function parse(line) {
  // A " || " belongs to its own caption, unless every caption has a spoken twin.
  const sides = line.split(' || ').map(s => s.split(' / '));
  const texts = sides[0], spoken = sides[1] ?? [];
  const same = texts.length - spoken.length; // leading captions with no separate recording
  return texts.map((text, i) => ({
    text, say: (i < same ? text : spoken[i - same]).split(/(\{answer\})!?/).map(s => s.trim()).filter(Boolean)
  }));
}
const SCRIPT = Object.fromEntries(Object.entries(LINES).map(([k, v]) => [k, v.map(parse)]));

/** File name of a recording: public/voice/<clip>.mp3 */
export const clipId = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90);

/** Every recording the game needs: { clip id: words to say } */
export function recordings() {
  const all = {};
  for (const say of Object.values(SCRIPT).flat(2).flatMap(p => p.say)) if (say !== '{answer}') all[clipId(say)] = say;
  for (const p of families.flat()) all[clipId(p)] = p[0].toUpperCase() + p.slice(1) + '!';
  return all;
}

/** Returns say(key, vars) -> captions, each with the clips to play under it. Lines don't repeat until all are used. */
export function makeNarrator(random = Math.random) {
  const bags = {};
  return (key, vars = {}) => {
    if (!bags[key]?.length) bags[key] = shuffle([...SCRIPT[key]], random);
    return bags[key].pop().map(p => ({
      text: p.text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''),
      clips: p.say.map(s => clipId(s === '{answer}' ? vars.answer : s))
    }));
  };
}

export function shuffle(a, random = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
