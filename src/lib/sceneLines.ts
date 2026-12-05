// Short, strange little write-ups for the SCENE tab, one pool for each kind of building the map's icons stand for (a hospital, a church, a school, a diner, a
// bridge...). A place picks from the pool of its own icon, by its id, so it is always the same for that place; a personal address picks by the icon of its kind.
// The older, plainer lines (wasteland.ts OPENERS, personal.ts FLAVOR) stay in the mix, but the new ones count double, so a street full of houses or a block of
// offices is far less likely to repeat itself.

const HOSPITAL = [
  'The waiting room is still waiting. Number 41 is on the ticket machine, and somebody is holding number 42.',
  'A hand-lettered sign over the triage desk reads PLEASE TAKE A NUMBER. The skeleton in the front chair appears to have taken several.',
  "The chart at the foot of the nearest bed says 'discharged'. In the margin someone has added 'against advice, via window'.",
  "Every cabinet is empty but one, which holds forty-one tongue depressors and a note: 'stop asking'.",
  'The vending machine in the lobby still has one packet of crackers. A tiny sign on it says RESERVED.',
  "Room 12 has a get-well card on the pillow signed by forty people, thirty-nine of whom are in the next ward.",
  "The gift cart still rolls down the east corridor at dawn, squeaking, with nothing on it but one balloon.",
  "A clipboard on the wall asks you to rate your stay from one to five. Someone has circled six and drawn a small cheering face.",
  "The x-ray light box is on. It shows a perfectly healthy hand holding a fork, and nobody will say whose.",
  "Visiting hours are posted as 2 to 4. A line of shoes waits outside the door at 1:55, neatly paired.",
];
const DENTIST = [
  'The chair still reclines and the drill still hums if you hit it right. Please do not ask how we know.',
  "A framed poster explains flossing to an audience that has since lost its interest in teeth, and then, in a few cases, its teeth.",
  "The fish tank in the waiting room is empty except for a plastic castle and a handwritten card: 'Brave, in his way.'",
  "A jar of free toothbrushes by the desk is still full. Whoever took the last one left a tip of three caps.",
  "The appointment book shows every slot filled for the week of the war, in cheerful pencil, with 'cleaning' written twenty-six times.",
  "Soft jazz still leaks from the ceiling speaker. It is the only thing here that has ever made anyone relax.",
  "The X-ray apron on the hook is lead-lined and has outlived every opinion about it.",
  "A sign over the sink says 'Spit, do not argue.' The sink has taken it to heart.",
  "The tray of little steel hooks is laid out in a perfect row. One is bent, and the row has not forgiven it.",
  "A child's drawing on the wall shows a smiling tooth shaking hands with a very large brush. It is signed 'Dr. Mom'.",
];
const PHARMACY = [
  "The shelves are bare, but the bell over the door still rings when it opens, out of habit. Nobody has answered it in two hundred years.",
  "The pharmacist's note on the counter reads: 'Take with food.' There is no food. The advice has aged badly.",
  "The ticket machine at the counter says NOW SERVING 7. There has been a very long wait for number 8.",
  "A tall rack of reading glasses stands by the door. Every pair has been tried on, and every pair was returned.",
  "The blood pressure machine in the corner still works. It gives the same answer to everyone, which is 'hm'.",
  "Behind the counter a handwritten sign says 'Ask about our loyalty card.' The card is a lonely little thing.",
  "Cough drops in a bowl by the register, free for the taking. They are gone, but the bowl keeps a faint menthol opinion.",
  "A tub of sample sunscreen sits in the window, SPF 100, which at last turned out to be modest.",
  "The label on one bottle on the floor reads: 'May cause drowsiness, operate machinery at own risk.' Both have been honored.",
  "The photo kiosk still blinks 'Print your memories'. It has a few left, all of the same sunset.",
];
const AMBULANCE = [
  'The siren still has opinions. It arrived forty minutes after the bombs and has been parked, politely, ever since.',
  'A gurney sits in the back with the straps still done up. Whatever it was carrying got out on its own.',
  "The back doors are open and a small shelf of clean sheets is folded inside, ready for a call that was never made.",
  "A paper cup of coffee sits on the dashboard. It is still full. It is also still, somehow, warm.",
  "The radio inside crackles out the same address every few minutes. Nobody has gone, and the dispatcher is not cross.",
  "A sign on the door reads 'Do not follow closely.' Two hundred years of tailgaters have respected it.",
  "The first aid cabinet is full and unopened. Everything that happened was bigger than a plaster.",
  "The stretcher wheels have been oiled by someone. The someone has not been seen.",
  "A crew photo is taped to the visor. The five faces in it are laughing at something just off camera.",
  "The siren was last heard on a Thursday. It has since been invited back, but declines.",
];
const CHURCH = [
  'The collection plate is still going around. It has not come back in two hundred years.',
  'Somebody rings the bell exactly once a day. Nobody admits to it. The rope is warm.',
  'A choir rehearses in the cellar every evening. The choir is not from here, and neither is the hymn.',
  'The stained glass lost its saints but kept their halos, which hang in the air at dusk like unclaimed coins.',
  "The hymn board lists three numbers. The congregation has since added a fourth in chalk, and it is not a hymn.",
  "Folded programs wait on every pew, each promising 'a short sermon'. Somebody has been taking them one at a time.",
  "The notice board announces a bake sale for the sixteenth. A very long line of cakes has formed in the vestry.",
  "The candle rack has one lit wick and eighty-nine dark ones. The lit one has a small pile of caps beneath it.",
  "A donation box is labeled 'For the roof'. The roof is gone, but the box is as full as it ever was.",
  "The pulpit Bible is open to a page that has been underlined in four different pens, and the pens are in the box beside it.",
];
const CEMETERY = [
  'The graves are in alphabetical order. The residents have been rearranging them to be near the ones they like.',
  'Every headstone has the same flowers, left by the same hand, and the hand is on a schedule.',
  "A sign at the gate asks visitors to keep dogs on leads. Several dogs are still keeping to it, and so are their leads.",
  "The plot map at the entrance is laminated and perfectly legible, with a small 'You are here' that is quietly accurate.",
  "One headstone reads 'I told you I was sick.' The grass around it is neatly kept, as if in apology.",
  "A bench by the oak is inscribed 'Rest a while.' It has been taken at its word by some very patient guests.",
  "The gravedigger's shovel is leaning against the wall of the shed. The handle is smooth from use, and recent.",
  "Fresh pebbles sit on top of the oldest stone. Whoever places them leaves before dawn and takes the shortest road.",
  "The watering can by the tap is full. The flowers are plastic, and are the best-tended plastic anywhere.",
  "A chapel clock shows the time of the last service. It is still very punctual, and the choir is still pretending not to hear.",
];
const HOLY = [
  'It was built to hold ten thousand voices. It holds one now, and the echo has learned to answer back.',
  'The prayer rugs are still lined up. Every one of them has been turned by a few degrees, to face something new.',
  "A row of shoes waits at the door, a hundred pairs, each placed with care. There are no feet, but nobody is rude about it.",
  "The calligraphy on the dome has been traced and retraced by one patient finger, and still has one corner left to go.",
  "The courtyard fountain is dry, yet at dusk somebody is clearly washing up, and the towel is always damp.",
  "A crowd's worth of prayer beads is coiled on a shelf. Every bead has been counted, and the count is on a scrap of paper.",
  "The lamps are lit at the right hour every evening. The oil comes from somewhere. The lighter has never been found.",
  "A visitor's book by the door asks for comments. The last one says only 'Quiet, in a good way.'",
  "The tall doors stand open, and the wind comes in quietly, removing its hat.",
  "The tiles are laid in a pattern that keeps going no matter how long you follow it. Several scavengers have tried it, and lost an afternoon.",
];
const SCHOOL = [
  'The honor roll is still on the wall. Last place is somehow the only name that has not faded.',
  "The lunch menu on the door says Tuesday: mystery loaf. It has been Tuesday for two hundred years.",
  "A pop quiz lies on every desk. Every answer is 'duck'. Nobody knows why, and nobody is willing to mark them wrong.",
  "The principal's office is locked from the inside, which has never been explained.",
  "The class pet is still in its cage by the window, a very old hamster named Mr. Biscuit, with a very good attendance record.",
  "Report cards wait in a basket by the door, unsigned. Every one reads 'Could try harder' in the same kind hand.",
  "The bell rings on the quarter hour, and thirty chairs scrape back in the gym. Nobody is in them, and they all behave.",
  "A drawing of the sun hangs in every classroom. In every one, the sun is a perfect yellow circle with a face, and a small dark spot in the corner.",
  "The coat hooks in the hall each carry a name tag. All the coats are still on them, in a clean row, and all are small.",
  "The blackboard says 'Homework: write what you will do when it is over.' Three pages have been handed in so far.",
  "The trophy for Spelling Bee champion is under the stairs. The word on the last winning card is 'tomorrow'.",
  "A detention slip is pinned to the bulletin board. It is dated the day of the war and reads, simply, 'Worth it'.",
];
const LIBRARY = [
  'Overdue notices have piled up for two centuries. The fines could buy this county back.',
  'The card catalog is the only thing here in perfect order, and the things it describes are gone.',
  'A sign says SHHH. Someone still obeys it, loudly, from behind the stacks.',
  "The returns slot is still open. Every few days, something is posted into it, and it is always a book, and always late.",
  "A handwritten card on the desk reads 'Back in ten minutes.' The pen beside it is still wet.",
  "Mystery section: every spine has been turned around, so you have to guess. The librarians left it that way on purpose.",
  "The reading room has one lamp on a green shade, always lit, over a chair that has the dent of a very regular reader.",
  "A poster on the stairs says 'Reading is an adventure.' Someone has added 'and a risk', and then underlined it.",
  "The microfilm machine still hums, and the only film left is a grocery list from the year of the war. It is read aloud nightly.",
  "In the children's corner a tiny chair holds a tiny stack of picture books, open at the ends, all of them with happy endings.",
];
const HOUSE = [
  "The welcome mat is still out. It says WELCOME and, underneath, in felt pen: 'NOT YOU'.",
  'Every house on this street has the same lawn ornament: a ceramic duck dressed for a different season.',
  "The fridge door still has its magnets. The note under them reads 'back in five minutes', dated the day of the war.",
  'Someone left the porch light on. It still works. That bothers people more than the rest of it.',
  'The garden gnome has been moved. Twice. Nobody lives here.',
  "The mailbox flag is up. There is a letter inside addressed 'To whoever is next', and it is mostly about the gutters.",
  "A bike is propped against the garage, a single sock tied to the handlebar as a flag. It is rolled out and back every night.",
  "The kitchen table is laid for dinner, four plates, one of them slightly chipped and set at the head, with a small note: 'Eat.'",
  "On the stairs a series of pencil lines marks a child's height, year after year, and then one last line with the date of the war.",
  "The thermostat in the hall is set to 21, and it is, curiously, 21 in the hall.",
  "A hand-painted sign on the fence says 'Yard sale Saturday'. The Saturday has not been named, and the table is ready.",
];
const APARTMENT = [
  'Every door on the third floor has a different number and the same scratch marks.',
  'The intercom still buzzes on the hour. Whoever is pressing it has been very patient.',
  "The notice in the lobby asks tenants to stop feeding the thing in the stairwell. Eleven names are signed beneath it.",
  "The laundry room has one machine running. It has been on the same cycle for two hundred years, and a sock is somewhere in the middle of it.",
  "Every mailbox is full except 4C, which holds a single postcard from the seaside and a note: 'Wish you were here.'",
  "The superintendent's door has a sign: 'Leaks? Knock twice.' Knocking twice brings a faint drip, in reply.",
  "Someone in 6F is playing the same four notes on a piano. The piano is gone. The notes are on time.",
  "The elevator has a plate that says MAX 8 PERSONS. Nine are very much in it, and none has complained.",
  "Welcome banner in the lobby: 'Move-in day is Friday!' Boxes are stacked to the ceiling beneath it, labeled in a hopeful hand.",
  "The rooftop has a row of plastic chairs facing west. They are always warm on the side that faces the horizon.",
];
const TRAILER = [
  'The trailer is the only structure on the block that did not move an inch. It is also the only one with a working doorbell.',
  'A hand-painted sign on the door says BEWARE OF DOG. The dog is a very good one, and very old, and very much still on duty.',
  "A string of colored lights runs along the awning and still blinks, in no pattern that has ever been written down.",
  "The tomato plants in coffee cans on the step are thriving. The tomatoes are not the red kind, but they are kind.",
  "A hand-lettered sign by the road says 'Fresh eggs.' Out the back is a very large hen, and a very small mystery.",
  "The screen door has been mended with fishing line and optimism, and holds against more than you would think.",
  "The little flag in the front window is hung upside down. It was done carefully, and clearly meant something.",
  "Wind chimes made of old spoons play the same tune each evening. The owner has insisted the tune is not on purpose.",
  "A lawn chair faces the desert from the front step, with a cup of something steaming beside it that goes cold when you look.",
  "Under the trailer, the tire skirt has been painted to look like a brick foundation. It almost works, in the dark.",
];
const OFFICE = [
  "Forty floors of cubicles, and a motivational poster on every one: 'Hang in there.' Several residents did.",
  'The lobby directory lists a Department of Redundancy Department on the ninth floor. It still exists, in duplicate.',
  'The elevator is stuck between floors with its music still playing. Somebody has been dancing in it.',
  'The coffee machine on the top floor is the only thing in the building that works. It will not say who pays.',
  'The corner office was always the best one. It is now the only one with a floor.',
  "The break room fridge has a note: 'Whoever took my lunch, I forgive you.' It is the only forgiveness in the building.",
  "A sign in the lobby says 'Visitors must check in.' The guest log has a single column of signatures, all in the same shaky pen.",
  "The printer on the fourth floor prints one page every evening at six. It is always the same memo, and it is about printer etiquette.",
  "A meeting that could have been an email is still running in the conference room. The slides are on slide forty.",
  "Someone's desk has a small plant, a framed photo, and a sticky note reading 'Water me' that has been honored with great devotion.",
];
const PLAZA = [
  'The plaza fountain is dry, but the pigeons still show up, out of loyalty.',
  'A bronze bull, a bronze bear, and between them a very small bronze accountant, looking nervous.',
  "The benches face the center in a neat ring, as if the city had been waiting for an announcement, and is still waiting.",
  "A chess table with a half-finished game stands by the fountain. White is clearly losing, and has stopped minding.",
  "The pigeons have formed a very orderly line at the pretzel cart, which has been closed for two centuries.",
  "A busker's hat sits on the pavement with three caps in it, and a hand-written sign saying 'Thank you, it was a good set.'",
  "Every paving stone in the middle has a name carved in it, small and tidy, and the last row is blank.",
  "The clock tower on the square strikes noon, and the whole plaza, in a manner of speaking, looks up.",
  "A map of the plaza under glass says 'You are here.' It has been politely correct for a very long time.",
  "Tables with umbrellas are still set outside the cafe. The umbrellas are open. It has not rained since the bombs, and they are not taking chances.",
];
const STORE = [
  "The sign still says 'Everything must go.' It was right.",
  'The price scanner in aisle five still beeps. It quotes prices from a time that no longer exists, and nobody argues.',
  'Shopping carts stand in the lot like a herd. They have moved since last night. Nobody has seen how.',
  'The sale rack has one item left, a single glove, marked down for the ninth time.',
  "The 'Employee of the Month' photo is still on the wall. The smile is wide, and the month is wider.",
  "A cardboard cutout of a smiling chef holds a sign saying 'Ask me about cheese.' Several visitors have, and received no reply, which is how cheese goes.",
  "The loyalty-card machine at the door still beeps for each person who walks in. It has beeped sixty-three times this week.",
  "The bakery counter is bare except for one tray labeled 'Fresh'. The label is the freshest thing in the building.",
  "The checkout light over lane 4 is on, and a single basket waits there with a can of beans and a handwritten coupon.",
  "A sign on the freezer door says 'Do not open, for the good of everyone.' The freezer is humming with great self-discipline.",
];
const DINER = [
  "The special of the day is on the chalkboard, and it is still 'soup'. The soup is also still there.",
  'A table is set for two. Both chairs are pulled out. Neither guest is staying.',
  "The jukebox plays one song, always the same, and it is somehow always the one you were about to think of.",
  "A slice of pie sits under a glass dome on the counter. The dome has never been lifted, and the pie has never shown any sign of aging.",
  "The napkin dispenser is full, the ketchup is half full, and the sugar has been filled with salt by someone with a plan.",
  "A ticket on the order wheel reads 'Two eggs, over easy, hold the war.' The cook has not yet got to it.",
  "The waitress's name tag says 'Dolores' and is on the counter beside a notepad with the order 'the usual'. The usual was never defined.",
  "Each booth has a tiny jukebox selector. Every one is set to the same number, and the number is 7.",
  "The neon sign says OPEN 24 HOURS, and one of the hours is a very long one.",
  "A cup of coffee waits at the end of the counter with a tip beside it. The tip is generous, and the cup is not for you.",
];
const BAR = [
  'Last call was two hundred years ago. The bartender is still stubbornly counting down.',
  'The bar has a tab for every man in the county. It is the only thing in town with a credit rating.',
  "A dartboard on the back wall has every dart in the same spot, a tight little cluster, and a sign: 'Do not move my darts.'",
  "The beer taps are labeled with tiny handwritten names. One of them says 'Surprise', and it is the only one that is still flowing.",
  "A sign over the till reads 'No tab for anyone named Dave.' Several Daves have since been refused, politely.",
  "The karaoke machine is on, and the screen asks for a song. A long list of requests has been left in the queue, all in the same key.",
  "A stool at the end of the bar has a small brass plate: 'Reserved for the one who comes back.' It is dusted regularly.",
  "The coaster collection under the glass top includes every bar in the county and one that has not been located.",
  "The pool table is level, which is more than anyone here can say, and the balls are racked for a game of nine.",
  "Behind the bar, a mirror reflects the room as it was last Friday, and the Friday crowd are all looking very pleased.",
];
const MALL = [
  'The food court still smells of cinnamon. There is no cinnamon. We have checked.',
  "The escalator is still going up, in the sense that it tries every time you step on.",
  "The directory map says 'You are here' at an entrance that has since been eaten by a hill. The arrow is very sure.",
  "The kiddie carousel in the atrium turns, one slow circle at a time, and plays a song that has been in everyone's head for two centuries.",
  "Mannequins in the department store window are arranged in a scene of a picnic. Their expressions have not changed, but their positions have.",
  "The piped music has been looping since the day of the war. It is the only thing in the mall that has not sold anything.",
  "A big banner reads 'Grand reopening!' The grand reopening has been repeated for two hundred years, with growing confidence.",
  "The wishing fountain by the food court is full of coins and, near the back, a very small plastic fish, doing very well.",
  "The mall cop's golf cart is parked outside the pretzel stand with the key in. It starts, and it is always ready to chase a rumor.",
  "The kiosk in the middle sells phone cases. Every case is empty, and every case is shaped like something the owner once loved.",
];
const STADIUM = [
  'The scoreboard is frozen at 0 to 0, bottom of the ninth, and the home team hopes it stays that way.',
  'The stands are full and nobody is moving. It is a very polite crowd.',
  "A lone vendor's cart stands in the concourse. Do not read the price.",
  "The trophy case is empty but for a small plaque: 'Participation.'",
  "The seats are numbered in a long, neat sweep. Section 112 has one seat down, a lone cushion, and a drink in the holder.",
  "The stadium organ plays a single, hopeful note before every home game. The game is imaginary, and the note is very good.",
  "A banner on the side wall promises a championship 'next year'. It has been 'next year' for as long as there have been years.",
  "The jumbotron plays a loop of a kiss, a wave, and a very confused dog. The dog gets the biggest cheer from the empty stands.",
  "The hot dog stand has a sign: 'Two for one, today only.' Today is the best day for it, and tomorrow is a rumor.",
  "A foul ball is lodged in the net behind home plate, as if the game had paused to think about it.",
];
const TRANSIT = [
  'The next train is delayed. The board has said so for two hundred years, with admirable consistency.',
  'The last stop on the line is a stop nobody got off at. The announcer still names it, politely.',
  'A single umbrella hangs on the platform bench. It is dry. It is always dry.',
  "The ticket gate swallows a coin and opens with a thank-you. There are no trains, but the manners have survived.",
  "A busker's guitar case is open on the platform, and a small crowd of rats has gathered to listen in an orderly fashion.",
  "The map of the line has a smudge over the final station, where a thumb has pointed to it and said 'here'.",
  "Mind the gap, says the speaker, and everyone does, for the gap has become very large and very interested.",
  "The lost and found box on the platform contains one hat, a single glove, and a small, neat urn labeled 'pending'.",
  "A newspaper on the bench carries the headline 'DELAYS EXPECTED'. It is yesterday's, and it is, in a way, still correct.",
  "The escalator down to the tracks runs at half speed, and keeps pace with whatever is on it.",
];
const BUS = [
  'The bus still runs its route, they say. Nobody has seen the driver, only the doors opening at each stop for no one.',
  'A tattered ad on the shelter promises that the future will be here shortly. It was more punctual than the bus.',
  "The timetable on the pole lists a bus at 7:42. A very faint sound of an engine arrives at 7:42 each morning and leaves without stopping.",
  "A seat on the shelter bench has been warmed all day by something. It was not there when you looked, and it is not there now.",
  "The 'Next stop' sign on the dashboard says 'Home'. The driver, wherever they are, is on the way.",
  "A single transfer ticket has been tucked behind the shelter glass, good for two hours. The two hours are almost up.",
  "The bus window has a child's handprint, and a smaller one next to it, and a very large one at the top.",
  "A paper cup rolls slowly along the aisle of the empty bus, always toward the back, and back again.",
  "The route map has been marked with a pencil line through the stops that no longer exist, which is all of them but one.",
  "The stop request cord is pulled, and the bell dings. The bus slows, the door opens, and nobody has ever seen what got off.",
];
const AIRPORT = [
  'The runway lights come on at dusk. They are on a timer. The timer does not know how this ends.',
  'Departures: all of them. Arrivals: none. The board is uncharacteristically honest.',
  'The lost luggage office has a very long line of luggage and no one in it.',
  "The security tray still holds a belt, a coin and a small, polite note: 'I had nothing to declare.'",
  "The gate announcement says 'Final boarding call for passenger Dolores.' She has been paged for two hundred years and is probably relaxing in the bar.",
  "A neck pillow lies on the seat in Terminal B, still holding the shape of a head and a very long sleep.",
  "The duty-free shop is fully stocked with perfume in the shape of small planes. They smell of long, lazy afternoons that have not been tried.",
  "The baggage carousel turns slowly, bringing one lone suitcase around again and again. Nobody has dared to look inside, and it has grown fond of the attention.",
  "The windsock on the field points steadily in a direction nobody has bothered to name.",
  "A paper cup of coffee on the check-in desk has a lipstick mark and a boarding pass folded under it, seat 14A, never claimed.",
];
const SHIP = [
  'The ship\'s bell rings on the hour, though the sea has gone elsewhere.',
  "The harbor master's log ends mid-sentence: 'a very large wave of'.",
  'The lifebuoy on the rail has a name painted on it that is not the name of any ship in this harbor.',
  "A seagull stands on the bow, stern and unmoving, as if keeping the log. It has been on watch since the tide went out.",
  "The crew's mess table is still laid, and the soup has stayed on the right side of the bowl through every roll of the sea that never came.",
  "The anchor chain runs down into sand, a very long link at a time, and has hold of something that is not the bottom.",
  "A compass in the wheelhouse points not north, but at the nearest bar, which is faintly reassuring.",
  "The cargo manifest lists forty crates of 'assorted'. The crates have been opened, and the assorted has been dealt with.",
  "The pilot's chair has a seat cushion in the shape of a very patient captain, and a tea stain from his last order.",
  "The ship's cat has been ashore for two centuries and refuses to give back the bridge.",
];
const FUEL = [
  "Pump 3 still has a 'Pay Inside' sign. Inside is a long way away.",
  "The mechanic's bay has a car on the lift. It has been 'almost ready' for two hundred years.",
  'The air pump still works. It has been filling a tire that is no longer there with pure, meaningless confidence.',
  "A hand-lettered sign taped to the pump reads 'Premium is just regular with confidence.' Both have run dry, with great confidence.",
  "The coffee in the pot behind the counter has been 'fresh' since the day of the war. It is now more of an argument.",
  "A rack of road maps stands by the till, every one folded wrong, and every one of a country that has since rearranged itself.",
  "The squeegee bucket by the pump is full of clean water. Somebody still cleans windshields here, for nobody, and charges nothing.",
  "The air freshener on the rack shaped like a pine tree is the only thing within a mile that still smells like something.",
  "A sign in the window says 'Restrooms for customers only.' The restrooms are open to all, and have a very strong feeling about it.",
  "The price board reads 1.99 for every grade, and has done for two centuries, without inflation, which is a record of its own.",
];
const PARK = [
  "The park bench plaque reads 'In loving memory of Gerald, who loved this bench.' Gerald is still using it.",
  'The swings move on windless days. Only slightly. Go around.',
  'A founder stands in the weeds with a traffic cone on his head. The cone is also history now.',
  "The picnic table has a note carved in it: 'Meet here when it's over.' It is not clear who is meant to arrive.",
  "A very small sign in the flower bed says 'Please keep off the grass.' The grass is the only thing that has.",
  "The duck pond has a notice about feeding bread. The ducks have since formed a council and have taken a position.",
  "A jogger's path runs in a perfect loop around the pond. Fresh footprints are on it every morning, and none lead out.",
  "The playground slide is shiny where children once went down, and shinier where something else has been going up.",
  "A kite is caught in the top of the oak, red and yellow, and it still tugs on windy days as if somebody on the ground were holding the string.",
  "The bandstand has a sign: 'Concert on Sunday.' The Sunday is long gone, but a very faint tuba is warming up.",
];
const FOUNTAIN = [
  'The fountain is full again, with something. We do not recommend asking.',
  'Coins glint in the dry basin. Wishes were made here. The management regrets the outcome.',
  "The statue in the middle pours water from a jar, and the jar is empty, and the statue is pouring anyway, with great sincerity.",
  "A little plaque says 'Donated by the class of 1962.' The class has since reconvened in the basin, in a very quiet way.",
  "The pool is the exact green of a lime that has seen things. A coin on the bottom has been there for a century, glowing faintly.",
  "Three stone dolphins are spitting at each other, which is how the fountain's designer wanted it, and also what the weather has done.",
  "A hand-written sign by the basin says 'No swimming, no wishing, no reading the water.' Everyone has done at least two.",
  "At noon the fountain coughs, sends up one small arc, and falls silent. Everybody applauds, and nobody is there.",
  "The tiles at the bottom spell a word in mosaic, but half of it has been taken for souvenirs, so it now says 'WE'.",
  "A ring of pigeons stands around the rim, looking in. It has been going on for some time, and nobody wants to be the first to ask.",
];
const CACTUS = [
  'The cactus is the only living thing for miles that does not mind. A visitor gave it a small hat, and it has kept it.',
  'Somebody has been watering the cactus. There is no water. We are worried.',
  "The cactus has a bullet hole, a bottle cap, and a sticker that says 'I survived the desert.' It means all three.",
  "A tiny sign at the base reads 'Please do not hug.' The cactus has been following this rule more strictly than anyone.",
  "The cactus is leaning slightly to the left. It has been leaning that way for forty years, and says it has its reasons.",
  "At dusk the cactus puts out one white flower, which lasts a single night. A few travelers have stayed up for it, and have not spoken of it since.",
  "A coyote sits in the cactus's shade every afternoon, and neither has said a word, and each is happy with the arrangement.",
  "Somebody has painted a smile on the biggest cactus in town. It has outlasted three coats of paint and two opinions.",
  "The cactus holds a small flag, which was left there for a joke that has since gone very quiet.",
  "A pair of old boots stands by the roots, left for a traveler who never came, and now filled with sand, and a very tiny cactus.",
];
const GOV = [
  'The paperwork is still in progress. A form for the form is on the desk, and the stamp is warm.',
  'The flag was lowered at sunset and never raised again. Nobody has found out who is holding the rope.',
  "The clerk's window has a sign: 'Back at 1.' The clock on the wall agrees, which is not helpful.",
  "A queue of numbered tickets waits at the counter. The next one up is 0, and nobody has been brave enough to call it.",
  "The notice board lists 'Permits, licenses, and complaints' in that order, and the last one has a very long line, all of it written.",
  "A rubber stamp on the desk reads APPROVED. The pad beside it is still wet, and the paper is still blank.",
  "The portrait of the mayor has been turned to face the wall, and underneath, a new one has been painted, in crayon, of a very big dog.",
  "A very patient plant stands in the office window with a name tag reading 'Deputy Director'. It has been promoted twice.",
  "The filing cabinet is labeled 'Miscellaneous.' It is the most honest drawer in the building.",
  "The suggestion box outside the records office is sealed with a padlock and a sign: Please submit suggestions in triplicate. It is full.",
];
const BADGE = [
  "The sheriff's office keeps a very old, very patient dog at the door. The collar says 'Deputy'.",
  'The cells are unlocked. Every one of them has a mug on the bunk. Nobody is quite brave enough to ask whose.',
  "A coffee ring on the desk blotter marks the exact spot where the last sheriff put his cup down. It is the only unsolved case.",
  "The wanted posters on the wall have all been crossed out, in one hand, and one has been signed 'Sorry, my mistake.'",
  "A ticket book sits open on the counter with a fine for 'parking in a very bad way'. The car is the only one left on the street.",
  "The radio on the desk mumbles 'All units, all units' every hour. The units have not replied, but the radio is very patient.",
  "A jar of donuts on the counter is a hundred years old and has been evidence, ever since.",
  "The sign over the door says 'To protect and to serve.' The second half has been handed over to a very friendly raccoon.",
  "The lineup room has a height chart on the wall, and a very small criminal has measured in at one inch above the line.",
  "A jail cell has a deck of cards laid out in a game of solitaire, one move from winning, and the winning move has been left for you.",
];
const FIRE = [
  'The fire pole is still polished. The bell rang once on the first day and has been embarrassed ever since.',
  'A fire truck sits in its bay, running, with nobody at the wheel. It has been on its way to the same fire for two centuries.',
  "The firehouse dalmatian is a statue now, and has been politely turned to face the road, which it prefers.",
  "A hose hangs in a long, neat loop, still wet at the end. Nobody has said what it was last aimed at.",
  "The station chili pot is still on the stove. The ladle is in the pot. The pot has been waiting a long time for the alarm.",
  "The duty board has names chalked in for every shift. They are all marked 'present', in a very steady hand.",
  "A calendar on the wall has a different local hero for every month, and the last month is the one with a very large hat.",
  "The lockers each hold a helmet and a boot, and all the boots are in neat pairs by the door, ready to run.",
  "The pole has a worn patch the exact shape of a person's two hands, and it is the only polished thing in the building.",
  "An old brass bell hangs by the garage door with a sign: 'Ring if you need us.' It has been rung. It is still ringing, very faintly, in the next valley.",
];
const COLUMN = [
  'Four columns stand holding up nothing, and they are very proud of it.',
  'The portico is intact. The building it introduced has gone elsewhere.',
  "A pigeon sits on the highest column as if it had been given the job. It has not asked for a raise.",
  "Graffiti on the third column reads 'Kilroy was here.' Beneath it, in another hand: 'So was everyone else.'",
  "The columns lean toward each other, ever so slightly, as if to exchange a secret about the roof.",
  "A single arch stands over a patch of nothing, at the exact angle at which a very important person once walked under it.",
  "Someone has hung a hammock between two columns and is very rarely seen to be in it.",
  "The capital of the nearest column has a small garden growing in it, with a gnome, and a very small flag.",
  "The inscription on the base is in a language that has since gone to bed. The last line is a date, and the date is circled.",
  "A line of columns follows the old road for half a mile, each one a little shorter, as if bowing out one by one.",
];
const MUSEUM = [
  "The exhibit labels have outlasted the exhibits. 'Do not touch' has never been more reasonable.",
  'The dinosaur in the lobby lost a rib and gained a hat. The staff are divided.',
  'The gift shop is in perfect condition. This is the most disturbing thing in the building.',
  "A sign on the case says 'Please do not tap the glass.' Every inch of it has been tapped, with a reverence that is almost touching.",
  "The audio guide is still going, and it is somewhere in the middle of the twentieth century, speaking very slowly for the sake of the visitors.",
  "A velvet rope marks off an empty plinth with the label 'On loan.' The loan has been called in, and the plinth has not got over it.",
  "The cafeteria's last scone is on display in a case marked 'Staff pick'. It is, historically, the best exhibit.",
  "A guard's chair stands at the end of every gallery, and in each of them a very old hat sits quite still.",
  "The coat check has a ticket for every coat. All of them are still hanging, waiting for someone to come back, and have started a book club.",
  "An exhibit called 'The Modern Age' has a cracked screen, a tin can, and a sign that says 'Please be patient with the display.'",
];
const STATUE = [
  "The plaque has worn off, so everyone picks their own hero. At the moment it is Gerald.",
  'The statue has been pointing at something for two hundred years. Everyone has looked. It is not that.',
  "A traffic cone has been placed on the statue's head so often that the statue has begun to wear it in a dignified way.",
  "The statue holds a book in one hand. The pages have been turned, one at a time, by the wind, and it is now on the last.",
  "Pigeons have given the hero a green coat. It is the most tasteful thing anyone has done for him in centuries.",
  "A plaque at the foot reads 'Never retreat.' The statue has not, but the plinth has been moving slowly backward for years.",
  "The statue's hand is held out for a handshake, and a small dried flower has been put in it by someone who thought it was the polite thing.",
  "Somebody gave the bronze horse a very small blanket for winter. It is neatly mended each year, and nobody sees who mends it.",
  "The face has worn so smooth that it is now everyone's grandfather, depending on the light.",
  "The statue's eyes are looking at the ground, and a very small sign has been put there: 'Dropped something?'",
];
const MONUMENT = [
  'They built it so we would never forget, and then, with great discipline, we did.',
  'The inscription is mostly gone. What is left says: IN HONOR OF, and then a gap the size of a person.',
  "The names go on for two hundred feet, and at the very end, in a different hand, is a short line: 'And all the others.'",
  "A flame burns at the center that no one lights. It has been going out, and coming back, for as long as anyone has been watching.",
  "Wreaths are laid at its base every spring. They are of tin and wire, and the person who lays them has a very steady step.",
  "The monument has a visitor's book. The last page says, in careful letters, 'We came, we saw, we will be back.' The ink is still wet.",
  "The base was meant to hold a bronze crowd. The crowd was stolen, and the base has been holding its breath since.",
  "At sunrise the shadow of the great spire points to a small stone nearby, which says, quietly, 'Here.'",
  "A stone bench opposite has been worn into two curves by two sets of knees, which come every day, and say nothing.",
  "The inscription reads 'THEY GAVE EVERYTHING.' Beneath it, a small hand-scratched note says 'Keep the change.'",
];
const ART = [
  "The sculpture is a ring of steel the artist called 'Continuity'. It has been hit by many things and has stayed round out of spite.",
  'The mural has weathered into something better than what was painted, and a great deal stranger.',
  "The sculpture is described by its plaque as 'Untitled'. Over the years, passers-by have supplied nineteen titles, and all are in use.",
  "A giant steel flower rusts in the sun. A bee has moved into the middle, which finally completes the work.",
  "The painting in the lobby is a perfect white square. A very small note beside it reads: 'It was not blank when I came in.'",
  "The mosaic of a thousand tiles shows a great, kind face. A single tile is missing from the eye, so it winks.",
  "An abstract figure of twisted pipes has been named 'The Committee' by the locals. It looks very much like it is still deciding.",
  "The sculpture garden has one piece that moves a little each night. The curators have kept it out of the catalog and in the lead.",
  "A neon sign in the gallery window says 'Think.' Only the T and the K are lit, and they seem to be getting on very well.",
  "The artist's signature has been carved in the corner, very large, and under it someone has put 'Thanks for nothing, with love.'",
];
const RUINS = [
  'It was ancient before the war. The war only added the part with the scorch marks.',
  'The stones have been stacked and unstacked so many times that they have started to look like they are enjoying it.',
  "A very old doorway stands alone in a field, with the door still on its hinges, and it has been opened so many times it is now one of the sights.",
  "Archaeologists left a trowel and a flask of tea on a flat stone. The tea is cold, the trowel is not, and nobody will explain it.",
  "A sign explains that the ruin is protected. The protection has been of the most conscientious kind, with a very large dog, and a very deep hole.",
  "The mosaic floor shows a banquet, in which every guest is looking at the door, as if they had heard something.",
  "Someone has tidied the rubble into rows. It looks like a garden, or like an army, and has not decided.",
  "The oldest wall has a heart scratched on it, with two sets of initials, and a recent hand has added a third.",
  "Ivy has covered the arches and climbed to the top, from which it has a lovely view of the next ruin.",
  "A single column from the temple has been used as a hitching post for a very long time. The horse has long gone, but the knots remain.",
];
const CASTLE = [
  "The drawbridge is up and the sign says 'out for lunch'. The lunch was in the thirteenth century.",
  'The cannon points at the old town. It has been aimed at the same bakery for three hundred years, which is the bakery\'s problem.',
  "The moat is dry, and the sign beside it says 'No fishing.' It has been very well observed, and there is no longer any argument.",
  "The great hall has a very long table, set for a banquet, and every goblet is full of dust that has been politely poured.",
  "The tower flag is raised each morning by a hand that has not yet been seen, and lowered again, with a salute, at night.",
  "Arrows are still stuck in the gate, in a neat pattern that spells out a word. The word is 'Boo.'",
  "The dungeon has a small 'Employee of the Month' plaque, and under it a name that has been scratched out and written in again many times.",
  "The portcullis comes down every night at ten, with a great clang, and comes up at dawn. The mechanism is not known to anyone.",
  "The old dining hall has a menu on the wall: 'Boar, boar, and more boar.' A very small boar is looking at it, and is not keen.",
  "The castle's well is very deep. If you drop in a coin, you will hear it hit the bottom, and then, after a while, a polite 'Thank you.'",
];
const FACTORY = [
  'The shift whistle still blows at five. Nobody comes out. The whistle is a patient creature.',
  'The assembly line still holds half of a thing. We do not know which half.',
  'A sign counts the days since the last accident. It reads zero, and it has read zero for a very long time.',
  "The suggestion box by the gate is full. The top note reads 'Fewer smokestacks, more windows.' It has been underlined by a very large hand.",
  "The break room clock is stopped at the exact minute of the lunch bell. The sandwiches on the table have since become the factory's best work.",
  "A conveyor belt carries a single, perfect bolt past the same worker's glove, which has dropped it, and picked it up, ever since.",
  "The loading dock has a sign: 'Deliveries at the back.' Something has been delivered, and it is in the back, and it is quite large.",
  "The safety poster shows a stick figure who has made a series of very bad decisions. The poster has been vandalized in his defense.",
  "The time clock still takes your card. It punches a hole and says 'Thank you for your service' in a voice that has seen better shifts.",
  "A sign over the door says 'Mind your head.' Several heads have done just that, and are on the shelf, in a row, in their hats.",
];
const LAB = [
  "The whiteboard says DO NOT MIX and then, in a different hand, 'too late'.",
  'A sticky note on the fume hood reads: if you can smell this, we owe you an apology.',
  "A coffee mug on the bench says 'World's Okayest Scientist.' It is full of something that is not coffee, and is not okay.",
  "The sample fridge has a label: 'Do not eat. We mean it this time.' The fridge is very slightly ajar, and very quiet.",
  "The lab rat's cage is open, with a very small tie hanging on the door and a note saying 'Gone to the board meeting.'",
  "A notebook open on the desk lists results in a neat column. The last entry reads: 'Hypothesis confirmed. Regret pending.'",
  "The centrifuge is still spinning, slowly, at a speed that cannot be good for it. It has been at this for years, and is quite calm.",
  "A sign over the door says 'Safety goggles required.' Every pair on the hook is cracked in the same place.",
  "The incubator hums a little tune. Whatever is in there has been waiting a long time, and is rumored to have learned the words.",
  "A whiteboard shows an equation with an arrow to a drawing of a very large explosion, and under it: 'Not to scale.'",
];
const FARM = [
  'The tractor sits in the middle of a field as if the farmer had just stepped away. The field has been waiting ever since.',
  'The scarecrow has been given a very stern hat. Whatever it is guarding has stopped being scared.',
  "The scarecrow has a book in one hand. The crows have been listening, and some have been sending in questions.",
  "A rusty pump still gives a cup of water if you work the handle ten times. The cup is cold, and you will not be asked how you feel about it.",
  "A hand-painted sign at the gate reads 'Eggs, honey, advice.' Only the advice is still in stock, and it is mostly about the weather.",
  "The barn has a very large hole in the roof, and a very large cow in the hole, which has not made any announcement.",
  "The rows of corn are still in perfect lines, and each ear has a very small face on it, which turns to follow you.",
  "A tractor tire has been turned into a flower bed, and the flowers are the first color anyone has seen all week.",
  "The farmer's boots stand on the porch, filled with rain, with a tiny frog in the left one, and a note on the right: 'Mine.'",
  "A weather vane shaped like a rooster points steadily at the house, which is a very bad sign, or a very good one.",
];
const HAZMAT = [
  'The warning signs have faded, but the sirens remember. They test themselves at noon.',
  'A rack of gas masks hangs by the door. Each has a name on it. One is missing, and the hook is still warm.',
  "A sign on the fence says 'Danger: Keep Out.' Underneath, in marker: 'We mean it, and also, hello.'",
  "The decontamination shower still runs, in the sense that it drips, in the sense that it is cheering for you from a long way off.",
  "A yellow suit hangs on a hook with a little tag: 'Medium. Slightly used. Please return.' The hook is warm.",
  "The barrels in the yard are neatly stacked and neatly labeled. One of the labels says 'Do not open', and another says 'Seriously.'",
  "A Geiger counter on the gate clicks, once, as you pass. It clicks again, a little faster, when you look back.",
  "A hand-drawn map on the wall marks the safe route with a green line. The line goes straight into a wall, and out the other side.",
  "The siren lets out one short, apologetic note at midnight each night, like a cough in church.",
  "A first aid kit by the gate is full of unlabeled bottles and a sticky note that says 'Choose wisely.'",
];
const CLOCK = [
  'The clock stopped at 10:17, and every clock in the district has politely agreed.',
  'The hour bell rings thirteen. Residents have decided that is the right number.',
  "The clock face has a crack across it that looks like a smile, and the hands are pointing at the best of times.",
  "A tiny door in the base of the tower opens at noon, and a single wooden figure steps out, looks at the sky, and goes back in.",
  "The town's watches are all set by this clock. The town's watches have all been broken for two centuries, but they are very punctual in their way.",
  "A pigeon nests in the number 6, and the number 6 has been much improved by the arrangement.",
  "The pendulum swings once a week now, for reasons nobody has looked into, and the week has been better since.",
  "A sign at the base says 'Meet me under the clock.' A line of someone's initials runs up the wall, all very patient.",
  "The bell has a crack in it, and rings a note that has been described as 'a sigh with a bit of metal in it.'",
  "The clock gains a minute each year, so that it is, by now, a good two hundred minutes early, and is rather pleased with itself.",
];
const LIGHTHOUSE = [
  'The lamp sweeps the dry plain every night, warning off ships from a shore that moved.',
  'A very old keeper polishes the lens each evening. If you ask, he says the ships are late.',
  "The lamp room has a kettle, a chair, and a very good view of the dry sea. The kettle is on, and nobody has seen a flame.",
  "A logbook on the stairs lists every ship that passed. The last entry reads 'None. But thanks for asking.'",
  "The foghorn sounds once at dusk, a long, low note of a sort that is not found in nature, and the gulls bow their heads.",
  "Spiral stairs, two hundred and eleven steps, and a sign at the top that says 'You could have taken the elevator.' There is no elevator.",
  "The beam sweeps past a lone rowboat in the dust, and a lone figure stands up in it, waves, and sits back down.",
  "The keeper's cottage has a table set for one, and a candle in the window, and a very small cat on the sill who has been entrusted with the sea.",
  "A brass plate in the lamp room reads 'Keep this light burning.' A very old hand has polished the plate, and nothing else.",
  "A brass telescope on a tripod points out to nothing, and a card beside it reads: 'See the horizon. It is still there.'",
];
const RADIO = [
  'A voice is still on the dead frequency, reading the weather for a day that never came.',
  'The antenna hums a tune. It is almost familiar.',
  "The studio sign says ON AIR, and it is lit, and the microphone is warm, and the chair is turned toward the door.",
  "A turntable in the booth spins an empty groove, very quietly, and from the speaker comes a voice saying 'And now, a word from our sponsor.'",
  "The tower blinks red at night, in a pattern that has been decoded by locals as 'We are still here', or 'Please send snacks.'",
  "A handwritten request on the DJ desk reads 'Play something nice for the folks out there.' A cup of tea waits beside it.",
  "The call sign is painted on the door, in letters that are very proud and very faded, and a small bird has been given the shift.",
  "Static on the dial forms a very faint tune, and the tune has been requested by a very patient listener, forty times.",
  "The weather map on the studio wall has a sticky note on it that says 'Chance of everything.'",
  "A listener's letter on the console says 'We loved the show. Please come back.' It is signed by the whole town, and answered, in a way, every night.",
];
const OBSERVATORY = [
  'The telescope points at one patch of sky. Whatever it found there, it has not been willing to say.',
  'A star chart on the wall has one new star circled in red, and a single word: finally.',
  "The dome opens at dusk, with a grinding noise like a great stone yawn, and shows a sky that has not been so clear for ages.",
  "A logbook on the desk records every night of clear sky, in a neat hand. The last page reads: 'All of them.'",
  "A little brass plate on the telescope says 'Do not look directly at the sun.' Good advice for a scope in this age, and for a sun in this age.",
  "Someone has taped a piece of paper to the eyepiece: 'Look, and then look away, and then look again.'",
  "The planetarium ceiling still shows the night sky, with every star in the right place, and one star, off to the left, that is a bit too keen.",
  "The gift shop sells glow-in-the-dark stars. They are still glowing, a little, in the dark, and it is a comfort.",
  "The astronomer's chair has been turned to face the door, as if a visitor had been expected, and was late, and was forgiven.",
  "A chalkboard shows a long calculation, ending in a very large circle drawn around the word 'Oh.'",
];
const WINDMILL = [
  'The windmill turns on, grinding nothing into flour with great dignity.',
  'The sails creak a very slow word. Someone has been reading them for a hundred years.',
  "The windmill's sails turn in the opposite direction from the wind, and nobody has had the nerve to tell them.",
  "A sack of flour leans by the door, labeled 'Do not leave out.' It is dry, and it is the finest flour in the county, and it was ground by nobody.",
  "The miller's cap hangs by the door, and the miller's dog has taken to wearing it on feast days.",
  "The grindstone turns, once a day, with a groan, and a very small cloud of dust, and a sense of honest work.",
  "There is a note on the millstone: 'Please do not feed the machinery.' The machinery has made no promises.",
  "Inside, a staircase spirals up past forty small windows, each with a view of a slightly different century.",
  "At dawn the sails cast a long shadow across the field that looks, for a moment, like the hand of a clock.",
  "A weathered sign reads 'Fresh bread, ask inside.' The bread is not inside, but the asking is very welcome.",
];
const HOTEL = [
  "The front desk bell is on the counter beside a sign that says 'Ring for service'. Nobody does, and the bell knows.",
  'Every door has a Do Not Disturb sign, and every door has been respected, in the sense that nobody has gone in.',
  'Room 237 is in the lobby. Do not ask the staff how.',
  'The pool is empty, but the lifeguard chair is still manned, in a manner of speaking.',
  "The lobby piano plays a slow tune on its own at five, and a small bell rings in time, and a luggage cart comes by to applaud.",
  "A breakfast buffet is still laid out in the dining room, in perfect order, and every tray is labeled 'Continental'. It is the most continental thing for a thousand miles.",
  "The 'Do Not Disturb' sign on room 9 is hung on the inside of the door, which is the sort of detail that makes people leave.",
  "The key rack behind the desk holds a hundred keys, all in their slots, and one is missing, and has been missing, with a note: 'Back soon.'",
  "The hotel's welcome sign says 'Free Wi-Fi.' The password is on a card at the desk, and it is 'sorry'.",
  "A little soap in every room is still wrapped. It is the only thing in the hotel that has not been disturbed.",
];
const THEATRE = [
  'The curtain is half drawn on a play with a very long intermission.',
  "The marquee spells out the final show: 'A WELL-EARNED ENCORE'. The audience was unavailable for comment.",
  "The ghost light is on at center stage, as it has been every night, and for the first time it looks relieved.",
  "A program on every seat promises a 'Special Guest Appearance'. Whoever it was has made a very late and very quiet entrance.",
  "The prompter's box has a script open to page 40, and a pencil, and a note that says 'Louder.'",
  "In the lobby a poster for the show 'The Long Goodbye' has a very enthusiastic review quoted: 'Could not stop watching.'",
  "The costume room is fully stocked. A rack of kings and queens waits in a corner, a little tired, and a little over the whole thing.",
  "The orchestra pit holds a row of music stands, each with a page open, and a very faint sound of tuning comes up from it at dusk.",
  "The box office window has a sign: 'Sold out.' It is the first time in history, and the booth looks very proud.",
  "A bouquet of dried flowers lies on the center of the stage, thrown by someone in the balcony, and caught by no one.",
];
const SCENIC = [
  "The overlook has a coin-operated telescope. It still takes coins, and it still shows the view as it used to be.",
  "The photo spot sign says 'Best view in town.' It is accurate. The competition is rubble.",
  "A sign at the lookout says 'Please stay behind the railing.' The railing has since moved on, and left a polite note.",
  "A postcard stand at the viewpoint still holds a hundred cards of the same view. It is the only version of the view that has stayed the same.",
  "The viewpoint has a bench, and on the bench a very small plaque: 'For those who stopped, and looked.' It is the only honest thing for miles.",
  "A coin-operated binocular offers three minutes of view for one cap. The view has gone up in price, and the cap has gone up in value.",
  "A picnic blanket has been left at the edge, in a pattern of red and white, perfectly folded, as though someone meant to come back.",
  "A trail marker points to 'Overlook, 0.3 miles', and then to the same overlook, a second time, in case you missed it.",
  "The guardrail at the lookout has been signed by a great many people, all of whom wrote 'Wow.'",
  "The sunset here has a very particular color, and is thought by some to be the best in the world, and by others to be a warning.",
];
const FISH = [
  'The fishing hole has one very old fish who has seen all of it and regrets nothing.',
  'A rod leans on the dock with a line in the water. The bait is gone. The fish are waiting, as a courtesy.',
  "A hand-painted sign reads 'World's biggest fish caught here.' It is not clear whether this is a boast or a warning.",
  "A bucket on the dock holds a rubber boot and a small, tired crab, and a note that says 'Catch of the day.'",
  "The bait shop is shut, but a sign in the window reads 'Worms: yes. Questions: no.' It is still very good advice.",
  "A tackle box lies open on the pier, every lure in its tray, and the biggest of them has a very small bite taken out of it.",
  "The fishing license on the wall is for one person, one fish, one day, and the day is circled in red.",
  "A very old heron stands on the dock every morning, and has not caught anything, and has, with great dignity, not minded.",
  "A hand-drawn map on a napkin shows the 'secret spot'. The spot is exactly where you are standing.",
  "The cooler by the bank is full of ice that never melts and one very satisfied cat.",
];
/** For anything else (and as a spare for everything): places with no clear purpose, told as what they feel like. */
const DAM = [
  'The spillway still roars at night with nothing to spill. The wall that held back a whole valley now holds back a very patient silence.',
  'Somebody left the gates open on the day of the war. The valley below has been a lake, a marsh and a rumor, in that order.',
  'The turbines hum when nobody is listening. Nobody has been able to find the switch, and nobody has volunteered to look.',
  'The walkway along the crest has a handrail on one side and a two-hundred-year-old argument on the other.',
  'The water behind it never came down. It simply stopped believing in the bomb, and settled in to wait.',
  "A 'Hard hats required' sign hangs at the entrance. A very old hard hat is on the post beneath it, very full of sunshine.",
  "The control room has a panel of a thousand switches, each labeled in a very neat hand. One says 'Do not.' It is the only one that has been flipped.",
  "Visitors' tours began at ten and ended at noon. The guide's voice is still on the intercom, saying 'And over here we have the water.'",
  "A fish ladder climbs the side of the dam, and a very determined fish is still at the bottom, giving it some thought.",
  "The warning siren is for 'rising water', and it has been tested every year. This year it was tested by the water.",
];
const BRIDGE = [
  'It still spans the gap, mostly out of stubbornness. The road on the far side gave up first.',
  'A toll booth stands at the near end. The sign says EXACT CHANGE ONLY, and something in the dark is taking it seriously.',
  'The cables hum in the wind like a tuning fork the size of a city. Crossing it is a matter of faith and a good pair of boots.',
  'Half the deck is gone, but the lane markings continue across the gap, perfectly straight, as if the road planned to catch up.',
  "A padlock fence on the rail is hung with a thousand little locks, each one a promise, and a hundred of them have been picked.",
  "The sign at the end says 'Weight limit: 5 tons.' Something much heavier has crossed, and the bridge has agreed not to mention it.",
  "A lone fisherman's chair sits at the center, a line in the gap below it, and the line is very long and very still.",
  "The lights along the span come on one at a time at dusk, and go on to the end, and stop, and sulk in the dark.",
  "A troll's toll sign reads 'No toll for the polite.' Many polite people have gone by, and gone unseen.",
  "The bridge hums at a particular note when the wind is from the west. A musician once tried to play along, and was asked to stop.",
];
const WATERWAY = [
  'The water runs the color of weak tea and steadier than anything else around. The fish are not worth discussing.',
  'The banks have gone back to reeds and rust. Something large has been using the old boat ramp, and not for boats.',
  'It floods when it rains and glows when it does not. Locals have stopped trying to guess which is worse.',
  'A line of shopping carts, tires and one entire car marks where the water used to be higher. The car has opinions about that.',
  "A small rowboat is tied to the bank by a very long rope. The rope goes into the water and does not come out.",
  "A sign on the bank reads 'No swimming', and a second, newer one reads 'No swimming. We mean it. Look at the sign.'",
  "The old lock still opens and closes, all night, in a long and patient routine, for boats that have been rumored.",
  "The tow path is worn by a thousand steady boots, and the newest prints are very small and very wet.",
  "A heron stands in the shallows like a small gray clerk, checking the water against a list.",
  "A message in a bottle floats past each evening. It always says 'Wish you were here', and it is always the same bottle.",
];
const OTHER = [
  'No sign, no door, no clue. It has the look of a place that mattered a great deal to exactly one person.',
  'It was a thing, once, with a purpose. The purpose has gone out for a walk and left no note.',
  'Whatever happened here was important, and a little embarrassing, and nobody has ever written it down.',
  'The bricks are warm in a way the weather cannot explain. Somebody has been leaning on them lately.',
  'A single chair stands in the middle of it, facing a wall that is no longer there.',
  'Nothing here is for sale, and nothing here is for free. Everything is on loan, for reasons unstated.',
  'Every scavenger who passed said it was empty. Every one of them looked back over a shoulder as they left.',
  'The building has the confidence of something that survived on purpose.',
  "There is a sign here that says 'Closed for renovation.' The renovation has gone very well, and the place is now something else altogether.",
  "A single shoe sits on top of the highest wall. Nobody has claimed it, and nobody has dared to climb up and ask.",
  "The place smells faintly of toast. It has smelled of toast for as long as anyone can say, and there is no toaster.",
  "Someone has drawn a chalk circle on the floor and written 'Stand here.' Those who have stood there say it was very nice, and left it at that.",
];

