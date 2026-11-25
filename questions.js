// Each prompt has an answer followed by four house lies for smaller groups.
const categories = [
  {
    id: 'movies', n: 'Movies & TV', d: 'Blockbusters, binge watches and behind-the-scenes chaos.',
    questions: [
      ['In Shrek, the kingdom ruled by Lord Farquaad is called ______.', 'Duloc', 'Far Far Away', 'Neverland', 'Swampington', 'Dragonshire'],
      ['In Titanic, the real reason Jack died is that Rose would not share the ______.', 'door', 'raft', 'lifeboat', 'plank', 'floating debris'],
      ['The coffee shop in Friends is called ______.', 'Central Perk', 'NYC Roast', 'The Daily Grind', 'Java Junction', 'Manhattan Mugs'],
      ['In the movie Jaws, the shark was nicknamed ______ by the crew.', 'Bruce', 'Jaws', 'Chomper', 'Steven', 'Big Blue'],
      ['The first movie ever shown in a cinema was about a ______ arriving at a station.', 'train', 'horse', 'ship', 'carriage', 'balloon'],
      ['The most profitable movie of all time, adjusted for inflation, is ______.', 'Gone with the Wind', 'Avatar', 'Titanic', 'Avengers: Endgame', 'Star Wars'],
      ['In Jurassic Park, dinosaur DNA comes from mosquitoes trapped in ______.', 'amber', 'ice', 'tar', 'salt', 'volcanic glass'],
      ['The pink house in the 2023 Barbie movie is called the ______.', 'Dreamhouse', 'Barbie Palace', 'Pink Penthouse', 'Malibu Mansion', 'Plastic Palace'],
      ['In Finding Nemo, Dory can speak ______.', 'whale', 'dolphin', 'shark', 'turtle', 'octopus'],
      ['In Monsters, Inc., the city eventually switches from scream power to ______ power.', 'laughter', 'applause', 'sneezing', 'hiccups', 'dance'],
      ['In the Harry Potter films, Harry’s snowy owl is named ______.', 'Hedwig', 'Crookshanks', 'Fawkes', 'Scabbers', 'Snowdrop'],
      ['The actor who played Darth Vader’s body in the original Star Wars was a ______.', 'bodybuilder', 'dancer', 'soldier', 'stuntman', 'weightlifter']
    ]
  },
  {
    id: 'games', n: 'Video Games', d: 'From Mario Kart to Minecraft.',
    questions: [
      ['The block you need to build a working Nether portal in Minecraft is ______.', 'obsidian', 'bedrock', 'blackstone', 'ancient debris', 'deepslate'],
      ['In Mario Kart, the shell famous for targeting the racer in first place is ______.', 'blue', 'red', 'green', 'gold', 'purple'],
      ['In Pokémon, the name of the Pokémon that Pikachu evolves into is ______.', 'Raichu', 'Pichu', 'Jolteon', 'Electabuzz', 'Elekid'],
      ['In Among Us, the crewmates can call an emergency meeting by pressing a ______.', 'button', 'doorbell', 'light switch', 'foot pedal', 'keypad'],
      ['The flying vehicle that drops players into a Fortnite match is the ______.', 'Battle Bus', 'Drop Ship', 'Storm Chopper', 'Victory Van', 'Loot Balloon'],
      ['In The Legend of Zelda, the hero with the familiar green hat is named ______.', 'Link', 'Zelda', 'Ganondorf', 'Tingle', 'Epona'],
      ['In Animal Crossing, the business owner who sets you up with a house is named ______.', 'Tom Nook', 'K.K. Slider', 'Timmy Nook', 'Mr. Resetti', 'Blathers'],
      ['In Sonic the Hedgehog, Sonic collects gold ______.', 'rings', 'coins', 'stars', 'keys', 'emeralds'],
      ['The first video game ever made was about ______.', 'tennis', 'war', 'racing', 'space', 'pong'],
      ['The creator of Mario was originally trying to make a game about ______.', 'Popeye', 'King Kong', 'a plumber he knew', 'a cartoon', 'his pet'],
      ['A classic Tetris piece is made of exactly ______ squares.', 'four', 'three', 'five', 'six', 'eight'],
      ['In Pac-Man, the ghost named Clyde is ______.', 'orange', 'red', 'pink', 'blue', 'green'],
      ['In Roblox, the virtual currency used to buy avatar items is called ______.', 'Robux', 'V-Bucks', 'Minecoins', 'Gems', 'Robocoins']
    ]
  },
  {
    id: 'music', n: 'Music', d: 'Big hits, famous performers and weird music facts.',
    questions: [
      ['Before going solo, Beyoncé sang in ______.', 'Destiny’s Child', 'TLC', 'En Vogue', 'Spice Girls', 'Fifth Harmony'],
      ['The Beatles formed in the English city of ______.', 'Liverpool', 'Manchester', 'London', 'Birmingham', 'Leeds'],
      ['With “Gangnam Style,” the artist who rode an invisible horse to global fame was ______.', 'PSY', 'Rain', 'Jin', 'Jackson Wang', 'G-Dragon'],
      ['Freddie Mercury was the lead singer of ______.', 'Queen', 'Journey', 'ABBA', 'Aerosmith', 'Fleetwood Mac'],
      ['Taylor Swift named her album ______ after the year she was born.', '1989', '1987', '1990', '1991', '1992'],
      ['Adele recorded the theme song for the James Bond film ______.', 'Skyfall', 'Spectre', 'Casino Royale', 'No Time to Die', 'GoldenEye'],
      ['The group behind the hit “Dancing Queen” is ______.', 'ABBA', 'Bee Gees', 'Blondie', 'Boney M.', 'Fleetwood Mac'],
      ['The singer known as the “King of Pop” is ______.', 'Michael Jackson', 'Prince', 'Elvis Presley', 'David Bowie', 'Stevie Wonder'],
      ['“Bad Guy” was a breakout hit for ______.', 'Billie Eilish', 'Dua Lipa', 'Olivia Rodrigo', 'Lorde', 'SZA'],
      ['The rock band that recorded “Smells Like Teen Spirit” was ______.', 'Nirvana', 'Pearl Jam', 'Green Day', 'Foo Fighters', 'Soundgarden'],
      ['The first music video ever played on MTV was “Video Killed the Radio Star” by ______.', 'The Buggles', 'Duran Duran', 'Michael Jackson', 'Madonna', 'Queen'],
      ['Elvis Presley’s natural hair color was ______.', 'blond', 'brown', 'black', 'red', 'gray']
    ]
  },
  {
    id: 'food', n: 'Food & Drink', d: 'Snack-aisle staples, favorite dishes and food that lies to you.',
    questions: [
      ['The main ingredient in guacamole is ______.', 'avocado', 'green tomato', 'cucumber', 'green pepper', 'zucchini'],
      ['The beans that give chocolate its flavor are ______ beans.', 'cacao', 'coffee', 'vanilla', 'carob', 'tonka'],
      ['The fruit on a classic Hawaiian pizza is ______.', 'pineapple', 'mango', 'peach', 'banana', 'papaya'],
      ['Popcorn kernels burst open when water inside them turns into ______.', 'steam', 'sugar', 'oil', 'starch', 'carbon dioxide'],
      ['The cookie with a creamy filling that comes in Double Stuf is ______.', 'Oreo', 'Chips Ahoy', 'Nutter Butter', 'Lotus Biscoff', 'Teddy Grahams'],
      ['The leafy herb that makes classic pesto alla genovese green is ______.', 'basil', 'mint', 'parsley', 'cilantro', 'oregano'],
      ['The nut blended with cocoa in Nutella is the ______.', 'hazelnut', 'almond', 'walnut', 'cashew', 'pecan'],
      ['The strong spice made from the red threads of a crocus flower is ______.', 'saffron', 'paprika', 'cumin', 'cayenne', 'sumac'],
      ['Maple syrup starts as ______ collected from a maple tree.', 'sap', 'nectar', 'resin', 'seeds', 'pollen'],
      ['The inventor of the Pringles can is buried in a ______.', 'Pringles can', 'coffin', 'urn', 'mausoleum', 'garden'],
      ['The first product to have a barcode scanned was a pack of ______.', 'gum', 'cigarettes', 'cereal', 'soda', 'candy'],
      ['The hottest chili in the world is the ______.', 'Carolina Reaper', 'Ghost Pepper', 'Habanero', 'Scotch Bonnet', 'Jalapeño']
    ]
  },
  {
    id: 'sports', n: 'Sports', d: 'Famous games, trophies and sporting traditions.',
    questions: [
      ['The Olympic flag features ______ interlocking rings.', 'five', 'four', 'six', 'seven', 'eight'],
      ['The score of zero in tennis is called ______.', 'love', 'nil', 'blank', 'duck', 'let'],
      ['At the Tour de France, the overall race leader traditionally wears a ______ jersey.', 'yellow', 'green', 'white', 'red', 'blue'],
      ['Before nets had open bottoms, basketball players had to retrieve the ball using a ______.', 'ladder', 'broomstick', 'pulley', 'rope', 'step stool'],
      ['A player sent off in soccer is shown a ______ card.', 'red', 'yellow', 'blue', 'white', 'black'],
      ['The trophy awarded to the Super Bowl winner is named after ______.', 'Vince Lombardi', 'John Madden', 'Tom Landry', 'Bill Walsh', 'Don Shula'],
      ['In golf, finishing a hole one stroke under par is a ______.', 'birdie', 'bogey', 'eagle', 'albatross', 'condor'],
      ['The cricket term for being dismissed without scoring a run is a ______.', 'duck', 'goose', 'swan', 'pigeon', 'turkey'],
      ['In baseball, a home run with all three bases occupied is called a ______.', 'grand slam', 'hat trick', 'full house', 'clean sweep', 'triple play'],
      ['The NBA team that Michael Jordan won six championships with was the ______.', 'Chicago Bulls', 'Los Angeles Lakers', 'Boston Celtics', 'New York Knicks', 'Detroit Pistons'],
      ['The surface Wimbledon’s main tennis courts are played on is ______.', 'grass', 'clay', 'concrete', 'carpet', 'rubber'],
      ['The inventor of the high five was a ______ player.', 'baseball', 'basketball', 'football', 'volleyball', 'hockey']
    ]
  },
  {
    id: 'nature', n: 'Animals & Space', d: 'Weird wildlife and familiar planets.',
    questions: [
      ['Emperor penguins breed on the ice around ______.', 'Antarctica', 'Greenland', 'Iceland', 'Alaska', 'Siberia'],
      ['Flamingos get their pink color from pigments in their ______.', 'food', 'feathers', 'eggshells', 'nests', 'saliva'],
      ['The fastest land animal is the ______.', 'cheetah', 'pronghorn', 'ostrich', 'lion', 'springbok'],
      ['A giant panda’s diet is mostly ______.', 'bamboo', 'eucalyptus', 'cactus', 'seaweed', 'tree bark'],
      ['The largest animal alive today is the ______.', 'blue whale', 'whale shark', 'sperm whale', 'African elephant', 'giant squid'],
      ['The mammal that uses a bill to find prey underwater and lays eggs is the ______.', 'platypus', 'otter', 'beaver', 'capybara', 'echidna'],
      ['The planet with the Great Red Spot is ______.', 'Jupiter', 'Mars', 'Saturn', 'Neptune', 'Venus'],
      ['The hottest planet in our solar system is ______.', 'Venus', 'Mercury', 'Mars', 'Jupiter', 'Saturn'],
      ['Light from the Sun takes about ______ minutes to reach Earth.', '8', '2', '4', '15', '30'],
      ['The first person to walk on the Moon was ______.', 'Neil Armstrong', 'Buzz Aldrin', 'Michael Collins', 'Yuri Gagarin', 'John Glenn'],
      ['The dwarf planet once taught as the ninth planet is ______.', 'Pluto', 'Ceres', 'Eris', 'Haumea', 'Makemake'],
      ['A group of flamingos is called a ______.', 'flamboyance', 'flock', 'pride', 'murder', 'parliament']
    ]
  },
  {
    id: 'taboo', n: 'Taboo & Awkward', d: 'Embarrassing, gross and things nobody admits to.',
    questions: [
      ['The average human sheds about 40 pounds of ______ in their lifetime.', 'skin', 'hair', 'nails', 'earwax', 'sweat'],
      ['The average person swallows about ______ spiders in their sleep each year.', 'zero', 'eight', 'three', 'twelve', 'twenty'],
      ['The most common password in the world is ______.', '123456', 'password', 'qwerty', 'letmein', 'admin'],
      ['The most common lie on dating apps is about ______.', 'height', 'age', 'job', 'photos', 'income'],
      ['The reason we say “bless you” after a sneeze is because people once believed a sneeze could ______.', 'expel your soul', 'spread plague', 'stop your heart', 'summon demons', 'cause death'],
      ['In Victorian times, people took photos with their dead relatives and called it ______ photography.', 'post-mortem', 'memorial', 'spirit', 'mourning', 'ghost'],
      ['The only part of the human body that cannot heal itself is your ______.', 'teeth', 'ears', 'nose', 'tongue', 'kneecaps'],
      ['The first thing most people do after waking up is check their ______.', 'phone', 'alarm', 'partner', 'mirror', 'fridge'],
      ['In Japan, it is considered rude to ______ while walking.', 'eat', 'talk on the phone', 'drink', 'smoke', 'listen to music'],
      ['The country where it is illegal to chew gum is ______.', 'Singapore', 'Japan', 'China', 'South Korea', 'Thailand'],
      ['Human stomach acid is strong enough to dissolve ______.', 'razor blades', 'rubber', 'glass', 'gold', 'wood'],
      ['Every human has a unique tongue print, just like a ______.', 'fingerprint', 'voiceprint', 'retina', 'palm line', 'tooth mark']
    ]
  },
  {
    id: 'history', n: 'History’s Messy Bits', d: 'Scandals, disasters and the past being weirder than you think.',
    questions: [
      ['The Roman emperor Caligula once tried to make his ______ a senator.', 'horse', 'dog', 'slave', 'cook', 'cat'],
      ['Napoleon was once attacked by a horde of ______.', 'rabbits', 'dogs', 'bees', 'geese', 'cats'],
      ['The Great Fire of London in 1666 started in a ______.', 'bakery', 'tavern', 'church', 'stable', 'market'],
      ['Cleopatra lived closer in time to the invention of the ______ than to the building of the Great Pyramid.', 'iPhone', 'printing press', 'steam engine', 'television', 'airplane'],
      ['The first person to survive going over Niagara Falls in a barrel was a ______.', 'schoolteacher', 'sailor', 'circus performer', 'soldier', 'blacksmith'],
      ['In the 1800s, doctors prescribed ______ as a cure for a cough.', 'heroin', 'whiskey', 'opium', 'cocaine', 'tobacco'],
      ['The shortest war in history lasted about ______.', '38 minutes', 'one day', 'three hours', 'two days', 'one week'],
      ['Albert Einstein was offered the presidency of ______.', 'Israel', 'Germany', 'Switzerland', 'Austria', 'the United States'],
      ['The ancient Romans used ______ as mouthwash.', 'urine', 'wine', 'vinegar', 'salt water', 'olive oil'],
      ['The first oranges weren’t actually ______.', 'orange', 'sweet', 'round', 'seedless', 'edible'],
      ['In the 1600s, tulip bulbs in Holland were worth more than ______.', 'a house', 'gold', 'a ship', 'a horse', 'a year’s wages'],
      ['The Great Wall of China was held together with ______.', 'sticky rice', 'mud', 'egg whites', 'clay', 'honey']
    ]
  },
  {
    id: 'controversial', n: 'Hot Takes & Controversial', d: 'Debates, myths and facts that start arguments.',
    questions: [
      ['The pineapple on pizza debate started because a ______ invented it.', 'Greek immigrant in Canada', 'Italian chef', 'Hawaiian farmer', 'American soldier', 'Swedish cook'],
      ['The song “Happy Birthday” was under copyright until ______.', '2016', '1998', '2005', '2010', '2020'],
      ['The most stolen food in the world is ______.', 'cheese', 'chocolate', 'bread', 'meat', 'coffee'],
      ['The word “robot” comes from a Czech word meaning ______.', 'forced labor', 'machine', 'servant', 'metal man', 'worker'],
      ['Bananas are technically classified by botanists as ______.', 'berries', 'nuts', 'melons', 'pods', 'roots'],
      ['The inventor of the World Wide Web gave it away for ______.', 'free', 'one dollar', 'a patent', 'a Nobel Prize', 'a university'],
      ['The first item ever sold on eBay was a broken ______.', 'laser pointer', 'toaster', 'lamp', 'radio', 'computer mouse'],
      ['Cereal was invented to stop people from ______.', 'masturbating', 'overeating', 'drinking', 'smoking', 'sleeping in'],
      ['The company that makes the most tires in the world is actually ______.', 'Lego', 'Michelin', 'Goodyear', 'Bridgestone', 'Pirelli'],
      ['The country that eats the most chocolate per person is ______.', 'Switzerland', 'Belgium', 'Germany', 'the United States', 'the United Kingdom'],
      ['The first computer bug was an actual ______.', 'moth', 'beetle', 'ant', 'fly', 'spider'],
      ['The dot over the letter “i” is called a ______.', 'tittle', 'point', 'dot', 'accent', 'mark']
    ]
  },
  {
    id: 'hitler', n: 'Hitler', d: 'The dictator’s weird, dark and strangely normal life.',
    questions: [
      ['Hitler was rejected from art school ______ times.', 'twice', 'once', 'three times', 'five times', 'never'],
      ['In 1938, Time Magazine named Adolf Hitler ______.', 'Man of the Year', 'World Leader', 'Enemy Number One', 'Most Influential', 'Person of the Decade'],
      ['Hitler’s dog was named ______.', 'Blondi', 'Rex', 'Wolf', 'Max', 'Bruno'],
      ['In 1939, a Swedish legislator ironically nominated Hitler for the ______.', 'Nobel Peace Prize', 'Knighthood', 'Olympic Medal', 'Pulitzer Prize', 'Legion of Honor'],
      ['Hitler’s favorite movie was ______.', 'King Kong', 'Snow White', 'Gone with the Wind', 'Triumph of the Will', 'Metropolis'],
      ['Hitler was born with the surname ______.', 'Schicklgruber', 'Hitler', 'Hiedler', 'Braun', 'Goebbels'],
      ['Hitler trimmed his mustache to a toothbrush style so it would fit under a ______.', 'gas mask', 'helmet', 'uniform collar', 'microphone', 'cap'],
      ['As a child, Hitler wanted to become a ______.', 'priest', 'artist', 'soldier', 'teacher', 'architect'],
      ['Hitler’s nephew fought against him in the ______.', 'US Navy', 'British Army', 'French Resistance', 'Soviet Army', 'Canadian Air Force'],
      ['Hitler was a ______.', 'vegetarian', 'vegan', 'meat lover', 'pescatarian', 'carnivore'],
      ['Hitler’s first job was as a ______.', 'postcard painter', 'construction worker', 'soldier', 'clerk', 'baker'],
      ['The bunker where Hitler died was under the ______ in Berlin.', 'Reich Chancellery', 'Reichstag', 'Brandenburg Gate', 'Olympic Stadium', 'Central Station']
    ]
  },
  {
    id: 'memes', n: 'Memes', d: 'The internet’s greatest hits, explained.',
    questions: [
      ['The “Distracted Boyfriend” meme started as a stock photo taken in ______.', 'Spain', 'Italy', 'France', 'Brazil', 'Mexico'],
      ['The “This Is Fine” dog comes from the webcomic ______.', 'Gunshow', 'Cyanide & Happiness', 'xkcd', 'The Oatmeal', 'Saturday Morning Breakfast Cereal'],
      ['The “Woman Yelling at a Cat” meme combines a Real Housewives star and a cat sitting at a ______.', 'dinner table', 'bar', 'couch', 'desk', 'bed'],
      ['The “Drake Hotline Bling” meme comes from a music video for the song ______.', 'Hotline Bling', 'God’s Plan', 'One Dance', 'Controlla', 'In My Feelings'],
      ['The “Bernie Sanders mittens” meme is from the 2021 US presidential ______.', 'inauguration', 'election', 'debate', 'rally', 'parade'],
      ['The “GigaChad” meme is based on a photo of a Russian ______.', 'model', 'bodybuilder', 'soldier', 'actor', 'athlete'],
      ['The “Rickroll” meme tricks people into watching a video of ______.', 'Rick Astley', 'Rick Ross', 'Ricky Martin', 'Rick Springfield', 'Richard Marx'],
      ['The “Success Kid” meme is a baby at the beach making a ______.', 'fist', 'peace sign', 'thumbs up', 'wave', 'heart'],
      ['The “Grumpy Cat” was actually named ______.', 'Tardar Sauce', 'Grumpy', 'Sourpuss', 'Mittens', 'Tartar'],
      ['The “Hide the Pain Harold” meme is a stock photo model from ______.', 'Hungary', 'Poland', 'Russia', 'Germany', 'Czech Republic'],
      ['The “Two Buttons” meme is also called the ______ meme.', 'Sweating Jordan Peele', 'Drake', 'Distracted Boyfriend', 'Change My Mind', 'Expanding Brain'],
      ['The “Is This a Pigeon?” meme comes from an anime called ______.', 'The Brave Fighter of Sun Fighbird', 'Pokémon', 'Naruto', 'Dragon Ball Z', 'One Piece']
    ]
  },
  {
    id: 'unbelievable', n: 'Feels Wrong But True', d: 'Unbelievable things that actually happened.',
    questions: [
      ['In 1518, people in Strasbourg danced for days until they died of ______.', 'exhaustion', 'a plague', 'poison', 'a curse', 'starvation'],
      ['The Great Molasses Flood of 1919 killed 21 people in ______.', 'Boston', 'New York', 'Chicago', 'London', 'Philadelphia'],
      ['In 1858, London was hit by the “Great Stink” because the River Thames smelled of ______.', 'sewage', 'dead fish', 'chemicals', 'rotting food', 'sulfur'],
      ['The Eiffel Tower was originally meant to be a temporary structure for the ______.', 'World’s Fair', 'Olympics', 'a king’s birthday', 'a war memorial', 'a trade show'],
      ['In 1917, the Halifax Explosion was caused by two ships colliding, one carrying ______.', 'explosives', 'oil', 'coal', 'ammunition', 'gasoline'],
      ['The first person to be killed by a robot was a ______ worker in 1979.', 'factory', 'warehouse', 'construction', 'farm', 'mine'],
      ['During World War II, the US government briefly banned ______.', 'sliced bread', 'chewing gum', 'ice cream', 'birthday candles', 'coffee filters'],
      ['In 1962, a laughing epidemic in Tanzania lasted for ______.', '18 months', 'a week', 'a month', 'six months', 'three years'],
      ['The first traffic light was installed in London in 1868 and it ______.', 'exploded', 'was stolen', 'melted', 'was ignored', 'fell over'],
      ['In 1908, a massive explosion in Siberia flattened 80 million trees and was caused by a ______.', 'meteor', 'volcano', 'bomb', 'earthquake', 'gas leak'],
      ['The “Great Emu War” was fought by Australia against ______.', 'emus', 'rabbits', 'kangaroos', 'dingoes', 'locusts'],
      ['In 2013, a man in Florida was eaten by a ______ that opened under his bedroom.', 'sinkhole', 'alligator', 'python', 'crocodile', 'shark']
    ]
  }
];

module.exports = categories;
