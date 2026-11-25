// Each entry: [prompt with ______, true answer, ...4 unused legacy decoy slots]
const categories = [
  {
    id: 'movies', n: 'Movies & TV', d: 'Blockbusters, binge watches and behind-the-scenes chaos.',
    questions: [
      ['In Toy Story, Woody’s original pull-string catchphrase is “There’s a ______ in my boot!”', 'snake', 'scorpion', 'spider', 'frog', 'pebble'],
      ['The fictional metal that Captain America’s shield is made of is ______.', 'vibranium', 'adamantium', 'titanium', 'mithril', 'beskar'],
      ['In SpongeBob SquarePants, Squidward’s favorite musical instrument is the ______.', 'clarinet', 'oboe', 'flute', 'saxophone', 'trumpet'],
      ['In The Matrix, Neo is offered a choice between a red pill and a ______ pill.', 'blue', 'green', 'white', 'black', 'gold'],
      ['The snow-covered planet featured at the start of The Empire Strikes Back is ______.', 'Hoth', 'Endor', 'Mustafar', 'Naboo', 'Jakku'],
      ['In Ratatouille, Remy the rat secretly controls Linguini by pulling his ______.', 'hair', 'ears', 'collar', 'sleeves', 'eyebrows'],
      ['In Breaking Bad, Walter White’s alias in the drug trade is ______.', 'Heisenberg', 'Einstein', 'Schrödinger', 'Oppenheimer', 'Planck'],
      ['The talking donkey in Shrek is voiced by ______.', 'Eddie Murphy', 'Chris Rock', 'Kevin Hart', 'Martin Lawrence', 'Dave Chappelle'],
      ['In Pixar’s Up, Carl Fredricksen lifts his house using thousands of ______.', 'balloons', 'kites', 'drones', 'parachutes', 'gliders'],
      ['The fictional town where Stranger Things takes place is called ______.', 'Hawkins', 'Derry', 'Riverdale', 'Twin Peaks', 'Sunnydale'],
      ['In Spirited Away, Chihiro’s parents are transformed into ______ after eating enchanted food.', 'pigs', 'frogs', 'rats', 'geese', 'goats'],
      ['In The Office, Michael Scott famously burns his foot on a ______.', 'George Foreman grill', 'space heater', 'waffle iron', 'curling iron', 'toaster oven']
    ]
  },
  {
    id: 'games', n: 'Video Games', d: 'From Mario Kart to Minecraft.',
    questions: [
      ['In Minecraft, a Creeper becomes a Charged Creeper when struck by ______.', 'lightning', 'fireworks', 'trident magic', 'lava', 'sunlight'],
      ['In Portal, the rogue AI promises players a reward of ______.', 'cake', 'freedom', 'diamonds', 'pizza', 'gold'],
      ['In Super Mario Bros., touching a Fire Flower gives Mario the ability to throw ______.', 'fireballs', 'sparks', 'boomerangs', 'hammers', 'stars'],
      ['The giant bird-like mount that Mario famously rides and sacrifices over pits is ______.', 'Yoshi', 'Toad', 'Birdo', 'Koopa', 'Shy Guy'],
      ['In The Sims, the gibberish language spoken by all characters is called ______.', 'Simlish', 'Simspeak', 'Blabber', 'Plumbob', 'Gibber'],
      ['In Halo, the supersoldier protagonist is commonly known as ______.', 'Master Chief', 'Commander Shepard', 'Captain Price', 'Doom Slayer', 'Solid Snake'],
      ['In Elden Ring, players rest at glowing golden checkpoints called Sites of ______.', 'Grace', 'Light', 'Ember', 'Faith', 'Ash'],
      ['In Grand Theft Auto: San Andreas, CJ’s famous opening line is “Ah shit, here we ______ again.”', 'go', 'ride', 'roll', 'run', 'start'],
      ['In Stardew Valley, the greedy megacorporation competing with Pierre’s store is ______.', 'JojaMart', 'MegaMart', 'StarCorp', 'ValleyMart', 'Pelican Co.'],
      ['In Undertale, the lazy skeleton brother who loves bad puns is named ______.', 'Sans', 'Papyrus', 'Gaster', 'Asgore', 'Metaton'],
      ['In Street Fighter, Ryu’s signature blue fireball attack is called the ______.', 'Hadouken', 'Shoryuken', 'Sonic Boom', 'Yoga Fire', 'Psycho Crusher'],
      ['In Chess, the only piece that can jump over other pieces is the ______.', 'knight', 'bishop', 'rook', 'queen', 'king']
    ]
  },
  {
    id: 'music', n: 'Music', d: 'Big hits, famous performers and weird music facts.',
    questions: [
      ['The guitar hero who famously played the Star-Spangled Banner at Woodstock was ______.', 'Jimi Hendrix', 'Eric Clapton', 'Jimmy Page', 'Carlos Santana', 'Chuck Berry'],
      ['In Bohemian Rhapsody, Freddie Mercury sings “Scaramouche, Scaramouche, will you do the ______?”', 'Fandango', 'Tango', 'Mambo', 'Salsa', 'Cha-cha'],
      ['K-pop superstars BTS first debuted under the South Korean label ______.', 'Big Hit', 'SM', 'YG', 'JYP', 'Cube'],
      ['The metal band Metallica named their fifth studio album officially “Metallica”, though fans call it The ______ Album.', 'Black', 'Dark', 'Shadow', 'Iron', 'Midnight'],
      ['Daft Punk almost always perform in public wearing futuristic ______.', 'helmets', 'visors', 'hoods', 'goggles', 'capes'],
      ['The country icon who recorded a famous live album inside Folsom Prison is ______.', 'Johnny Cash', 'Willie Nelson', 'Dolly Parton', 'Merle Haggard', 'Hank Williams'],
      ['Before “Old Town Road” exploded, Lil Nas X bought the beat online for ______ dollars.', '30', '5', '100', '250', '50'],
      ['Lady Gaga stunned the 2010 MTV VMAs by wearing a dress made entirely of raw ______.', 'meat', 'silk', 'paper', 'plastic', 'feathers'],
      ['The classical composer who wrote his Ninth Symphony while almost completely deaf was ______.', 'Beethoven', 'Mozart', 'Bach', 'Chopin', 'Vivaldi'],
      ['Jazz icon Kenny G rose to fame playing the soprano ______.', 'saxophone', 'trumpet', 'trombone', 'cello', 'harp'],
      ['In 2014, U2 accidentally annoyed millions of iPhone users by auto-downloading their album into ______.', 'iTunes', 'Spotify', 'SoundCloud', 'YouTube', 'Pandora'],
      ['The hip-hop producer behind the signature tag “If Young Metro don’t trust you…” is ______.', 'Metro Boomin', 'Mustard', 'Timbaland', 'Pharrell', 'Mike WiLL']
    ]
  },
  {
    id: 'food', n: 'Food & Drink', d: 'Snack-aisle staples, favorite dishes and food that lies to you.',
    questions: [
      ['Tiramisu is an Italian dessert whose name literally translates to “______ me up.”', 'pick', 'wake', 'lift', 'cheer', 'perk'],
      ['Wasabi served in most cheap sushi restaurants is actually dyed ______.', 'horseradish', 'radish', 'turnip', 'ginger', 'parsnip'],
      ['The tiny holes poked into saltine crackers to keep them from puffing up are called ______ holes.', 'docker', 'steam', 'vent', 'pin', 'air'],
      ['Worcestershire sauce gets its deep savory umami punch from fermented ______.', 'anchovies', 'soybeans', 'mushrooms', 'seaweed', 'oysters'],
      ['Honeybees make honey by regurgitating and fanning flower ______.', 'nectar', 'pollen', 'dew', 'sap', 'juice'],
      ['Peanuts aren’t true nuts—botanically, they grow underground as ______.', 'legumes', 'tubers', 'roots', 'seeds', 'bulbs'],
      ['White chocolate contains cocoa butter, sugar, and milk, but zero cocoa ______.', 'solids', 'oil', 'syrup', 'cream', 'shell'],
      ['Bubble tea’s chewy black pearls are traditionally made from ______ starch.', 'cassava', 'potato', 'corn', 'rice', 'wheat'],
      ['The expensive cheese famous for being made from buffalo milk in Italy is ______.', 'mozzarella', 'parmesan', 'ricotta', 'gorgonzola', 'provolone'],
      ['In Japan, square watermelons are grown inside ______ molds so they stack easily.', 'glass', 'metal', 'wooden', 'plastic', 'ceramic'],
      ['Ketchup was originally sold in the 1830s as a ______.', 'medicine', 'paint', 'soup', 'shoe polish', 'perfume'],
      ['The spice nutmeg comes from the same fruit that also produces the spice ______.', 'mace', 'clove', 'allspice', 'cardamom', 'cinnamon']
    ]
  },
  {
    id: 'sports', n: 'Sports', d: 'Famous games, trophies and sporting traditions.',
    questions: [
      ['In curling, teammates sweep the ice furiously in front of the stone using ______.', 'brooms', 'mops', 'brushes', 'scrapers', 'towels'],
      ['In ice hockey, scoring three goals in a single game is called a ______.', 'hat trick', 'triple', 'home run', 'grand slam', 'power play'],
      ['The Olympic marathon distance was standardized in 1908 so the race could finish in front of the British ______.', 'royal box', 'parliament', 'clock tower', 'cathedral', 'train station'],
      ['In bowling, knocking down all ten pins with two balls on the same frame is a ______.', 'spare', 'strike', 'split', 'turkey', 'gutter'],
      ['The green jacket awarded each spring is the prize for winning the ______ golf tournament.', 'Masters', 'US Open', 'Ryder Cup', 'PGA', 'Open'],
      ['Sumo wrestlers throw handfuls of ______ into the ring before a match to purify it.', 'salt', 'rice', 'sand', 'water', 'petals'],
      ['In Formula 1, a checkered flag waved at the end of the race signals the ______.', 'finish', 'pit stop', 'rain delay', 'safety car', 'last lap'],
      ['Wimbledon players are required by strict dress code to wear almost entirely ______.', 'white', 'navy', 'green', 'cream', 'black'],
      ['In soccer, kicking the ball directly into the net from a corner is nicknamed an ______ goal.', 'Olympic', 'impossible', 'rainbow', 'phantom', 'banana'],
      ['The original NBA basketballs were actually ______ until bright orange ones were introduced in the 1950s.', 'brown', 'black', 'tan', 'white', 'red'],
      ['In boxing, a fighter knocked down gets until the referee counts to ______ to stand back up.', 'ten', 'five', 'eight', 'twelve', 'fifteen'],
      ['Tour de France riders who finish in last place are humorously awarded the “lanterne ______” nickname.', 'rouge', 'noire', 'verte', 'blanche', 'bleue']
    ]
  },
  {
    id: 'nature', n: 'Animals & Space', d: 'Weird wildlife and familiar planets.',
    questions: [
      ['Sea otters hold ______ while sleeping so they don’t drift apart in the current.', 'hands', 'kelp', 'tails', 'rocks', 'shells'],
      ['An octopus has three hearts and blood that is naturally ______ in color.', 'blue', 'green', 'purple', 'clear', 'orange'],
      ['Wombats are famous in Australia for producing cube-shaped ______.', 'poop', 'nests', 'burrows', 'eggs', 'tracks'],
      ['The planet in our solar system that spins sideways on its axis like a rolling ball is ______.', 'Uranus', 'Neptune', 'Saturn', 'Venus', 'Mars'],
      ['A honeybee communicates the direction of flowers to its hive by performing a ______.', 'dance', 'hum', 'buzz', 'headbutt', 'spin'],
      ['A single day on Venus lasts longer than an entire Venusian ______.', 'year', 'month', 'week', 'season', 'eclipse'],
      ['Male seahorses are unusual in the animal kingdom because they are the ones who ______.', 'give birth', 'build reefs', 'hibernate', 'molt', 'sing'],
      ['Saturn’s rings are made mostly of billions of chunks of ______ and rock.', 'ice', 'gold', 'salt', 'glass', 'iron'],
      ['Koalas have fingerprints so similar to humans that they have confused ______ investigators.', 'crime scene', 'zoo', 'patent', 'museum', 'customs'],
      ['The brightest star in Earth’s night sky (other than the Sun) is ______.', 'Sirius', 'Polaris', 'Betelgeuse', 'Vega', 'Rigel'],
      ['Crows are clever enough to recognize and hold grudges against specific human ______.', 'faces', 'shoes', 'dogs', 'cars', 'hats'],
      ['Jupiter’s moon Io is covered in hundreds of active ______.', 'volcanoes', 'glaciers', 'oceans', 'forests', 'geysers']
    ]
  },
  {
    id: 'taboo', n: 'Taboo & Awkward', d: 'Embarrassing, gross and things nobody admits to.',
    questions: [
      ['Doctors call the medical condition of having excessively sweaty palms and feet ______.', 'hyperhidrosis', 'palmosis', 'dripitis', 'sweatemia', 'clammygia'],
      ['The loud stomach rumble you hear when you’re hungry is scientifically called ______.', 'borborygmus', 'gastronoise', 'tummyquake', 'digestion', 'rumblitis'],
      ['In medieval Europe, people wiped their teeth using rags dipped in ______.', 'ash', 'butter', 'vinegar', 'clay', 'honey'],
      ['The awkward phenomenon where both people step the same way to pass in a hallway is sometimes called the ______ dance.', 'sidewalk', 'hallway', 'mirror', 'polka', 'shuffling'],
      ['Before toilet paper existed, wealthy ancient Romans cleaned themselves with a sponge on a ______.', 'stick', 'spoon', 'rope', 'ring', 'brush'],
      ['In Finland, there is an annual world championship dedicated to throwing ______.', 'mobile phones', 'boots', 'pillows', 'frying pans', 'pancakes'],
      ['The brain freeze you get from eating ice cream too fast happens because blood vessels in your ______ tighten rapidly.', 'palate', 'throat', 'nose', 'ears', 'gums'],
      ['Earwax is actually a sticky mix of dead skin cells and secretions from ______ glands.', 'sweat', 'tear', 'saliva', 'oil', 'lymph'],
      ['In South Korea, giving someone a gift of ______ is considered bad luck because it implies they’ll walk away.', 'shoes', 'gloves', 'socks', 'hats', 'belts'],
      ['Your fingernails grow faster on your ______ hand than on your other hand.', 'dominant', 'left', 'right', 'warmer', 'smaller'],
      ['The distinct smell in pee after eating asparagus comes from your body breaking down ______ acid.', 'asparagusic', 'citric', 'uric', 'folic', 'lactic'],
      ['Some people sneeze uncontrollably when stepping into bright ______.', 'sunlight', 'wind', 'snow', 'fog', 'rain']
    ]
  },
  {
    id: 'history', n: 'History’s Messy Bits', d: 'Scandals, disasters and the past being weirder than you think.',
    questions: [
      ['In 1967, Sweden switched overnight from driving on the left side of the road to the ______.', 'right', 'middle', 'shoulder', 'sidewalk', 'cobbles'],
      ['Ancient Egyptians shaved off their ______ as a sign of mourning when their pet cat died.', 'eyebrows', 'beards', 'sideburns', 'eyelashes', 'heads'],
      ['Julius Caesar was once kidnapped by pirates and demanded they raise his ______.', 'ransom', 'boat', 'flag', 'wine', 'dinner'],
      ['In 17th-century London, coffeehouses were briefly nicknamed “______ universities” because admission cost one coin.', 'penny', 'bitter', 'roasted', 'noisy', 'bean'],
      ['Before alarm clocks were affordable, people in industrial Britain paid “knocker-uppers” to tap on windows with long ______.', 'poles', 'hammers', 'bells', 'spoons', 'brushes'],
      ['Alexander the Great reportedly conquered most of the known world while riding a beloved horse named ______.', 'Bucephalus', 'Pegasus', 'Shadowfax', 'Rocinante', 'Marengo'],
      ['In the 18th century, wealthy Europeans paid hermits to live in their ______ as living garden ornaments.', 'gardens', 'attics', 'cellars', 'barns', 'chapels'],
      ['Before the invention of rubber erasers in 1770, artists rubbed out pencil marks using balls of ______.', 'bread', 'wax', 'clay', 'wool', 'cheese'],
      ['During Prohibition, US winemakers sold grape bricks with a warning NOT to dissolve them in water and leave them in a ______ for 20 days.', 'cupboard', 'barrel', 'bathtub', 'fridge', 'garage'],
      ['The Titanic’s distress flares were ignored by a nearby ship whose crew thought they were ______.', 'fireworks', 'stars', 'lightning', 'signals', 'lanterns'],
      ['King Tutankhamun’s tomb was found to contain a dagger forged from ______ iron.', 'meteorite', 'volcanic', 'river', 'bog', 'copper'],
      ['In 1911, the Mona Lisa was stolen from the Louvre by an Italian handyman who hid it under his ______.', 'coat', 'ladder', 'apron', 'hat', 'toolbag']
    ]
  },
  {
    id: 'controversial', n: 'Hot Takes & Controversial', d: 'Debates, myths and facts that start arguments.',
    questions: [
      ['The plastic tip at the end of your shoelace is officially called an ______.', 'aglet', 'ferrule', 'tippet', 'caplet', 'eyelets'],
      ['Technically, Oxford University is older than the ______ Empire.', 'Aztec', 'Roman', 'Ottoman', 'Persian', 'Byzantine'],
      ['Barbie’s full canonical name is Barbara Millicent ______.', 'Roberts', 'Kennington', 'Malibu', 'Dreamer', 'Williams'],
      ['The hashtag symbol (#) was originally used in printing and phone keypads under the name ______.', 'octothorpe', 'gridmark', 'crossbar', 'sharpie', 'tic-tac'],
      ['A tomato is botanically a fruit, though the US Supreme Court once legally ruled it a ______ for tax purposes.', 'vegetable', 'spice', 'berry', 'grain', 'herb'],
      ['Vending machines statistically kill more people each year than ______.', 'sharks', 'lightning', 'snakes', 'bees', 'bears'],
      ['The inventor of the Frisbee was cremated after death and turned into a ______.', 'Frisbee', 'trophy', 'coaster', 'clock', 'statue'],
      ['Chainsaws were originally invented in the 1780s to assist doctors with ______.', 'childbirth', 'logging', 'ice cutting', 'amputations', 'masonry'],
      ['Bubble wrap was originally invented in 1957 as a textured type of ______.', 'wallpaper', 'carpet', 'roofing', 'bedding', 'curtain'],
      ['The state of Alaska stretches further west AND further ______ than any other US state.', 'east', 'south', 'inland', 'high', 'wide'],
      ['Play-Doh was first manufactured in the 1930s as a cleaner for ______.', 'wallpaper', 'shoes', 'typewriters', 'chalkboards', 'windows'],
      ['Scotland’s official national animal is the ______.', 'unicorn', 'stag', 'puffin', 'badger', 'otter']
    ]
  },
  {
    id: 'hitler', n: 'Dark History', d: 'Bizarre and unsettling facts about notorious dictators.',
    questions: [
      ['Adolf Hitler’s favorite sweet snack was reportedly chocolate ______.', 'cake', 'fudge', 'almonds', 'wafers', 'eclairs'],
      ['In 1939, British intelligence briefly considered slipping ______ into Hitler’s food to soften his personality.', 'estrogen', 'sedatives', 'sugar', 'caffeine', 'vinegar'],
      ['Hitler was famously terrified of visiting the ______ and once refused an inspection over a toothache.', 'dentist', 'barber', 'tailor', 'eye doctor', 'ocean'],
      ['Before World War II, Coca-Cola’s German branch invented ______ when wartime trade cut off cola syrup.', 'Fanta', 'Sprite', 'Mezzo Mix', 'Lift', 'Apfelschorle'],
      ['Joseph Stalin had a bizarre habit of watching American ______ movies late into the night at the Kremlin.', 'cowboy', 'horror', 'silent', 'musical', 'cartoon'],
      ['Benito Mussolini was once kicked out of school as a boy for stabbing a classmate with a ______.', 'penknife', 'fork', 'compass', 'pencil', 'ruler'],
      ['When Hitler visited Paris in 1940, French workers cut the elevator cables on the ______ so he’d have to take the stairs.', 'Eiffel Tower', 'Louvre', 'Arc de Triomphe', 'Opéra', 'Notre-Dame'],
      ['Napoleon Bonaparte’s doctors noted he was terrified of ______—or at least intensely disliked them.', 'cats', 'mice', 'spiders', 'pigeons', 'frogs'],
      ['North Korea’s Kim Jong-il claimed he invented the ______ and called it “double bread with meat.”', 'hamburger', 'hot dog', 'taco', 'sandwich', 'burrito'],
      ['Roman Emperor Nero once competed in the Olympic Games and won even though he fell out of his ______.', 'chariot', 'boat', 'saddle', 'stage', 'armor'],
      ['Henry VIII hired a royal servant called the Groom of the Stool whose job was to attend him on the ______.', 'toilet', 'throne', 'hunting horse', 'banquet', 'ship'],
      ['During WWII, the Allies built fake inflatable ______ out of rubber to fool German spy planes.', 'tanks', 'submarines', 'bridges', 'trains', 'castles']
    ]
  },
  {
    id: 'memes', n: 'Memes', d: 'The internet’s greatest hits, explained.',
    questions: [
      ['The “Dogecoin” cryptocurrency was originally created in 2013 as a ______ based on a Shiba Inu meme.', 'joke', 'school project', 'hack', 'video game', 'lottery'],
      ['In the “Woman Yelling at a Cat” meme, the white cat sitting at the dinner table is named ______.', 'Smudge', 'Snowball', 'Mochi', 'Biscuit', 'Waffles'],
      ['The “Cheems” Shiba Inu meme became famous for adding the letter ______ to words like “cheeseburger.”', 'm', 'w', 'z', 'k', 'b'],
      ['The “Nyan Cat” flying through space leaves behind a trail of ______.', 'rainbows', 'stars', 'glitter', 'lasers', 'sparkles'],
      ['The “Chad” in Virgin vs. Chad memes was originally drawn in MS Paint wearing a bright ______ shirt.', 'green', 'red', 'blue', 'yellow', 'pink'],
      ['In the “Stonks” meme, the surreal mannequin stands in front of a ______ market chart.', 'stock', 'crypto', 'weather', 'pizza', 'grades'],
      ['The “Keyboard Cat” video originally filmed in 1984 featured a cat named ______ wearing a blue shirt.', 'Fatso', 'Bongo', 'Felix', 'Milo', 'Oscar'],
      ['The “Trade Offer” TikTok meme features a man in a suit proposing: “I receive ______, you receive…”', 'nothing', 'everything', 'money', 'respect', 'chaos'],
      ['The “Pepe the Frog” character first appeared in a 2005 indie comic called Boy’s ______.', 'Club', 'Life', 'World', 'House', 'Room'],
      ['The “Spider-Man Pointing” meme comes from a classic 1967 cartoon episode where a villain disguises himself as ______.', 'Spider-Man', 'J. Jonah Jameson', 'Green Goblin', 'Doctor Octopus', 'Aunt May'],
      ['The “Coffin Dance” meme features upbeat pallbearers performing in the West African country of ______.', 'Ghana', 'Nigeria', 'Kenya', 'Senegal', 'Cameroon'],
      ['The “Change My Mind” meme started when a podcaster set up a folding table on a college ______.', 'campus', 'beach', 'stadium', 'parking lot', 'rooftop']
    ]
  },
  {
    id: 'unbelievable', n: 'Feels Wrong But True', d: 'Unbelievable things that actually happened.',
    questions: [
      ['In 1997, Pepsi ran a promotion in the Philippines that accidentally printed too many winning numbers for a ______.', 'cash prize', 'car', 'house', 'vacation', 'jet'],
      ['A pigeon named Cher Ami won a French war medal in WWI after delivering a message despite losing a ______.', 'leg', 'wing', 'beak', 'tail', 'feather'],
      ['In 2007, a man in Sweden accidentally got stuck inside an IKEA ______ display overnight.', 'wardrobe', 'kitchen', 'sofa', 'bathroom', 'bed'],
      ['Nintendo was founded in 1889 in Kyoto originally as a company making ______.', 'playing cards', 'toys', 'tea', 'clocks', 'umbrellas'],
      ['In 1974, a pilot landed a small plane on a street in Manhattan on a ______.', 'bar bet', 'dare', 'emergency', 'film stunt', 'map error'],
      ['Oxford comma aside, a US dairy company lost a five-million-dollar lawsuit over a missing ______ in state law.', 'comma', 'period', 'hyphen', 'word', 'quote'],
      ['A cat named Stubbs served for twenty years as the honorary ______ of Talkeetna, Alaska.', 'mayor', 'sheriff', 'postmaster', 'judge', 'mascot'],
      ['In 1995, a bank robber smeared ______ juice on his face believing it would make him invisible to security cameras.', 'lemon', 'onion', 'garlic', 'lime', 'apple'],
      ['NASA once accidentally taped over the original high-quality video recordings of the ______ landing.', 'Apollo 11', 'Mars rover', 'Space Shuttle', 'Skylab', 'Voyager'],
      ['In 2016, a British research vessel poll voted to name a polar ship “______ McBoatface.”', 'Boaty', 'Floaty', 'Shippy', 'Splashy', 'Icy'],
      ['In 1980, runner Rosie Ruiz famously cheated in the Boston Marathon by taking the ______.', 'subway', 'taxi', 'bus', 'bicycle', 'ferry'],
      ['In 1999, NASA lost a Mars orbiter because one engineering team used metric units and the other used ______.', 'imperial', 'nautical', 'binary', 'hex', 'astronomical']
    ]
  }
];

module.exports = categories;