const FAMILIES: Record<string, string[]> = {
  hospital: HOSPITAL, dentist: DENTIST, pharmacy: PHARMACY, ambulance: AMBULANCE,
  church: CHURCH, cemetery: CEMETERY, holy: HOLY, school: SCHOOL, library: LIBRARY,
  house: HOUSE, apartment: APARTMENT, trailer: TRAILER, office: OFFICE, plaza: PLAZA,
  store: STORE, diner: DINER, bar: BAR, mall: MALL, stadium: STADIUM,
  transit: TRANSIT, bus: BUS, airport: AIRPORT, ship: SHIP, fuel: FUEL,
  park: PARK, fountain: FOUNTAIN, cactus: CACTUS, gov: GOV, badge: BADGE, fire: FIRE, column: COLUMN,
  museum: MUSEUM, statue: STATUE, monument: MONUMENT, art: ART, ruins: RUINS, castle: CASTLE,
  factory: FACTORY, lab: LAB, farm: FARM, hazmat: HAZMAT, clock: CLOCK, lighthouse: LIGHTHOUSE, radio: RADIO,
  observatory: OBSERVATORY, windmill: WINDMILL, hotel: HOTEL, theatre: THEATRE, scenic: SCENIC, fish: FISH, dam: DAM, bridge: BRIDGE, waterway: WATERWAY, other: OTHER,
};

