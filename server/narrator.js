// Everything Etchy says. {curly} words are filled in by the game.
const LINES = {
  welcome: [
    "Good evening, and welcome to Sketchy Crowd! I'm Sketchy Etchy. I'm a number two pencil, but tonight, I'm number one.",
    "Welcome to Sketchy Crowd, the art show where nobody can draw! I'm your host, Sketchy Etchy. Please, keep me away from the sharpener.",
    "It's Sketchy Crowd! I'm Sketchy Etchy, and I've seen great art. I have a feeling that streak ends tonight."
  ],
  rules: [
    "Here's how it works. Your phone gives you a secret prompt. Draw it. Then everyone else picks what they think it is. Good guesses score points, and so do drawings people can actually recognize."
  ],
  round: [
    "Round {round}. Same rules, fresh paper, lower expectations.",
    "Round {round}! Shake out your wrists. Wiggle those fingers. Look like you've done this before.",
    "Welcome to round {round}. Statistically, somebody has to improve."
  ],
  lastRound: [
    "This is the final round, and everything is worth double. Yes, even the stick figures.",
    "Final round! Double points! Anybody can still win this. Even the stick figure people."
  ],
  draw: [
    "Look at your phones. Your prompt is waiting. Draw!",
    "Prompts are on your phones. No letters, no numbers, no crying. Go!",
    "Fingers ready? Your prompt is on your phone. Make me proud. Or make me laugh."
  ],
  firstDone: [
    "{name} is already finished. That's either confidence or surrender.",
    "{name} is done! Speed is not a style, but all right.",
    "And {name} puts the pen down first. Bold. Possibly foolish."
  ],
  hurry: [
    "Twenty seconds left! If it has no legs, add legs.",
    "Twenty seconds! Now is a good time to make it look like something.",
    "Twenty seconds, artists! Panic is a valid technique."
  ],
  firstArt: [
    "Pens down! Let's see what you've done. First up, a piece by {name}.",
    "Time's up! The gallery is open, and the insurance is void. We begin with {name}."
  ],
  art: [
    "Next, a work by {name}. I use the word work loosely.",
    "Now this one is from {name}. Tilt your head. No, more than that.",
    "Feast your eyes on {name}'s latest. And save room for dessert.",
    "Our next artist is {name}. I'm told this took real courage.",
    "Ah. {name}. Bold use of, whatever that is.",
    "Coming up, {name}'s masterpiece. I felt something. It may have been my eraser.",
    "This one's by {name}. It took under two minutes, and I believe it.",
    "Behold, an original {name}. There is only one like it in the whole world."
  ],
  blank: [
    "Next, {name}, with a blank page. Minimalism! No points, but very soothing.",
    "{name} has submitted nothing at all. It's still in my top five. Zero points."
  ],
  guess: [
    "So what is it? Pick on your phones!",
    "What on earth are we looking at? Choose now!",
    "One of these is the real prompt. Lock in your guess!",
    "Be honest, but be quick. What is it?"
  ],
  all: [
    "It was {answer}. Everybody got it! {name}, you can actually draw. I'm shaken.",
    "It was {answer}, and every single one of you knew. Take a bow, {name}."
  ],
  none: [
    "It was {answer}. Nobody got it. Not one. {name}, I loved it anyway.",
    "The answer was {answer}. Zero correct guesses. {name}, your art is ahead of its time. By centuries."
  ],
  some: [
    "It was {answer}! {count} of you saw it. The rest of you saw something else, and I'd love to know how.",
    "It was {answer}. That's {count} correct. {name}, I'd call that a qualified success.",
    "The answer: {answer}. {count} got it right. Points for them, and points for {name}."
  ],
  one: [
    "It was {answer}. Only {who} understood. {who} and {name} should start a club.",
    "It was {answer}, and only {who} got it. Great minds doodle alike."
  ],
  scores: [
    "Let's see the scores. {name} is in the lead. Everyone else, now is your moment.",
    "Here's where we stand. {name} is on top, and it's a long way down.",
    "The scoreboard says {name} is winning. I checked it twice, too."
  ],
  scoresTie: ["Let's see the scores. It's a tie at the top! I love a messy finish."],
  final: [
    "And that's the show! Your winner is {name}! Museums will not be calling, but we're all very impressed.",
    "It's all over! {name} wins Sketchy Crowd! Put that on your refrigerator."
  ],
  finalTie: ["It's all over, and it's a tie! {name} share the crown. It was not built for sharing."]
};

export function makeNarrator(random = Math.random) {
  const bags = {};
  return (key, vars = {}) => {
    if (!bags[key]?.length) bags[key] = shuffle([...LINES[key]], random);
    return bags[key].pop().replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  };
}

export function shuffle(a, random = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
