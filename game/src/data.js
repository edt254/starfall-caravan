'use strict';
/* Starfall Caravan — the cast, the cards and the road.
   Four suits sail the night: Ember, Tide, Bloom and Star. Every turn one
   suit is favoured by the moon, and cards played in an unbroken chain of
   favoured or matching suits light lanterns that make each next card
   stronger. That chain — not raw numbers — is how voyages are won. */

const SUITS = {
  ember: { name:'EMBER', glyph:'✹', main:'#ff7a3c', deep:'#5c1d10', soft:'#ffd9a8', rim:'#ffb25e' },
  tide:  { name:'TIDE',  glyph:'≈', main:'#2fc4d8', deep:'#0a3550', soft:'#bdeef5', rim:'#6fe3f0' },
  bloom: { name:'BLOOM', glyph:'❀', main:'#58c96b', deep:'#14401f', soft:'#cdf0c8', rim:'#93e39a' },
  star:  { name:'STAR',  glyph:'✦', main:'#a678ff', deep:'#2c1854', soft:'#e2d4ff', rim:'#c4a4ff' },
};
const SUIT_KEYS = Object.keys(SUITS);

/* art = cell of the 4x3 painted card sheet. fx keys are read by playCard():
   dmg, hits, block, draw, energy, burn, frost, vuln, heal, strength, gold */