/** Which pool each map icon draws from. */
const FAMILY_OF: Record<string, string> = {
  hospital: 'hospital', medkit: 'hospital', caduceus: 'hospital', bandage: 'hospital', heartbeat: 'hospital', crossheart: 'hospital', lifestar: 'hospital', syringe: 'hospital',
  tooth: 'dentist', pill: 'pharmacy', capsules: 'pharmacy', medbottle: 'pharmacy', ambulance: 'ambulance',
  church: 'church', bell: 'church', cross: 'cemetery', mosque: 'holy', cathedral: 'holy', temple: 'holy',
  school: 'school', gradcap: 'school', book: 'library',
  house: 'house', houses: 'house', smallbuilding: 'house', apartment: 'apartment', trailer: 'trailer',
  skyscraper: 'office', officeslab: 'office', twintowers: 'office', artdeco: 'office', glasstower: 'office', curvedtower: 'office', campus: 'office', officepark: 'office', cluster: 'office', tower: 'office', plaza: 'plaza',
  cart: 'store', basket: 'store', bag: 'store', fork: 'diner', mug: 'bar', mall: 'mall',
  stadium: 'stadium', arenaflags: 'stadium', standsflags: 'stadium', bowlflags: 'stadium', pitch: 'stadium', track: 'stadium', ball: 'stadium', trophy: 'stadium',
  subway: 'transit', tram: 'transit', railcross: 'transit', bus: 'bus', plane: 'airport', ship: 'ship', anchor: 'ship', lifebuoy: 'ship',
  car: 'fuel', pump: 'fuel', wrench: 'fuel',
  tree: 'park', leafytree: 'park', pinetree: 'park', palm: 'park', lamp: 'park', tent: 'park', mountain: 'scenic', camera: 'scenic', fountain: 'fountain', cactus: 'cactus',
  capitol: 'gov', shield: 'gov', flag: 'gov', badge: 'badge', firebadge: 'fire', helmet: 'badge', column: 'column', arch: 'column',
  museum: 'museum', statue: 'statue', monument: 'monument', ringart: 'art', star: 'art', ruins: 'ruins', castle: 'castle', cannon: 'castle',
  factory: 'factory', beaker: 'lab', tractor: 'farm', gasmask: 'hazmat', clocktower: 'clock', lighthouse: 'lighthouse', radiotower: 'radio', observatory: 'observatory', windmill: 'windmill',
  bed: 'hotel', key: 'hotel', skeletonkey: 'hotel', theatre: 'theatre', fish: 'fish', hooverdam: 'dam', bridge: 'bridge', sydneybridge: 'bridge',
};

