// Places inside the lore towns: the buildings and landmarks the games and their stories name, put around the town they belong to. Where a town
// has a real-world place to stand on, they are placed around it by their positions in the game (Diamond City is inside Fenway Park; Goodneighbor is the
// old Scollay Square). The offsets are in meters east and north of the anchor, and give a plausible layout, not a survey: the games compress and bend
// their maps. Most stand on a real place of the same kind with a free Commons photo (`real`, named "Site (formerly Place)"); the few left as `s(...)`
// are story sites with no photograph, so no snapshot is offered, only a line of lore.
// Sources: the Fallout wiki's pages for each town (fallout.wiki).

import type { IconId } from './placeIcons';

export interface LoreSite {
  slug: string; name: string; icon: IconId; dx: number; dy: number; text: string;
  /** Stand on a real place: the nearest ordinary place to the spot (within 3 km) becomes this site, named "Site (formerly Place)", so it never floats on open water or empty ground. */
  on?: boolean;
  /** Stand on one named real place (by its Wikidata id, with where it is for when the metro's list does not hold it): the site takes its spot and is named "Site (formerly Place)". */
  real?: { qid: string; name: string; lat: number; lng: number };
}
export interface LoreTown { town: string; anchor: { lat: number; lng: number }; sites: LoreSite[] }

const s = (slug: string, name: string, icon: IconId, dx: number, dy: number, text: string, on = false): LoreSite => ({ slug, name, icon, dx, dy, text, ...(on ? { on } : {}) });

/** A site that stands on a real place picked for it (the offsets do not matter). */
const real = (slug: string, name: string, icon: IconId, text: string, qid: string, was: string, lat: number, lng: number): LoreSite => ({ slug, name, icon, dx: 0, dy: 0, text, real: { qid, name: was, lat, lng } });