const CARDS = [
  { id:'comet-fox',    name:'Comet Fox',      suit:'ember', cost:1, rarity:'common',   art:0,
    text:'Deal 9 damage.\nDraw 1 card.', fx:{ dmg:9, draw:1 },
    flavour:'It only runs downhill, toward trouble.' },
  { id:'lantern-ward', name:'Lantern Ward',   suit:'star',  cost:1, rarity:'common',   art:1,
    text:'Gain 11 Block.', fx:{ block:11 },
    flavour:'Rain cannot read by this light.' },
  { id:'moon-moth',    name:'Moon Moth',      suit:'star',  cost:1, rarity:'common',   art:2,
    text:'Deal 6 damage.\nApply 2 Vulnerable.', fx:{ dmg:6, vuln:2 },
    flavour:'Its wings remember every eclipse.' },
  { id:'teapot-golem', name:'Teapot Golem',   suit:'bloom', cost:2, rarity:'uncommon', art:3,
    text:'Gain 15 Block.\nHeal 3.', fx:{ block:15, heal:3 },
    flavour:'Steeped for a hundred years. Still warm.' },
  { id:'lightning-koi',name:'Lightning Koi',  suit:'tide',  cost:1, rarity:'common',   art:4,
    text:'Deal 5 damage\ntwice.', fx:{ dmg:5, hits:2 },
    flavour:'The storm keeps pets.' },
  { id:'vine-dragon',  name:'Vine Dragon',    suit:'bloom', cost:2, rarity:'uncommon', art:5,
    text:'Deal 12 damage.\nHeal 4.', fx:{ dmg:12, heal:4 },
    flavour:'It guards one fruit. Guess which.' },
  { id:'clockwork-owl',name:'Clockwork Owl',  suit:'star',  cost:1, rarity:'uncommon', art:6,
    text:'Draw 2 cards.\nGain 1 Energy.', fx:{ draw:2, energy:1 },
    flavour:'Punctual to the second it invented.' },
  { id:'pearl-serpent',name:'Pearl Serpent',  suit:'tide',  cost:2, rarity:'uncommon', art:7,
    text:'Deal 13 damage.\nGain 8 Block.', fx:{ dmg:13, block:8 },
    flavour:'Every pearl was once an argument.' },
  { id:'maple-phoenix',name:'Maple Phoenix',  suit:'ember', cost:3, rarity:'rare',     art:8,
    text:'Deal 22 damage.\nApply 3 Burn.', fx:{ dmg:22, burn:3 },
    flavour:'Autumn, arriving all at once.' },
  { id:'star-cat',     name:'Star-Spiral Cat',suit:'star',  cost:2, rarity:'rare',     art:9,
    text:'Deal 10 damage.\nDraw 2 cards.', fx:{ dmg:10, draw:2 },
    flavour:'The spell is mostly showing off.' },
  { id:'aurora-stag',  name:'Aurora Stag',    suit:'tide',  cost:2, rarity:'rare',     art:10,
    text:'Deal 10 damage. Apply\n2 Frost. Gain 9 Block.', fx:{ dmg:10, frost:2, block:9 },
    flavour:'Winter follows it like a rumour.' },
  { id:'sun-beetle',   name:'Sun Beetle City',suit:'ember', cost:3, rarity:'rare',     art:11,
    text:'Deal 18 damage.\nGain 1 Strength, 15 gold.', fx:{ dmg:18, strength:1, gold:15 },
    flavour:'Population: everyone who waved.' },
  { id:'ember-tail',   name:'Ember Tail',     suit:'ember', cost:0, rarity:'common',   art:0,
    text:'Deal 5 damage.\nApply 2 Burn.', fx:{ dmg:5, burn:2 },
    flavour:'A signature, in fire.' },
  { id:'rain-lantern', name:'Rain Lantern',   suit:'tide',  cost:0, rarity:'common',   art:1,
    text:'Gain 6 Block.\nDraw 1 card.', fx:{ block:6, draw:1 },
    flavour:'Dry on the inside. Somehow.' },
  { id:'crystal-wings',name:'Crystal Wings',  suit:'star',  cost:2, rarity:'uncommon', art:2,
    text:'Gain 13 Block.\nApply 2 Vulnerable.', fx:{ block:13, vuln:2 },
    flavour:'Fragile is not the same as weak.' },
  { id:'storm-shoal',  name:'Storm Shoal',    suit:'tide',  cost:2, rarity:'rare',     art:4,
    text:'Deal 6 damage\n3 times.', fx:{ dmg:6, hits:3 },
    flavour:'One koi is weather. Three is a season.' },
  { id:'orchard-heart',name:'Orchard Heart',  suit:'bloom', cost:2, rarity:'rare',     art:5,
    text:'Heal 9.\nGain 1 Strength.', fx:{ heal:9, strength:1 },
    flavour:'Eat slowly. It is listening.' },
  { id:'gilded-hour',  name:'The Gilded Hour',suit:'star',  cost:0, rarity:'rare',     art:6,
    text:'Gain 2 Energy.\nDraw 1 card.', fx:{ energy:2, draw:1 },
    flavour:'Borrowed from tomorrow.' },
  { id:'first-tea',    name:'First Tea',      suit:'bloom', cost:1, rarity:'common',   art:3,
    text:'Gain 8 Block.\nHeal 2.', fx:{ block:8, heal:2 },
    flavour:'Before the duel, manners.' },
  { id:'falling-leaves',name:'Falling Leaves',suit:'ember', cost:1, rarity:'uncommon', art:8,
    text:'Deal 4 damage 3 times.\nApply 1 Burn.', fx:{ dmg:4, hits:3, burn:1 },
    flavour:'Each one lands exactly once.' },
  { id:'comet-dash',   name:'Comet Dash',     suit:'ember', cost:0, rarity:'uncommon', art:0,
    text:'Deal 4 damage.\nGain 1 Energy.', fx:{ dmg:4, energy:1 },
    flavour:'Gone before the echo.' },
  { id:'harbour-lights',name:'Harbour Lights',suit:'star',  cost:2, rarity:'rare',     art:1,
    text:'Gain 16 Block.\nDraw 1 card.', fx:{ block:16, draw:1 },
    flavour:'Every window is a promise.' },
  { id:'eclipse-dust', name:'Eclipse Dust',   suit:'star',  cost:1, rarity:'uncommon', art:2,
    text:'Deal 8 damage.\nApply 1 Vulnerable.', fx:{ dmg:8, vuln:1 },
    flavour:'Sweep it up carefully.' },
  { id:'steam-valve',  name:'Steam Valve',    suit:'bloom', cost:1, rarity:'common',   art:3,
    text:'Deal 7 damage.\nGain 7 Block.', fx:{ dmg:7, block:7 },
    flavour:'Pressure, politely redirected.' },
  { id:'tide-pool',    name:'Tide Pool',      suit:'tide',  cost:1, rarity:'common',   art:7,
    text:'Gain 9 Block.\nHeal 2.', fx:{ block:9, heal:2 },
    flavour:'A small sea, kept.' },
  { id:'orchard-guard',name:'Orchard Guard',  suit:'bloom', cost:1, rarity:'common',   art:5,
    text:'Deal 8 damage.\nHeal 2.', fx:{ dmg:8, heal:2 },
    flavour:'The fruit has opinions.' },
  { id:'borrowed-minute',name:'Borrowed Minute',suit:'star',cost:0, rarity:'uncommon', art:6,
    text:'Draw 2 cards.', fx:{ draw:2 },
    flavour:'Interest is charged in memories.' },
  { id:'pearl-price',  name:'The Pearl Price',suit:'tide',  cost:1, rarity:'uncommon', art:7,
    text:'Deal 9 damage.\nGain 20 gold.', fx:{ dmg:9, gold:20 },
    flavour:'Non-negotiable. Mostly.' },
  { id:'phoenix-feather',name:'Phoenix Feather',suit:'ember',cost:1, rarity:'rare',     art:8,
    text:'Heal 6.\nApply 2 Burn.', fx:{ heal:6, burn:2 },
    flavour:'Warm for a year and a day.' },
  { id:'cat-nap',      name:'Cat Nap',        suit:'bloom', cost:0, rarity:'common',   art:9,
    text:'Heal 4.\nDraw 1 card.', fx:{ heal:4, draw:1 },
    flavour:'Strategic. Obviously.' },
  { id:'first-frost',  name:'First Frost',    suit:'tide',  cost:1, rarity:'common',   art:10,
    text:'Deal 6 damage.\nApply 1 Frost.', fx:{ dmg:6, frost:1 },
    flavour:'The lake holds its breath.' },
  { id:'market-day',   name:'Market Day',     suit:'ember', cost:2, rarity:'uncommon', art:11,
    text:'Deal 11 damage.\nGain 30 gold.', fx:{ dmg:11, gold:30 },
    flavour:'Everyone sells. Someone buys.' },
];
const CARD_BY_ID = Object.fromEntries(CARDS.map(c => [c.id, c]));
const STARTER_DECK = ['comet-fox','comet-fox','lightning-koi','lightning-koi','lantern-ward',
  'lantern-ward','moon-moth','first-tea','ember-tail','rain-lantern'];