/**
 * What the name itself says the place is (a dam, a hospital, a mosque, a power station), in the order that settles overlaps: the specific kinds first, the general ones
 * (a building, a house) last. The icon of a place the name does not explain is picked at random, so the story never follows it.
 */
const NAMED: [string, RegExp][] = [
  ['dam', /\b(?:dam|levee|spillway|weir|dike|reservoir|represa)\b/],
  ['bridge', /\b(?:bridge|viaduct|overpass)\b|br[uü]cke/],
  ['lighthouse', /\b(?:light ?house|lighthouse|beacon|island light|light station|faro)\b|\blight$/],
  ['hazmat', /\b(?:power (?:plant|station)|powerhouse|nuclear|reactor|refiner(?:y|ies)|desalination|treatment plant|sewage|incinerat|waste|hydro(?:electric)?|thermal power|solar (?:park|farm|power)|wind farm|substation|usina)\b/],
  ['gov', /\b(?:h[oô]tel de ville|supreme court|high court|magistrates?(?:'s)? court|court of|law courts?|palace of justice|justice complex)\b/],
  ['hospital', /\b(?:hospital|hospitalier|h[oô]pital|krankenhaus|ospedale|clinic|klinik|infirmary|sanatorium|asylum|hospice|quarantine)\b/],
  ['dentist', /\b(?:dental|dentist|orthodont)/],
  ['pharmacy', /\b(?:pharmacy|apothec|chemist|drug ?store)\b/],
  ['fire', /\b(?:fire (?:station|department|house|brigade)|firehouse|feuerwehr|bomberos|pompiers?)\b/],
  ['badge', /\b(?:police|precinct|sheriff|gendarmerie|polizei|polic[ií]a|jail|prison|correctional|penitentiary|comisar[ií]a)\b/],
  ['holy', /\b(?:mosque|masjid|synagogue|temple|pagoda|shrine|gurdwara|monastery|vank|mission|tekke|dargah)\b/],
  ['church', /\b(?:church|chapel|cathedral|basilica|abbey|minster|kirche|chiesa|iglesia|[eé]glise|kirk|parish|oratory|convent)\b/],
  ['cemetery', /\b(?:cemetery|cimeti[eè]re|friedhof|graveyard|necropolis|cementerio|cimitero|burial|tombs?|mausoleum|catacombs?|memorial park)\b/],
  ['library', /\b(?:library|biblioth[eè]que|biblioteca|bibliothek|archives?)\b/],
  ['museum', /\b(?:museum|mus[eé]e|museo|gallery|galerie|aquarium|exhibition|planetarium)\b/],
  ['observatory', /\b(?:observatory|astronom|telescope)/],
  ['lab', /\b(?:laborator(?:y|ies)|lab|research (?:centre|center|institute)|science (?:centre|center))\b/],
  ['school', /\b(?:school|college|universit(?:y|é|ät)|academy|institute|kindergarten|escola|escuela|[eé]cole|schule|campus)\b/],
  ['hospital', /\b(?:medical|health ?(?:care|centre|center|campus|point)|mental health|oncology)\b/],
  ['theatre', /\b(?:theat(?:re|er)|opera|concert hall|auditorium|cinema|playhouse|amphitheat(?:re|er)|philharmon|music hall)\b/],
  ['stadium', /\b(?:stadium|stade|stadion|estadio|arena|ballpark|coliseum|colosseum|speedway|racecourse|velodrome|athletic|golf|rugby|cricket|tennis|sports|gymnasium|fitness|swimming|hippodrome|rowing|yacht club)\b/],
  ['hotel', /\b(?:hotel|motel|inn|resort|lodge|hostel|suites|guest ?house|b&b|ecolodge)\b/],
  ['airport', /\b(?:airport|airfield|aerodrome|airbase|air base|heliport|flughafen|a[eé]roport|aeropuerto|airstrip)\b/],
  ['ship', /\b(?:port|harbou?r|ferry|pier|dock|docks|wharf|marina|jetty|terminal)\b/],
  ['transit', /\b(?:railway|railroad|rail|station|metro|subway|tram|tramway|tunnel|bus|depot|junction|bahnhof|estaci[oó]n|stazione|gare|interchange)\b/],
  ['fuel', /\b(?:gas station|petrol|filling station|fuel|truck stop|service station|garage|car wash|auto (?:repair|parts)|motors?)\b/],
    ['castle', /\b(?:castle|ch[aâ]teau|palace|palais|fortress|fort|citadel|schloss|castello|alc[aá]zar|kasteel|burg|barracks|qasr|kremlin|royal palace)\b/],
  ['gov', /\b(?:capitol|parliament|city hall|town hall|courthouse|court house|state house|senate|congress|assembly|rathaus|ayuntamiento|ministry|embassy|consulate|government|palacio|forces station|air station|naval station|military|armed forces)\b/],
  ['factory', /\b(?:factory|foundry|mill|industrial|manufactur|works|brewery|plant|warehouse|refinery)\b/],
  ['farm', /\b(?:farm|ranch|orchard|vineyard|agricult|barn|dairy|stockyard|livestock|estancia|granja)\b/],
  ['windmill', /\b(?:windmill)\b/],
  ['radio', /\b(?:radio|television|tv|telecom|transmitter|antenna|mast)\b/],
  ['fountain', /\b(?:fountain|fontaine|brunnen)\b/],
  ['diner', /\b(?:restaurant|diner|grill|bistro|brasserie|steak ?house|pizzeria|trattoria|caf[eé]|cafeteria|eatery|cantina|bakery|deli)\b/],
  ['bar', /\b(?:bar|pub|saloon|tavern|taproom|cocktail|lounge|winery)\b/],
  ['mall', /\b(?:mall|shopping|galleria|marketplace|outlet|emporium|bazaar|souq|souk)\b/],
  ['store', /\b(?:market|supermarket|grocery|store|shop|mart|boutique|trading post|walmart|costco)\b/],
  ['plaza', /\b(?:plaza|square|piazza|plac)\b/],
  ['statue', /\b(?:statue|estatua|statua|standbild|sculpture)\b/],
  ['monument', /\b(?:monument|monumento|memorial|obelisk|column|cenotaph|arch)\b/],
  ['house', /\b(?:house|mansion|villa|manor|cottage|homestead|birthplace|residence|home|casa)\b/],
  ['office', /\b(?:tower|towers|skyscraper|headquarters|building|centre|center|complex|exchange|bank|financial|insurance|offices?|business)\b/],
  ['park', /\b(?:park|garden|gardens|zoo|reserve|forest|wilderness|trail|beach|island|bay|coast|woods|nature|campground|campsite|wetland|botanical)\b/],
];
const EDGE = '(?:(?<=[\\p{L}\\p{N}])(?![\\p{L}\\p{N}])|(?<![\\p{L}\\p{N}])(?=[\\p{L}\\p{N}]))';
const NAMED_RE: [string, RegExp][] = NAMED.map(([family, re]) => [family, new RegExp(re.source.split('\\b').join(EDGE), 'u')]);
const familyFromName = (name: string, category: string): string | null => {
  const n = name.toLowerCase();
  if (category === 'other' && /\b(?:river|creek|canal|lake|stream|falls)\b/.test(n) && !NAMED_RE.some(([, re]) => re.test(n))) return 'waterway';
  for (const [family, re] of NAMED_RE) if (re.test(n)) return family;
  return null;
};
/** When the name says nothing: what the category the place was filed under stands for. */
const CATEGORY_FAMILY: Record<string, string> = {
  park: 'park', medical: 'hospital', school: 'school', chapel: 'church', arena: 'stadium', lodging: 'hotel', guard: 'gov',
  fuel: 'fuel', transit: 'transit', market: 'store', cantina: 'diner', other: 'other',
};

/** The new lines for a map icon (empty for the famous ones, which have their own stories). */
export const sceneLinesFor = (icon: string): string[] => FAMILIES[FAMILY_OF[icon] ?? 'other'] ?? OTHER;

/** How many lines there are in all (the new ones). */
export const SCENE_LINE_COUNT = new Set(Object.values(FAMILIES).flat()).size;

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
  return h >>> 0;
};

/** Which pool of lines a place draws from (see sceneLine): what its name says it is, else what its category stands for, else (a personal address) its icon. */
export function sceneFamily(icon: string, name = '', category = ''): string {
  const named = familyFromName(name, category);
  if (named) return named;
  if (category && CATEGORY_FAMILY[category]) return CATEGORY_FAMILY[category];
  return FAMILY_OF[icon] ?? 'other';
}

/** One line for a place: from the pool of its kind (counted twice) and the older plain lines, picked by its id so it is always the same. */
export function sceneLine(icon: string, key: string, older: string[], name = '', category = ''): string {
  const own = FAMILIES[sceneFamily(icon, name, category)] ?? OTHER;
  const pool = [...own, ...own, ...older];
  return pool[hash(`${key}|scene`) % pool.length];
}