export const LORE_TOWNS: LoreTown[] = [
  {
    town: 'Shady Sands, later the capital of the NCR (canon)',
    anchor: { lat: 33.8303, lng: -116.5453 },
    // fifteen places of the real Palm Springs and Palm Desert area stand in for the town's (the two airports are left as they are): each is a real place of the same kind, and the site is named for what it was
    sites: [
      real('ss-council-hall', 'Council Hall', 'capitol', 'Seat of the town government, and later of the whole Republic.', 'Q128032195', 'Palm Springs City Hall', 33.824, -116.5118),
      real('ss-vault-dweller-statue', 'Vault Dweller Statue', 'monument', 'A monument to the stranger who saved the town, near the Hall of Congress.', 'Q5469415', 'Forever Marilyn', 33.8233, -116.547),
      real('ss-presidential-mansion', 'Presidential Mansion', 'house', 'The official residence beside the Council Hall.', 'Q2256116', 'Elrod House', 33.79356, -116.51086),
      real('ss-dustys', "Dusty's Cantina", 'smallbuilding', 'A bar downtown.', 'Q125774408', '1501 Uptown Gastropub', 33.8433, -116.5472),
      real('ss-hospital', 'New California Republic Hospital', 'hospital', "The Republic's main hospital, downtown.", 'Q3049500', 'Eisenhower Medical Center', 33.7633, -116.406),
      real('ss-iguana-bits', "Son of Bob's Iguana Bits", 'smallbuilding', 'Iguana on a stick, a Bazaar tradition.', 'Q113456557', 'Grill-A-Burger', 33.75714, -116.39019),
      real('ss-bazaar', 'NCR Bazaar', 'smallbuilding', 'The trading heart of the town.', 'Q7988725', 'Westfield Palm Desert', 33.7235, -116.39508),
      real('ss-garden', 'Shady Sands Garden', 'tree', 'The original town garden and brahmin pen, from when it was a village.', 'Q5551958', 'Living Desert Zoo and Gardens', 33.69583, -116.37028),
      real('ss-hall-of-congress', 'Hall of Congress', 'capitol', 'The legislative chamber of the New California Republic, inside the Council Hall.', 'Q65052659', 'Acrisure Arena', 33.77917, -116.33889),
      real('ss-rawhide', 'Rawhide Saloon', 'smallbuilding', 'A saloon in the Bazaar.', 'Q111393560', 'Agua Caliente Resort Casino Spa Rancho Mirage', 33.81405, -116.40925),
      real('ss-stockmen', "Stockmen's Association Headquarters", 'smallbuilding', 'The brahmin barons have their headquarters downtown.', 'Q6464736', 'La Quinta Resort and Club', 33.6879, -116.31345),
      real('ss-westin-ranch', 'Westin Ranch', 'house', 'A ranch on the edge of downtown.', 'Q19461590', 'Empire Polo Club', 33.67981, -116.23726),
      real('ss-hubology', 'Church of Hubology', 'church', 'The Hub-born faith has a church downtown.', 'Q2583488', 'Forest Lawn Cemetery', 33.8154, -116.441),
      real('ss-radscorpion-cave', 'Radscorpion Cave', 'arch', 'A cave near the old settlement, home to radscorpions.', 'Q2223242', 'Santa Rosa and San Jacinto Mountains National Monument', 33.80083, -116.70556),
      real('ss-rangers', 'NCR Rangers Headquarters', 'shield', "Home of the Rangers, the Republic's elite scouts.", 'Q7413436', 'San Bernardino National Forest', 33.5233, -116.425),
    ],
  },
  {
    town: 'Redding, gold-mining town (canon)',
    anchor: { lat: 40.5865, lng: -122.3917 },
    sites: [
      real('rd-ascortis', "Ascorti's Ace and City Hall", 'capitol', "Mayor Ascorti's casino and city hall in one.", 'Q133539612', 'Old City Hall Building', 40.58622, -122.39133),
      real('rd-malamute', 'Malamute Saloon', 'smallbuilding', 'A downtown bar offering drinks, beds and other vices.', 'Q120755237', 'Hotel Redding', 40.58155, -122.38997),
      s('rd-sheriff', "Sheriff's Department", 'shield', 120, 110, 'Sheriff Marion keeps order and the town jail.'),
      s('rd-doc-johnson', "Painless Doc Johnson's", 'hospital', -90, -120, "Doc Johnson's clinic."),
      real('rd-kokoweef', 'Kokoweef Mine', 'arch', 'Marge LeBarge\'s gold mine. She wants Redding to join the NCR.', 'Q6072749', 'Iron Mountain Mine', 40.6722, -122.528),
      s('rd-morningstar', 'Morningstar Mine', 'arch', -760, 480, "Dan McGrew's gold mine. He prefers an alliance with New Reno."),
      s('rd-last-gasp', 'Last Gasp Saloon', 'smallbuilding', 640, 400, "The mining camp's drinking hole."),
      s('rd-molerat-mambo', 'Molerat Mambo', 'stadium', 760, 450, 'A mole rat fighting pit in the mining camp, where locals bet.'),
      s('rd-tunnels', 'Redding Tunnels', 'subway', 40, 220, 'Rat- and Wanamingo-infested tunnels linking the mines and the downtown buildings.'),
      s('rd-wanamingo-mine', 'Great Wanamingo Mine', 'arch', -300, 900, 'Shut down by a Wanamingo infestation. The Morton gang hides here.'),
    ],
  },
  {
    town: 'Necropolis, the city of the dead (canon)',
    anchor: { lat: 35.3733, lng: -119.0187 },
    sites: [
      real('np-hall-of-dead', 'Hall of the Dead', 'church', 'A ruined church, and the base of Set, leader of the surface ghouls.', 'Q5452360', 'First Baptist Church', 35.37389, -119.015),
      real('np-motel', 'Necropolis Motel', 'bed', 'The Motel of Doom: ghouls here turn hostile quickly. Manholes lead down to the sewers.', 'Q7123937', 'Padre Hotel', 35.3754, -119.022),
      real('np-watershed', 'The Watershed', 'monument', 'The last district of Necropolis: a broken water pump, mutants, and a way down to Vault 12.', 'Q6394164', 'Kern Veterans Memorial', 35.373, -119.008),
      real('np-sewers', 'Necropolis Sewers', 'subway', 'Three tunnel sections joining the districts, home to the underground ghouls.', 'Q3095899', 'Bakersfield station', 35.37219, -119.00786),
      real('np-water-pump', 'Broken Water Pump', 'tower', 'The city\'s failed water system. Repairing it means the town\'s survival.', 'Q4876128', 'Beale Memorial Clock Tower', 35.393, -119.019),
    ],
  },
  {
    town: 'The Hub, the great trading city (canon)',
    anchor: { lat: 33.9533, lng: -117.3962 },
    sites: [
      real('hub-entrance', 'Hub Entrance', 'bridge', 'Where the caravans load and unload under guard, beside the farmland the Hub Police protect.', 'Q140724477', 'Buena Vista Bridge', 33.98826, -117.3859),
      real('hub-downtown', 'Hub Downtown', 'cluster', 'The busiest district, with the offices of the Far Go Traders and the Crimson Caravan.', 'Q140640812', 'Arcade Building', 33.98118, -117.37361),
      real('hub-police', 'Hub Police Station and Library', 'shield', 'Sheriff Justin Greene\'s police keep order, some say too little.', 'Q140903531', 'Marcy Branch Library', 33.95384, -117.39469),
      real('hub-maltese-falcon', 'The Maltese Falcon', 'smallbuilding', "A bar and flophouse; Decker's Underground works from upstairs.", 'Q140766076', 'Aurea Vista Hotel', 33.98057, -117.37215),
      real('hub-iguana-bobs', "Iguana Bob's", 'smallbuilding', 'Iguana on a stick, from a stand downtown.', 'Q16844402', "Bono's Restaurant and Deli", 34.1064, -117.469),
      real('hub-old-town', 'Old Town', 'house', 'Quiet-looking streets that hide danger and the roots of several stories.', 'Q25209703', 'Heritage House', 33.93395, -117.42278),
      real('hub-water-tower', 'Water Merchants\' Tower', 'tower', 'The merchants hold the water tower and sell its water, under heavy guard.', 'Q140357205', 'Peace Tower', 33.98496, -117.3916),
      real('hub-hospital', 'Children of the Cathedral Hospital', 'hospital', 'Cheap medical care, run by the Children of the Cathedral.', 'Q4796185', 'Arrowhead Regional Medical Center', 34.0739, -117.351),
      real('hub-heights', 'The Heights', 'house', "The upper-class district, where Daren Hightower's mansion stands behind mercenary guards.", 'Q140640718', 'Rockledge', 33.95894, -117.37298),
      real('hub-irwins-farm', "Irwin's Farm", 'tree', 'A small farm beside the Hub, overrun by raiders.', 'Q5020316', 'California Citrus State Historic Park', 33.89722, -117.42167),
      s('hub-deathclaw-lair', "Death Claw's Lair", 'arch', 900, -480, 'A cave near the Hub where a death claw waits.'),
    ],
  },
  {
    town: 'The Boneyard, the ruins of Los Angeles (canon)',
    anchor: { lat: 34.0522, lng: -118.2437 },
    sites: [
      real('by-adytum', 'Adytum', 'house', 'A Boneyard settlement the Regulators ruled, until someone freed it.', 'Q2144588', 'Hollyhock House', 34.09996, -118.29431),
      real('by-downtown', 'Boneyard Downtown', 'smallbuilding', 'A former nightclub, now home to the Blades and their friends.', 'Q5160367', 'Conga Room', 34.04523, -118.2655),
      real('by-fortress', 'The Fortress', 'castle', "The Gun Runners' factory on the east side, ringed by a moat of radioactive sludge.", 'Q7719982', 'The Brewery Art Colony', 34.0646, -118.218),
      real('by-library', 'Boneyard Library', 'museum', 'Base of the Followers of the Apocalypse, devoted to education and preventing war.', 'Q8004452', 'William Andrews Clark Memorial Library', 34.03303, -118.31426),
      real('by-medical', "Angel's Boneyard Medical University", 'hospital', "The Followers' medical school.", 'Q6682058', 'Los Angeles County+USC Medical Center', 34.0594, -118.209),
      real('by-deathclaw-warehouse', 'Death Claw Warehouse', 'cluster', 'A wrecked warehouse that was a Ripper hideout until the death claws moved in.', 'Q24041308', 'Garment Capitol Building', 34.04167, -118.25056),
      real('by-cathedral', 'The Cathedral', 'church', 'Above the vault of the Master, who spread Unity through the Children of the Cathedral.', 'Q1631067', 'Cathedral of Our Lady of the Angels', 34.05833, -118.24583),
    ],
  },
  {
    town: 'New Reno, city of the crime families (canon)',
    anchor: { lat: 39.5296, lng: -119.8138 },
    sites: [
      real('nr-virgin-street', 'Virgin Street', 'arch', 'The entrance to New Reno, under the old Reno sign.', 'Q7313381', 'Reno Arch', 39.5281, -119.814),
      real('nr-desperado', 'The Desperado', 'cluster', 'A casino on Virgin Street, and headquarters of the Mordino family.', 'Q2841248', "Harrah's Reno", 39.5275, -119.813),
      real('nr-shark-club', 'Shark Club', 'smallbuilding', 'One of the best-known gambling houses in town.', 'Q5659834', "Harold's Club", 39.5275, -119.813),
      real('nr-bishop', 'Bishop Family Headquarters', 'cluster', "The Bishop family's base on Second Street.", 'Q7516170', 'Silver Legacy Resort Casino', 39.5305, -119.815),
      real('nr-salvatores', "Salvatore's Bar", 'smallbuilding', 'Bar and headquarters of the Salvatore family.', 'Q109637071', 'The Eddy', 39.52434, -119.81337),
      real('nr-wright-estate', 'Wright Estate', 'house', "The Wright family's mansion, in the east side's family district.", 'Q14705183', 'Lake Mansion', 39.5225, -119.81583),
      real('nr-cats-paw', "Cat's Paw", 'smallbuilding', 'A well-known brothel on Virgin Street.', 'Q5136160', 'Club Cal Neva', 39.5267, -119.813),
      real('nr-jungle-gym', 'Jungle Gym', 'stadium', 'A boxing club for anyone who wants to be heavyweight champion.', 'Q7313390', 'Reno Events Center', 39.5309, -119.8125),
      real('nr-golden-globes', 'Golden Globes', 'smallbuilding', 'A film studio on Second Street that recruits from visitors.', 'Q4981935', 'Brüka Theatre', 39.5255, -119.813),
      real('nr-renesco', "Renesco's Pharmacy", 'hospital', 'A pharmacy on the west side.', 'Q7401841', "Saint Mary's Regional Medical Center", 39.5318, -119.818),
      real('nr-arms', 'New Reno Arms', 'smallbuilding', 'The city\'s main weapons shop; mobsters welcome if they behave.', 'Q3303775', 'Meadowood Mall', 39.4742, -119.782),
      real('nr-drunk-cupid', 'Drunk Cupid Chapel', 'church', "Father Tully's chapel, and Father Tully likes a drink.", 'Q4897845', 'Bethel AME Church', 39.52611, -119.82028),
      real('nr-station', 'New Reno Railway Station', 'subway', 'A station north of the Wright Estate, with a still beneath it.', 'Q7313369', 'Reno station', 39.5287, -119.8116),
      real('nr-stables', 'The Stables', 'smallbuilding', 'Where the boy genius Myron developed Jet.', 'Q14705103', 'Frey Ranch', 39.4872, -119.808),
      s('nr-golgotha', 'Golgotha', 'cross', -1400, 1100, 'The graveyard where the families send troublemakers.'),
      real('nr-chop-shop', 'Chop Shop', 'smallbuilding', "T-Ray's garage, stripping wrecks for fuel cells and batteries.", 'Q5558180', 'National Automobile Museum', 39.52571, -119.80858),
    ],
  },
  {
    town: 'Klamath, gecko-trapping town (canon)',
    anchor: { lat: 42.2249, lng: -121.7817 },
    sites: [
      real('kl-downtown', 'Klamath Downtown', 'house', 'Farms, homes and shops, and two pubs.', 'Q14709213', 'Richardson-Ulrich House', 42.22333, -121.7925),
      real('kl-trapper-town', 'Trapper Town', 'house', "The western gecko-trapper quarter, led by Slim Picket.", 'Q139551169', 'Warren Mills House', 42.22284, -121.78793),
      real('kl-golden-gecko', 'Golden Gecko', 'smallbuilding', 'A bar named for the prized golden gecko.', 'Q16951942', 'Bisbee Hotel', 42.22417, -121.77972),
      real('kl-vics', "Vic's", 'house', 'Home of the trader Vic, who owes Metzger.', 'Q15221088', 'Fred Goeller House', 42.2175, -121.79),
      real('kl-dunton', 'Dunton House', 'house', 'Home of the Dunton family, local merchants.', 'Q6302542', 'Judge Henry L. Benson House', 42.22361, -121.78528),
      real('kl-buckner', 'Buckner House', 'house', 'Home of the Buckner family.', 'Q16895899', 'Nils Ahlstrom House', 42.115, -122.422),
      s('kl-bathhouse', 'Klamath Bathhouse', 'smallbuilding', 200, 120, 'A bathing house, with an attendant.'),
      real('kl-rat-caves', 'Rat Caves', 'arch', 'Caves under town with mole rats and a rat god.', 'Q69623908', 'Skull Cave', 41.73139, -121.51066),
      real('kl-toxic-caves', 'Toxic Caves', 'arch', 'A radioactive cave north of town, full of geckos.', 'Q124613125', 'Merrill Cave', 41.72872, -121.5489),
      real('kl-canyon', 'Klamath Canyon', 'monument', 'Where an Enclave Vertibird crashed. A broken Mister Handy there is mistaken for a spirit.', 'Q5031298', "Canby's Cross", 41.8188, -121.544),
      real('kl-grazing', 'Grazing Grounds', 'tree', "Pasture beside town where Torr's brahmin graze.", 'Q108377327', 'Running Y Ranch', 42.28083, -121.88472),
    ],
  },
  {
    town: 'Diamond City, built in Fenway Park (canon)',
    anchor: { lat: 42.3467, lng: -71.0972 },
    sites: [
      real('dc-market', 'Diamond City Market', 'smallbuilding', 'The heart of the city: food, vendors and crafting stations.', 'Q7501248', 'Prudential Center', 42.3485, -71.0826),
      real('dc-wall', 'The Wall', 'castle', 'The high wall that protects the city, green in left field.', 'Q49136', 'Fenway Park', 42.34639, -71.0975),
      real('dc-choice-chops', 'Choice Chops', 'smallbuilding', 'Brahmin meat from the Codman family farms.', 'Q5084406', "Charlie's Sandwich Shoppe", 42.3448, -71.0778),
      real('dc-power-noodles', 'Power Noodles', 'smallbuilding', "A noodle shop, opened by the Robot Takahashi in 2272.", 'Q6455696', "L'Espalier", 42.34833, -71.08083),
      real('dc-weaponry', 'Commonwealth Weaponry', 'smallbuilding', "Arturo Rodriguez's shop, home of the Big Boy.", 'Q5168631', 'Copley Place', 42.34836, -71.07829),
      real('dc-surplus', 'Diamond City Surplus', 'smallbuilding', "Myrna's general store.", 'Q5025335', 'CambridgeSide', 42.3675, -71.0761),
      real('dc-dugout-inn', 'Dugout Inn', 'bed', 'Rents beds to visitors.', 'Q7746923', 'The Lenox Hotel', 42.3492, -71.0793),
      real('dc-greenhouse', 'Greenhouse', 'tree', 'Part of the city\'s food production.', 'Q568666', 'Arnold Arboretum', 42.29778, -71.12278),
      real('dc-publick', 'Publick Occurrences', 'museum', "Piper's newspaper, aimed at improving the city.", 'Q824451', 'Boston Globe', 42.35833, -71.05583),
      real('dc-radio', 'Diamond City Radio', 'tower', "The city's own radio station.", 'Q798416', 'John Hancock Tower', 42.34928, -71.07478),
      real('dc-valentine', 'Valentine Detective Agency', 'smallbuilding', "Nick Valentine's agency, tolerated because he serves the community.", 'Q7733116', 'The Fairmont Copley Plaza Hotel', 42.3493, -71.0763),
      real('dc-security', 'Diamond City Security Office', 'shield', "Home base of the city's security.", 'Q5283233', 'District 13 Police Station', 42.31206, -71.11233),
      real('dc-schoolhouse', 'Diamond City Schoolhouse', 'school', 'Free education for every child, rich or not.', 'Q5246971', 'Dearborn School', 42.32944, -71.07833),
      real('dc-chapel', 'All Faiths Chapel', 'church', 'A chapel open to every faith.', 'Q7734092', 'The First Church of Christ, Scientist', 42.3444, -71.0849),
      real('dc-mayor', "Mayor McDonough's Office", 'capitol', 'The mayor who secretly works for the Institute.', 'Q7083686', 'Old City Hall', 42.35811, -71.05933),
      real('dc-upper-stands', 'Upper Stands', 'cluster', 'Wealthy housing for caravan owners and merchants, overlooking the field.', 'Q170441', '111 Huntington Avenue', 42.3468, -71.0814),
    ],
  },
  {
    town: 'Goodneighbor, built on old Scollay Square (canon)',
    anchor: { lat: 42.3601, lng: -71.0589 },
    sites: [
      real('gn-rexford', 'Hotel Rexford', 'bed', 'The hotel at the heart of Goodneighbor, with an alley out the back.', 'Q7090336', 'Omni Parker House', 42.35784, -71.06008),
      real('gn-third-rail', 'The Third Rail', 'smallbuilding', 'The town bar, built in the old Scollay Square Station.', 'Q131377975', 'Hillbilly Ranch', 42.35162, -71.06676),
      real('gn-memory-den', 'Memory Den', 'smallbuilding', 'Where you can relive other people\'s memories.', 'Q14715624', 'Jacob Wirth Restaurant', 42.3511, -71.0644),
      real('gn-daisys', "Daisy's Discounts", 'smallbuilding', 'General goods from a pre-War ghoul.', 'Q901885', 'Quincy Market', 42.36, -71.055),
      real('gn-kill-or-be-killed', 'Kill or Be Killed', 'smallbuilding', 'Weapons, from the robot KL-E-0.', 'Q4952549', 'Boylston Market', 42.3521, -71.0631),
      real('gn-bobbis', "Bobbi's Place", 'house', 'Home of Bobbi No-Nose.', 'Q2061878', 'Paul Revere House', 42.36375, -71.05367),
      real('gn-the-dig', 'The Dig', 'arch', 'Where the tunnel workers live, a leftover of the Big Dig.', 'Q858785', 'Big Dig', 42.36197, -71.05562),
      real('gn-neon-flats', 'Neon Flats', 'cluster', 'A neon-lit corner of Goodneighbor.', 'Q1253374', 'Downtown Crossing', 42.3554, -71.0605),
    ],
  },
  {
    town: 'The Strip and Freeside, New Vegas (canon)',
    anchor: { lat: 36.1147, lng: -115.1728 },
    sites: [
      real('lv-lucky-38', 'The Lucky 38', 'cluster', "Mr. House's casino, still impressive after all these years.", 'Q900983', 'The Mirage', 36.12158, -115.17567),
      real('lv-tops', 'The Tops', 'cluster', 'A retro-cool casino run by the Chairmen.', 'Q569978', 'Caesars Palace', 36.1165, -115.174),
      real('lv-gomorrah', 'Gomorrah', 'cluster', 'A casino run by the Omertas, one of the Three Families.', 'Q1107391', 'Sands Hotel and Casino', 36.12139, -115.16889),
      real('lv-ultra-luxe', 'Ultra-Luxe', 'cluster', 'A casino run by the White Glove Society.', 'Q25007', 'Bellagio Hotel & Casino', 36.11201, -115.17534),
      real('lv-ncr-embassy', 'NCR Embassy', 'capitol', 'Set up weeks after the Treaty of New Vegas.', 'Q16981109', 'Las Vegas Post Office and Courthouse', 36.17282, -115.14125),
      real('lv-north-gate', 'The Strip North Gate', 'arch', 'Guarded by Securitrons. Entry takes 2,000 caps, a passport or an NCR uniform.', 'Q61745884', 'Arc de Triomphe', 36.11167, -115.17162),
      real('lv-freeside-gate', 'Freeside Gate', 'arch', 'A Securitron checkpoint between Freeside and the Strip.', 'Q175665', 'Welcome to Fabulous Las Vegas sign', 36.08206, -115.17278),
      real('lv-monorail', 'Las Vegas Boulevard Station', 'subway', 'The monorail station that bypasses the Freeside gate.', 'Q5457274', 'Flamingo/Caesars Palace station', 36.116, -115.169),
      real('lv-silver-rush', 'Silver Rush', 'smallbuilding', 'A gun shop in Freeside.', 'Q61850094', 'Battlefield Vegas', 36.13889, -115.16861),
      real('lv-atomic-wrangler', 'Atomic Wrangler', 'cluster', 'A casino and saloon in Freeside.', 'Q359924', 'Golden Gate Hotel and Casino', 36.1714, -115.146),
    ],
  },
  {
    town: 'The Pitt, the ruins of Pittsburgh (canon)',
    anchor: { lat: 40.4406, lng: -79.9959 },
    sites: [
      real('pt-downtown', 'The Pitt Downtown', 'cluster', 'The raiders\' downtown district.', 'Q175182', 'Frick Building', 40.43917, -79.9975),
      real('pt-uptown', 'The Pitt Uptown', 'cluster', 'The upper part of the raider town.', 'Q6431177', 'Koppers Tower', 40.44194, -79.99556),
      real('pt-bridge', 'The Pitt Bridge', 'bridge', 'The bridge that leads into the town.', 'Q5471837', 'Fort Pitt Bridge', 40.4388, -80.0111),
      real('pt-underground', 'The Pitt Underground', 'subway', 'The underground part of the town.', 'Q16191832', 'Mount Washington Transit Tunnel', 40.4316, -80.0044),
    ],
  },
  {
    town: 'Dayglow, the ghoul state (canon)',
    anchor: { lat: 32.7157, lng: -117.1611 },
    sites: [
      // the crater is out beyond the coast in the game; here it stands on a real place at Point Loma (the nearest ordinary place within 3 km, which it renames)
      real('dg-glow', 'The Glow', 'monument', 'The irradiated crater where the West Tek facility took a direct hit. Dayglow can see it from its borders.', 'Q1024971', 'Cabrillo National Monument', 32.67306, -117.23861),
      // the game puts it out on the water; here it stands on the nearest real place south of downtown, which it renames
      real('dg-new-adytum', 'New Adytum', 'house', 'A settlement whose scavenging companies partnered with the ghouls of Dayglow.', 'Q35757299', 'Villa Montezuma', 32.70806, -117.14611),
    ],
  },
];
