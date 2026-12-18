// Adapted SRD 5.2.1 equipment data. Attribution and source: ./origins.mjs.
// Copper prices are per purchase. Ammunition purchases provide bundleSize units.
const row = (id,name,copper,type='tool',extra={}) => ({id,name,copper,type,...extra});
const artist = (id,name,copper) => row(id,name,copper,'tool',{toolCategory:'artisan'});
const game = (id,name,copper) => row(id,name,copper,'tool',{toolCategory:'gaming-set'});
const instrument = (id,name,copper) => row(id,name,copper,'tool',{toolCategory:'musical-instrument'});
const ammo = (id,name,copper,bundleSize) => row(id,name,copper,'gear',{category:'ammunition',bundleSize});
export const originEquipment = [
  artist('alchemists-supplies',"Alchemist's Supplies",5000),
  artist('brewers-supplies',"Brewer's Supplies",2000),
  artist('calligraphers-supplies',"Calligrapher's Supplies",1000),
  artist('carpenters-tools',"Carpenter's Tools",800),
  artist('cartographers-tools',"Cartographer's Tools",1500),
  artist('cobblers-tools',"Cobbler's Tools",500),
  artist('cooks-utensils',"Cook's Utensils",100),
  artist('glassblowers-tools',"Glassblower's Tools",3000),
  artist('jewelers-tools',"Jeweler's Tools",2500),
  artist('leatherworkers-tools',"Leatherworker's Tools",500),
  artist('masons-tools',"Mason's Tools",1000),
  artist('painters-supplies',"Painter's Supplies",1000),
  artist('potters-tools',"Potter's Tools",1000),
  artist('smiths-tools',"Smith's Tools",2000),
  artist('tinkers-tools',"Tinker's Tools",5000),
  artist('weavers-tools',"Weaver's Tools",100),
  artist('woodcarvers-tools',"Woodcarver's Tools",100),
  game('dice-set','Dice Set',10),
  game('dragonchess-set','Dragonchess Set',100),
  game('playing-card-set','Playing Card Set',50),
  game('three-dragon-ante-set','Three-Dragon Ante Set',100),
  instrument('bagpipes','Bagpipes',3000),
  instrument('drum','Drum',600),
  instrument('dulcimer','Dulcimer',2500),
  instrument('flute','Flute',200),
  instrument('horn','Horn',300),
  instrument('lute','Lute',3500),
  instrument('lyre','Lyre',3000),
  instrument('pan-flute','Pan Flute',1200),
  instrument('shawm','Shawm',200),
  instrument('viol','Viol',3000),
  row('disguise-kit','Disguise Kit',2500),
  row('forgery-kit','Forgery Kit',1500),
  row('herbalism-kit','Herbalism Kit',500),
  row('navigators-tools',"Navigator's Tools",2500),
  row('poisoners-kit',"Poisoner's Kit",5000),
  row('thieves-tools',"Thieves' Tools",2500),
  row('holy-symbol','Holy Symbol',500,'gear',{forms:['amulet','emblem','reliquary']}),
  ammo('arrows','Arrows',100,20),
  ammo('bolts','Bolts',100,20),
  ammo('firearm-bullets','Firearm Bullets',300,10),
  ammo('sling-bullets','Sling Bullets',4,20),
  ammo('needles','Needles',100,50)
];