const RARITY = {
  common:   { label:'COMMON',   gem:'#9fd8e8', frame:'#c8a86a' },
  uncommon: { label:'UNCOMMON', gem:'#58e0c0', frame:'#e3c47c' },
  rare:     { label:'RARE ✦',   gem:'#ffcf5e', frame:'#ffd873' },
};

/* cast = cell of the 3x2 painted character sheet.
   Moves cycle with intent shown a turn ahead, so blocking is a decision. */
const RIVALS = [
  { name:'Vesper, the Moth Merchant', short:'VESPER', cast:1, hp:46, title:'Seller of second-hand moonlight',
    moves:[ {name:'Velvet Price', dmg:8}, {name:'Dust of Wishes', dmg:6, vuln:1}, {name:'Closed Stall', block:10} ] },
  { name:'Grandmother Tortoise', short:'THE TORTOISE', cast:2, hp:74, title:'She has outlived three calendars',
    moves:[ {name:'Slow Certainty', dmg:12}, {name:'Shell of Hours', block:16}, {name:'Tea, Then Thunder', dmg:9, strength:1} ] },
  { name:'Yuki, Witch of Storms', short:'STORM WITCH', cast:3, hp:88, title:'Her koi write the weather',
    moves:[ {name:'Storm Lash', dmg:14}, {name:'Shoal of Sparks', dmg:5, hits:3}, {name:'Eye of the Gale', block:12, strength:1} ] },
  { name:'Princess of the Moon', short:'MOON PRINCESS', cast:4, hp:102, title:'Duelist. Undefeated. Polite about it',
    moves:[ {name:'Silver Umbrella', dmg:16}, {name:'Petal Feint', dmg:7, hits:2}, {name:'Full Moon Stance', block:18} ] },
  { name:'The Starfall Whale', short:'STARFALL WHALE', cast:5, hp:148, title:'The market itself, awake at last', boss:true,
    moves:[ {name:'Comet Wake', dmg:18}, {name:'A Thousand Lanterns', dmg:6, hits:3},
            {name:'Song of the Deep Sky', block:20, strength:1}, {name:'Starfall', dmg:24} ] },
];

const RELICS = [
  { id:'compass', glyph:'✦', name:'Captain’s Compass', text:'Start each duel with 8 Block.', colour:'#ffcf5e' },
  { id:'kettle',  glyph:'♨', name:'Everwarm Kettle',   text:'Heal 6 after every duel.',       colour:'#ff9a5e' },
  { id:'pearl',   glyph:'●', name:'Argument Pearl',    text:'Chains give +1 more per lantern.',colour:'#bdeef5' },
  { id:'gear',    glyph:'⚙', name:'Spare Hour',        text:'+1 Energy on turn one.',          colour:'#e3c47c' },
  { id:'seed',    glyph:'❀', name:'Orchard Seed',      text:'Draw 1 extra card each turn.',    colour:'#93e39a' },
  { id:'coin',    glyph:'◎', name:'Moon Coin',         text:'Duels pay 20 extra gold.',        colour:'#ffd873' },
];

/* Eight nights. Where a night offers two harbours, the player chooses:
   safety, or the better story. Positions sit on the painted islands. */
const ROUTE = [
  [ { kind:'duel',  rival:0, x:150,  y:238, place:'Lantern Quay' } ],
  [ { kind:'duel',  rival:1, x:330,  y:470, place:'Crystal Hollow' },
    { kind:'market',          x:392,  y:205, place:'Blossom Market' } ],
  [ { kind:'duel',  rival:2, x:560,  y:330, place:'Storm Reef' } ],
  [ { kind:'rest',            x:700,  y:560, place:'Ember Orchard' },
    { kind:'elite', rival:3, x:760,  y:205, place:'Clocktower' } ],
  [ { kind:'market',          x:920,  y:430, place:'Night Market' } ],
  [ { kind:'elite', rival:3, x:1085, y:300, place:'Aurora Peak' } ],
  [ { kind:'rest',            x:985,  y:590, place:'Cloud Harbour' } ],
  [ { kind:'boss',  rival:4, x:1160, y:540, place:'The Starfall' } ],
];
const NODE_STYLE = {
  duel:   { glyph:'⚔', label:'DUEL',   colour:'#ff8a5e' },
  elite:  { glyph:'♛', label:'ELITE',  colour:'#ffcf5e' },
  market: { glyph:'◎', label:'MARKET', colour:'#58e0c0' },
  rest:   { glyph:'☾', label:'REST',   colour:'#a8c8ff' },
  boss:   { glyph:'✦', label:'FINALE', colour:'#ff5e7a' },
};
