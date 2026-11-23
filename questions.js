// Each prompt has an answer followed by four house lies for smaller groups.
const categories = [
  {
    id: 'movies', n: 'Movies & TV', d: 'Blockbusters and binge watches.',
    questions: [
      ['In Shrek, the kingdom ruled by Lord Farquaad is called ______.', 'Duloc', 'Far Far Away', 'Neverland', 'Swampington', 'Dragonshire'],
      ['The coffee shop in Friends is called ______.', 'Central Perk', 'NYC Roast', 'The Daily Grind', 'Java Junction', 'Manhattan Mugs'],
      ['In Jurassic Park, dinosaur DNA comes from mosquitoes trapped in ______.', 'amber', 'ice', 'tar', 'salt', 'volcanic glass'],
      ['In Monsters, Inc., the city eventually switches from scream power to ______ power.', 'laughter', 'applause', 'sneezing', 'hiccups', 'dance'],
      ['In The Hunger Games, Katniss comes from District ______.', '12', '7', '13', '10', '4'],
      ['The pizza delivery driver in Toy Story works for ______.', 'Pizza Planet', 'Pizza Palace', 'Rocket Pizza', 'Planet Pepperoni', 'Pizzasaurus'],
      ['In The Lion King, the name of Simba’s father is ______.', 'Mufasa', 'Scar', 'Timon', 'Rafiki', 'Kovu'],
      ['In Frozen, the name of the reindeer who hangs out with Kristoff is ______.', 'Sven', 'Olaf', 'Hans', 'Nils', 'Bjørn'],
      ['The pink house in the 2023 Barbie movie is called the ______.', 'Dreamhouse', 'Barbie Palace', 'Pink Penthouse', 'Malibu Mansion', 'Plastic Palace'],
      ['In the Harry Potter films, Harry’s snowy owl is named ______.', 'Hedwig', 'Crookshanks', 'Fawkes', 'Scabbers', 'Snowdrop'],
      ['In Finding Nemo, Dory can speak ______.', 'whale', 'dolphin', 'shark', 'turtle', 'octopus'],
      ['In SpongeBob SquarePants, Plankton runs a restaurant called the ______.', 'Chum Bucket', 'Salty Spitoon', 'Krusty Krab', 'Flying Dutchman', 'Coral Café']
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
      ['A classic Tetris piece is made of exactly ______ squares.', 'four', 'three', 'five', 'six', 'eight'],
      ['In Pac-Man, the ghost named Clyde is ______.', 'orange', 'red', 'pink', 'blue', 'green'],
      ['In Roblox, the virtual currency used to buy avatar items is called ______.', 'Robux', 'V-Bucks', 'Minecoins', 'Gems', 'Robocoins'],
      ['In the original Super Mario Bros., the power-up that lets Mario throw fireballs is the ______.', 'Fire Flower', 'Super Star', 'Super Mushroom', 'Fire Berry', 'Flame Leaf']
    ]
  },
  {
    id: 'music', n: 'Music', d: 'Big hits and famous performers.',
    questions: [
      ['Before going solo, Beyoncé sang in ______.', 'Destiny’s Child', 'TLC', 'En Vogue', 'Spice Girls', 'Fifth Harmony'],
      ['The Beatles formed in the English city of ______.', 'Liverpool', 'Manchester', 'London', 'Birmingham', 'Leeds'],
      ['With “Gangnam Style,” the artist who rode an invisible horse to global fame was ______.', 'PSY', 'Rain', 'Jin', 'Jackson Wang', 'G-Dragon'],
      ['Freddie Mercury was the lead singer of ______.', 'Queen', 'Journey', 'ABBA', 'Aerosmith', 'Fleetwood Mac'],
      ['Taylor Swift named her album ______ after the year she was born.', '1989', '1987', '1990', '1991', '1992'],
      ['Adele recorded the theme song for the James Bond film ______.', 'Skyfall', 'Spectre', 'Casino Royale', 'No Time to Die', 'GoldenEye'],
      ['The group behind the hit “Dancing Queen” is ______.', 'ABBA', 'Bee Gees', 'Blondie', 'Boney M.', 'Fleetwood Mac'],
      ['The singer known as the “King of Pop” is ______.', 'Michael Jackson', 'Prince', 'Elvis Presley', 'David Bowie', 'Stevie Wonder'],
      ['The instrument with 88 keys on a standard full-size model is the ______.', 'piano', 'accordion', 'xylophone', 'organ', 'harpsichord'],
      ['Rihanna was born on the Caribbean island of ______.', 'Barbados', 'Jamaica', 'Cuba', 'Aruba', 'Saint Lucia'],
      ['“Bad Guy” was a breakout hit for ______.', 'Billie Eilish', 'Dua Lipa', 'Olivia Rodrigo', 'Lorde', 'SZA'],
      ['The rock band that recorded “Smells Like Teen Spirit” was ______.', 'Nirvana', 'Pearl Jam', 'Green Day', 'Foo Fighters', 'Soundgarden']
    ]
  },
  {
    id: 'food', n: 'Food & Drink', d: 'Snack-aisle staples and favorite dishes.',
    questions: [
      ['The main ingredient in guacamole is ______.', 'avocado', 'green tomato', 'cucumber', 'green pepper', 'zucchini'],
      ['The beans that give chocolate its flavor are ______ beans.', 'cacao', 'coffee', 'vanilla', 'carob', 'tonka'],
      ['The beans used to make tofu are ______.', 'soybeans', 'black beans', 'chickpeas', 'lima beans', 'mung beans'],
      ['The fruit on a classic Hawaiian pizza is ______.', 'pineapple', 'mango', 'peach', 'banana', 'papaya'],
      ['Popcorn kernels burst open when water inside them turns into ______.', 'steam', 'sugar', 'oil', 'starch', 'carbon dioxide'],
      ['The cookie with a creamy filling that comes in Double Stuf is ______.', 'Oreo', 'Chips Ahoy', 'Nutter Butter', 'Lotus Biscoff', 'Teddy Grahams'],
      ['The leafy herb that makes classic pesto alla genovese green is ______.', 'basil', 'mint', 'parsley', 'cilantro', 'oregano'],
      ['The nut blended with cocoa in Nutella is the ______.', 'hazelnut', 'almond', 'walnut', 'cashew', 'pecan'],
      ['The strong spice made from the red threads of a crocus flower is ______.', 'saffron', 'paprika', 'cumin', 'cayenne', 'sumac'],
      ['Maple syrup starts as ______ collected from a maple tree.', 'sap', 'nectar', 'resin', 'seeds', 'pollen'],
      ['The fruit dried to make a prune is a ______.', 'plum', 'fig', 'grape', 'date', 'peach'],
      ['The coffee drink named after the Italian word for “stained” or “marked” is the ______.', 'macchiato', 'cappuccino', 'latte', 'ristretto', 'americano']
    ]
  },
  {
    id: 'sports', n: 'Sports', d: 'Famous games, trophies and sporting traditions.',
    questions: [
      ['The Olympic flag features ______ interlocking rings.', 'five', 'four', 'six', 'seven', 'eight'],
      ['The score of zero in tennis is called ______.', 'love', 'nil', 'blank', 'duck', 'let'],
      ['At the Tour de France, the overall race leader traditionally wears a ______ jersey.', 'yellow', 'green', 'white', 'red', 'blue'],
      ['In basketball, a successful free throw adds ______ to the scoreboard.', 'one point', 'two points', 'three points', 'half a point', 'four points'],
      ['A player sent off in soccer is shown a ______ card.', 'red', 'yellow', 'blue', 'white', 'black'],
      ['The trophy awarded to the Super Bowl winner is named after ______.', 'Vince Lombardi', 'John Madden', 'Tom Landry', 'Bill Walsh', 'Don Shula'],
      ['In golf, finishing a hole one stroke under par is a ______.', 'birdie', 'bogey', 'eagle', 'albatross', 'condor'],
      ['The cricket term for being dismissed without scoring a run is a ______.', 'duck', 'goose', 'swan', 'pigeon', 'turkey'],
      ['In baseball, a home run with all three bases occupied is called a ______.', 'grand slam', 'hat trick', 'full house', 'clean sweep', 'triple play'],
      ['The NBA team that Michael Jordan won six championships with was the ______.', 'Chicago Bulls', 'Los Angeles Lakers', 'Boston Celtics', 'New York Knicks', 'Detroit Pistons'],
      ['The surface Wimbledon’s main tennis courts are played on is ______.', 'grass', 'clay', 'concrete', 'carpet', 'rubber'],
      ['A standard indoor volleyball team has ______ players on court at once.', 'six', 'four', 'five', 'seven', 'eight']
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
      ['The galaxy that contains our solar system is the ______.', 'Milky Way', 'Andromeda Galaxy', 'Whirlpool Galaxy', 'Sombrero Galaxy', 'Triangulum Galaxy']
    ]
  }
];

module.exports = categories;
