// Each question: [prompt with ______, the true answer]. Players invent the lies.
const categories = [
  {
    id: 'movies', n: 'Movies & TV', d: 'Blockbusters, binge watches and behind-the-scenes chaos.',
    questions: [
      ['In Toy Story, Woody’s original pull-string catchphrase is “There’s a ______ in my boot!”', 'snake'],
      ['The fictional metal that Captain America’s shield is made of is ______.', 'vibranium'],
      ['In SpongeBob SquarePants, Squidward’s favorite musical instrument is the ______.', 'clarinet'],
      ['In The Matrix, Neo is offered a choice between a red pill and a ______ pill.', 'blue'],
      ['The snow-covered planet featured at the start of The Empire Strikes Back is ______.', 'Hoth'],
      ['In Ratatouille, Remy the rat secretly controls Linguini by pulling his ______.', 'hair'],
      ['In Breaking Bad, Walter White’s alias in the drug trade is ______.', 'Heisenberg'],
      ['The talking donkey in Shrek is voiced by ______.', 'Eddie Murphy'],
      ['In Pixar’s Up, Carl Fredricksen lifts his house using thousands of ______.', 'balloons'],
      ['The fictional town where Stranger Things takes place is called ______.', 'Hawkins'],
      ['In Spirited Away, Chihiro’s parents are transformed into ______ after eating enchanted food.', 'pigs'],
      ['In The Office, Michael Scott famously burns his foot on a ______.', 'George Foreman grill'],
    ]
  },
  {
    id: 'games', n: 'Video Games', d: 'From Mario Kart to Minecraft.',
    questions: [
      ['In Minecraft, a Creeper becomes a Charged Creeper when struck by ______.', 'lightning'],
      ['In Portal, the rogue AI promises players a reward of ______.', 'cake'],
      ['In Super Mario Bros., touching a Fire Flower gives Mario the ability to throw ______.', 'fireballs'],
      ['The giant bird-like mount that Mario famously rides and sacrifices over pits is ______.', 'Yoshi'],
      ['In The Sims, the gibberish language spoken by all characters is called ______.', 'Simlish'],
      ['In Halo, the supersoldier protagonist is commonly known as ______.', 'Master Chief'],
      ['In Elden Ring, players rest at glowing golden checkpoints called Sites of ______.', 'Grace'],
      ['In Grand Theft Auto: San Andreas, CJ’s famous opening line is “Ah shit, here we ______ again.”', 'go'],
      ['In Stardew Valley, the greedy megacorporation competing with Pierre’s store is ______.', 'JojaMart'],
      ['In Undertale, the lazy skeleton brother who loves bad puns is named ______.', 'Sans'],
      ['In Street Fighter, Ryu’s signature blue fireball attack is called the ______.', 'Hadouken'],
      ['In Chess, the only piece that can jump over other pieces is the ______.', 'knight'],
    ]
  },
  {
    id: 'music', n: 'Music', d: 'Big hits, famous performers and weird music facts.',
    questions: [
      ['The guitar hero who famously played the Star-Spangled Banner at Woodstock was ______.', 'Jimi Hendrix'],
      ['In Bohemian Rhapsody, Freddie Mercury sings “Scaramouche, Scaramouche, will you do the ______?”', 'Fandango'],
      ['K-pop superstars BTS first debuted under the South Korean label ______.', 'Big Hit'],
      ['The metal band Metallica named their fifth studio album officially “Metallica”, though fans call it The ______ Album.', 'Black'],
      ['Daft Punk almost always perform in public wearing futuristic ______.', 'helmets'],
      ['The country icon who recorded a famous live album inside Folsom Prison is ______.', 'Johnny Cash'],
      ['Before “Old Town Road” exploded, Lil Nas X bought the beat online for ______ dollars.', '30'],
      ['Lady Gaga stunned the 2010 MTV VMAs by wearing a dress made entirely of raw ______.', 'meat'],
      ['The classical composer who wrote his Ninth Symphony while almost completely deaf was ______.', 'Beethoven'],
      ['Jazz icon Kenny G rose to fame playing the soprano ______.', 'saxophone'],
      ['In 2014, U2 accidentally annoyed millions of iPhone users by auto-downloading their album into ______.', 'iTunes'],
      ['The hip-hop producer behind the signature tag “If Young Metro don’t trust you…” is ______.', 'Metro Boomin'],
    ]
  },
  {
    id: 'food', n: 'Food & Drink', d: 'Snack-aisle staples, favorite dishes and food that lies to you.',
    questions: [
      ['Tiramisu is an Italian dessert whose name literally translates to “______ me up.”', 'pick'],
      ['Wasabi served in most cheap sushi restaurants is actually dyed ______.', 'horseradish'],
      ['The tiny holes poked into saltine crackers to keep them from puffing up are called ______ holes.', 'docker'],
      ['Worcestershire sauce gets its deep savory umami punch from fermented ______.', 'anchovies'],
      ['Honeybees make honey by regurgitating and fanning flower ______.', 'nectar'],
      ['Peanuts aren’t true nuts—botanically, they grow underground as ______.', 'legumes'],
      ['White chocolate contains cocoa butter, sugar, and milk, but zero cocoa ______.', 'solids'],
      ['Bubble tea’s chewy black pearls are traditionally made from ______ starch.', 'cassava'],
      ['The expensive cheese famous for being made from buffalo milk in Italy is ______.', 'mozzarella'],
      ['In Japan, square watermelons are grown inside ______ molds so they stack easily.', 'glass'],
      ['Ketchup was originally sold in the 1830s as a ______.', 'medicine'],
      ['The spice nutmeg comes from the same fruit that also produces the spice ______.', 'mace'],
    ]
  },
  {
    id: 'sports', n: 'Sports', d: 'Famous games, trophies and sporting traditions.',
    questions: [
      ['In curling, teammates sweep the ice furiously in front of the stone using ______.', 'brooms'],
      ['In ice hockey, scoring three goals in a single game is called a ______.', 'hat trick'],
      ['The Olympic marathon distance was standardized in 1908 so the race could finish in front of the British ______.', 'royal box'],
      ['In bowling, knocking down all ten pins with two balls on the same frame is a ______.', 'spare'],
      ['The green jacket awarded each spring is the prize for winning the ______ golf tournament.', 'Masters'],
      ['Sumo wrestlers throw handfuls of ______ into the ring before a match to purify it.', 'salt'],
      ['In Formula 1, a checkered flag waved at the end of the race signals the ______.', 'finish'],
      ['Wimbledon players are required by strict dress code to wear almost entirely ______.', 'white'],
      ['In soccer, kicking the ball directly into the net from a corner is nicknamed an ______ goal.', 'Olympic'],
      ['The original NBA basketballs were actually ______ until bright orange ones were introduced in the 1950s.', 'brown'],
      ['In boxing, a fighter knocked down gets until the referee counts to ______ to stand back up.', 'ten'],
      ['Tour de France riders who finish in last place are humorously awarded the “lanterne ______” nickname.', 'rouge'],
    ]
  },
  {
    id: 'nature', n: 'Animals & Space', d: 'Weird wildlife and familiar planets.',
    questions: [
      ['Sea otters hold ______ while sleeping so they don’t drift apart in the current.', 'hands'],
      ['An octopus has three hearts and blood that is naturally ______ in color.', 'blue'],
      ['Wombats are famous in Australia for producing cube-shaped ______.', 'poop'],
      ['The planet in our solar system that spins sideways on its axis like a rolling ball is ______.', 'Uranus'],
      ['A honeybee communicates the direction of flowers to its hive by performing a ______.', 'dance'],
      ['A single day on Venus lasts longer than an entire Venusian ______.', 'year'],
      ['Male seahorses are unusual in the animal kingdom because they are the ones who ______.', 'give birth'],
      ['Saturn’s rings are made mostly of billions of chunks of ______ and rock.', 'ice'],
      ['Koalas have fingerprints so similar to humans that they have confused ______ investigators.', 'crime scene'],
      ['The brightest star in Earth’s night sky (other than the Sun) is ______.', 'Sirius'],
      ['Crows are clever enough to recognize and hold grudges against specific human ______.', 'faces'],
      ['Jupiter’s moon Io is covered in hundreds of active ______.', 'volcanoes'],
    ]
  },
  {
    id: 'taboo', n: 'Taboo & Awkward', d: 'Embarrassing, gross and things nobody admits to.',
    questions: [
      ['Doctors call the medical condition of having excessively sweaty palms and feet ______.', 'hyperhidrosis'],
      ['The loud stomach rumble you hear when you’re hungry is scientifically called ______.', 'borborygmus'],
      ['In medieval Europe, people wiped their teeth using rags dipped in ______.', 'ash'],
      ['The awkward phenomenon where both people step the same way to pass in a hallway is sometimes called the ______ dance.', 'sidewalk'],
      ['Before toilet paper existed, wealthy ancient Romans cleaned themselves with a sponge on a ______.', 'stick'],
      ['In Finland, there is an annual world championship dedicated to throwing ______.', 'mobile phones'],
      ['The brain freeze you get from eating ice cream too fast happens because blood vessels in your ______ tighten rapidly.', 'palate'],
      ['Earwax is actually a sticky mix of dead skin cells and secretions from ______ glands.', 'sweat'],
      ['In South Korea, giving someone a gift of ______ is considered bad luck because it implies they’ll walk away.', 'shoes'],
      ['Your fingernails grow faster on your ______ hand than on your other hand.', 'dominant'],
      ['The distinct smell in pee after eating asparagus comes from your body breaking down ______ acid.', 'asparagusic'],
      ['Some people sneeze uncontrollably when stepping into bright ______.', 'sunlight'],
    ]
  },
  {
    id: 'history', n: 'History’s Messy Bits', d: 'Scandals, disasters and the past being weirder than you think.',
    questions: [
      ['In 1967, Sweden switched overnight from driving on the left side of the road to the ______.', 'right'],
      ['Ancient Egyptians shaved off their ______ as a sign of mourning when their pet cat died.', 'eyebrows'],
      ['Julius Caesar was once kidnapped by pirates and demanded they raise his ______.', 'ransom'],
      ['In 17th-century London, coffeehouses were briefly nicknamed “______ universities” because admission cost one coin.', 'penny'],
      ['Before alarm clocks were affordable, people in industrial Britain paid “knocker-uppers” to tap on windows with long ______.', 'poles'],
      ['Alexander the Great reportedly conquered most of the known world while riding a beloved horse named ______.', 'Bucephalus'],
      ['In the 18th century, wealthy Europeans paid hermits to live in their ______ as living garden ornaments.', 'gardens'],
      ['Before the invention of rubber erasers in 1770, artists rubbed out pencil marks using balls of ______.', 'bread'],
      ['During Prohibition, US winemakers sold grape bricks with a warning NOT to dissolve them in water and leave them in a ______ for 20 days.', 'cupboard'],
      ['The Titanic’s distress flares were ignored by a nearby ship whose crew thought they were ______.', 'fireworks'],
      ['King Tutankhamun’s tomb was found to contain a dagger forged from ______ iron.', 'meteorite'],
      ['In 1911, the Mona Lisa was stolen from the Louvre by an Italian handyman who hid it under his ______.', 'coat'],
    ]
  },
  {
    id: 'controversial', n: 'Hot Takes & Controversial', d: 'Debates, myths and facts that start arguments.',
    questions: [
      ['The plastic tip at the end of your shoelace is officially called an ______.', 'aglet'],
      ['Technically, Oxford University is older than the ______ Empire.', 'Aztec'],
      ['Barbie’s full canonical name is Barbara Millicent ______.', 'Roberts'],
      ['The hashtag symbol (#) was originally used in printing and phone keypads under the name ______.', 'octothorpe'],
      ['A tomato is botanically a fruit, though the US Supreme Court once legally ruled it a ______ for tax purposes.', 'vegetable'],
      ['Vending machines statistically kill more people each year than ______.', 'sharks'],
      ['The inventor of the Frisbee was cremated after death and turned into a ______.', 'Frisbee'],
      ['Chainsaws were originally invented in the 1780s to assist doctors with ______.', 'childbirth'],
      ['Bubble wrap was originally invented in 1957 as a textured type of ______.', 'wallpaper'],
      ['The state of Alaska stretches further west AND further ______ than any other US state.', 'east'],
      ['Play-Doh was first manufactured in the 1930s as a cleaner for ______.', 'wallpaper'],
      ['Scotland’s official national animal is the ______.', 'unicorn'],
    ]
  },
  {
    id: 'dark-history', n: 'Dark History', d: 'Bizarre and unsettling facts about notorious dictators.',
    questions: [
      ['Adolf Hitler’s favorite sweet snack was reportedly chocolate ______.', 'cake'],
      ['In 1939, British intelligence briefly considered slipping ______ into Hitler’s food to soften his personality.', 'estrogen'],
      ['Hitler was famously terrified of visiting the ______ and once refused an inspection over a toothache.', 'dentist'],
      ['Before World War II, Coca-Cola’s German branch invented ______ when wartime trade cut off cola syrup.', 'Fanta'],
      ['Joseph Stalin had a bizarre habit of watching American ______ movies late into the night at the Kremlin.', 'cowboy'],
      ['Benito Mussolini was once kicked out of school as a boy for stabbing a classmate with a ______.', 'penknife'],
      ['When Hitler visited Paris in 1940, French workers cut the elevator cables on the ______ so he’d have to take the stairs.', 'Eiffel Tower'],
      ['Napoleon Bonaparte’s doctors noted he was terrified of ______—or at least intensely disliked them.', 'cats'],
      ['North Korea’s Kim Jong-il claimed he invented the ______ and called it “double bread with meat.”', 'hamburger'],
      ['Roman Emperor Nero once competed in the Olympic Games and won even though he fell out of his ______.', 'chariot'],
      ['Henry VIII hired a royal servant called the Groom of the Stool whose job was to attend him on the ______.', 'toilet'],
      ['During WWII, the Allies built fake inflatable ______ out of rubber to fool German spy planes.', 'tanks'],
    ]
  },
  {
    id: 'memes', n: 'Memes', d: 'The internet’s greatest hits, explained.',
    questions: [
      ['The “Dogecoin” cryptocurrency was originally created in 2013 as a ______ based on a Shiba Inu meme.', 'joke'],
      ['In the “Woman Yelling at a Cat” meme, the white cat sitting at the dinner table is named ______.', 'Smudge'],
      ['The “Cheems” Shiba Inu meme became famous for adding the letter ______ to words like “cheeseburger.”', 'm'],
      ['The “Nyan Cat” flying through space leaves behind a trail of ______.', 'rainbows'],
      ['The “Chad” in Virgin vs. Chad memes was originally drawn in MS Paint wearing a bright ______ shirt.', 'green'],
      ['In the “Stonks” meme, the surreal mannequin stands in front of a ______ market chart.', 'stock'],
      ['The “Keyboard Cat” video originally filmed in 1984 featured a cat named ______ wearing a blue shirt.', 'Fatso'],
      ['The “Trade Offer” TikTok meme features a man in a suit proposing: “I receive ______, you receive…”', 'nothing'],
      ['The “Pepe the Frog” character first appeared in a 2005 indie comic called Boy’s ______.', 'Club'],
      ['The “Spider-Man Pointing” meme comes from a classic 1967 cartoon episode where a villain disguises himself as ______.', 'Spider-Man'],
      ['The “Coffin Dance” meme features upbeat pallbearers performing in the West African country of ______.', 'Ghana'],
      ['The “Change My Mind” meme started when a podcaster set up a folding table on a college ______.', 'campus'],
    ]
  },
  {
    id: 'unbelievable', n: 'Feels Wrong But True', d: 'Unbelievable things that actually happened.',
    questions: [
      ['In 1997, Pepsi ran a promotion in the Philippines that accidentally printed too many winning numbers for a ______.', 'cash prize'],
      ['A pigeon named Cher Ami won a French war medal in WWI after delivering a message despite losing a ______.', 'leg'],
      ['In 2007, a man in Sweden accidentally got stuck inside an IKEA ______ display overnight.', 'wardrobe'],
      ['Nintendo was founded in 1889 in Kyoto originally as a company making ______.', 'playing cards'],
      ['In 1974, a pilot landed a small plane on a street in Manhattan on a ______.', 'bar bet'],
      ['Oxford comma aside, a US dairy company lost a five-million-dollar lawsuit over a missing ______ in state law.', 'comma'],
      ['A cat named Stubbs served for twenty years as the honorary ______ of Talkeetna, Alaska.', 'mayor'],
      ['In 1995, a bank robber smeared ______ juice on his face believing it would make him invisible to security cameras.', 'lemon'],
      ['NASA once accidentally taped over the original high-quality video recordings of the ______ landing.', 'Apollo 11'],
      ['In 2016, a British research vessel poll voted to name a polar ship “______ McBoatface.”', 'Boaty'],
      ['In 1980, runner Rosie Ruiz famously cheated in the Boston Marathon by taking the ______.', 'subway'],
      ['In 1999, NASA lost a Mars orbiter because one engineering team used metric units and the other used ______.', 'imperial'],
    ]
  }
];

module.exports = categories;
