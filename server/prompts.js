// Each line is a family of look-alike prompts. One gets drawn; the wrong
// answers come from the same line, which is what makes them believable.
// Add your own: one line, at least 4 prompts, separated by "|".
const FAMILIES = `
a cat stuck in a tree|a squirrel hiding a pizza|a monkey stealing a hat|a bird building a nest|a koala taking a nap|a kid climbing for an apple
a snowman at the beach|a penguin on vacation|a melting ice cream cone|a polar bear in sunglasses|a lifeguard with a giant whistle|a sandcastle with a flag
a shark at the dentist|a crocodile brushing its teeth|a vampire flossing|a whale with braces|a dinosaur eating corn on the cob|a hippo yawning
a haunted toaster|a ghost making breakfast|an angry microwave|a robot chef|burnt pancakes|a blender with no lid
a giraffe in a tiny car|a clown car|a dog driving a bus|a horse in a limousine|a llama on a road trip|a giraffe in an elevator
an octopus juggling|a spider playing drums|a squid doing laundry|an octopus wearing eight shoes|a jellyfish disco|a spider knitting a sweater
a cow jumping over the moon|a cow meeting an alien|an astronaut walking a dog|a flying pig|an alien having a picnic|a spaceship at a drive-through
a superhero stuck in a door|a superhero doing dishes|a wizard who lost his hat|a knight on a skateboard|a king in his pajamas|a caped hamster
a chicken crossing the road|a duck directing traffic|a turkey running a marathon|an ostrich in a race|a goose chasing a mailman|a rooster with an alarm clock
a snail winning a race|a turtle on a skateboard|a sloth in a hurry|a turtle with a jetpack|a snail moving house|a tortoise delivering pizza
a sumo wrestler on a swing|a broken trampoline|a bear on a seesaw|an elephant on a bicycle|a hippo doing ballet|an elephant on a diving board
a mermaid at the pool|a fish out of water|a goldfish with a snorkel|a dolphin in a bathtub|a cat staring at a fishbowl|a scuba diver in the rain
a very smoky campfire|roasting marshmallows|a bear in a tent|a dragon lighting candles|a hot dog on a stick|a dragon with a cold
a bad haircut|a sheep at the barber|a lion having a bad hair day|a man with a very long beard|a wig blowing away|a poodle at the salon
a baby lifting weights|a grandma on a motorcycle|a baby in a business suit|a grandpa on a skateboard|a toddler conducting an orchestra|a grandma arm wrestling
a pirate with a parrot|a parrot with a tiny pirate|a pirate who lost his map|a pirate in a rubber duck boat|a treasure chest full of socks|a parrot at a microphone
a banana slipping on a person|a pineapple in sunglasses|a banana on the phone|a carrot running from a rabbit|a sad avocado|a watermelon in a swimsuit
a taco crying|a hamburger lifting weights|a slice of pizza surfing|a sandwich falling in love|a donut on a treadmill|a burrito in a sleeping bag
a mouse scaring an elephant|a mouse in a cheese house|an elephant hiding behind a tree|a mouse driving a cat|a cat afraid of a mouse|a mouse with a parachute
a robot falling in love|a robot walking a dog|a robot vacuum rebellion|a robot at a birthday party|a rusty robot in the rain|a robot blowing a kiss
a bee at the gym|a butterfly with a mustache|a mosquito at a buffet|a ladybug with an umbrella|a fly in a bowl of soup|a bee stuck in honey
a cactus getting a hug|a balloon near a cactus|a porcupine at a balloon party|a cactus in a cowboy hat|a hedgehog wearing a sweater|a scarecrow at a disco
a tornado of socks|a washing machine explosion|one lonely sock|a mountain of laundry|a clothesline in a storm|a sock puppet show
a frog on a pogo stick|a kangaroo with a backpack|a rabbit on a trampoline|a frog in a top hat|a kangaroo boxing|a grasshopper playing basketball
a caveman with a phone|a mummy running out of paper|a caveman inventing the wheel|a dinosaur making a bed|a mummy in the wind|a T. rex doing push-ups
a very tall sandwich|a wedding cake falling over|a tower of pancakes|a leaning tower of pizza|a waiter carrying too much|a giant stack of books
a monster under the bed|a kid with a flashlight|a monster afraid of a kid|counting sheep|a sheep counting people|a bed that is too small
a snake in a scarf|a snake tied in a knot|a worm in an apple|a snake swallowing a guitar|a worm wearing a bow tie|a snake charmer with a garden hose
a moose stuck in a doorway|a reindeer pulling a shopping cart|Santa stuck in a chimney|a deer wearing headlights|an elf on a coffee break|a moose with laundry on its antlers
a golfer in a sandstorm|a golf ball in a lake|a bowling ball in a china shop|a bull in a china shop|a tennis match with a frying pan|an archer who missed
a cloud having a bad day|lightning hitting an umbrella|raining cats and dogs|a rainbow with a missing color|an inside-out umbrella|the sun wearing a scarf
a panda at karate class|a ninja in a library|a ninja who tripped|a gorilla doing yoga|a raccoon burglar|a panda with a pillow
a phone at one percent|a tangled pair of headphones|a phone with tiny legs|a remote lost in the couch|a computer catching a cold|a selfie gone wrong
a museum of cheese|the Mona Lisa laughing|a statue feeding a pigeon|a painter painting himself|a statue with an itchy nose|a mouse at an art museum
a traffic jam of shopping carts|a runaway shopping cart|a car made of cheese|a car wash with no car|a bicycle built for five|a flat tire in the desert
a yeti eating a snow cone|a yeti building a snowman|a bear on skis|a penguin on a snowboard|a snowball fight|an igloo with a chimney
a dog walking a human|a dog reading the newspaper|a cat on a leash|a dog taking a photo|a dog chasing its tail|a dog burying a television
an orchestra of frogs|a pig playing the piano|a cat playing the violin|a one-man band|an opera singer breaking glass|a tuba full of birds
a lighthouse wearing a hat|a sinking rowboat|a message in a bottle|a desert island with one tree|a ship in a bottle|a seagull stealing french fries
a genie in a soda can|a unicorn at the vet|a fairy with a hammer|a troll under a bridge|a leprechaun losing his gold|a unicorn stuck in a fence
a magician sawing a table|a rabbit pulling a magician out of a hat|a magic trick gone wrong|a tightrope walker sneezing|a human cannonball|a clown with a pie
a camel at a water fountain|a camel with three humps|a pyramid made of cups|a sphinx with a cat toy|a camel in a hammock|a mirage of a swimming pool
`;

export const families = FAMILIES.trim().split('\n').map(l => l.split('|').map(s => s.trim()));
