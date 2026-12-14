export type Good =
  // Tier 1
  | 'water' | 'kelp' | 'nutrientBars' | 'kelpTea' | 'scrap'
  // Tier 2
  | 'fish' | 'proteinFillets' | 'algae' | 'fiber' | 'workwear' | 'synthAle' | 'alloy'
  // Tier 3
  | 'silica' | 'smartGlass' | 'bioplastic' | 'bioGoods'
  // Tier 4 (Visionaries)
  | 'wafers' | 'microchips' | 'climatePods'
  // Ember Reach
  | 'coral' | 'coralBread' | 'saltcane' | 'seaRum' | 'coolantGel' | 'coolingSuits'
  | 'rareEarths' | 'coffeeCherries' | 'heirloomCoffee';

export interface GoodDef {
  id: Good;
  name: string;
  color: string;
}

const def = (id: Good, name: string, color: string): [Good, GoodDef] => [id, { id, name, color }];

export const GOODS = Object.fromEntries([
  def('water', 'Fresh Water', '#7fd9ff'),
  def('kelp', 'Kelp', '#4fb27a'),
  def('nutrientBars', 'Nutrient Bars', '#f2c46b'),
  def('kelpTea', 'Kelp Tea', '#9ed46a'),
  def('scrap', 'Scrap', '#c2774a'),
  def('fish', 'Fish', '#8ec5d6'),
  def('proteinFillets', 'Protein Fillets', '#ff9a8a'),
  def('algae', 'Algae', '#6fd18f'),
  def('fiber', 'Algae Fiber', '#b9d77a'),
  def('workwear', 'Workwear', '#8fa3ff'),
  def('synthAle', 'Synth-Ale', '#e8b35a'),
  def('alloy', 'Alloy Plates', '#a9b8c6'),
  def('silica', 'Silica', '#e6dcc0'),
  def('smartGlass', 'Smart Glass', '#7ff0ff'),
  def('bioplastic', 'Bioplastic', '#d49be8'),
  def('bioGoods', 'Bioplastic Goods', '#ff7fc8'),
  def('wafers', 'Silicon Wafers', '#c9d2ff'),
  def('microchips', 'Microchips', '#62ffb0'),
  def('climatePods', 'Climate Pods', '#9fe8ff'),
  def('coral', 'Coral', '#ff8c6b'),
  def('coralBread', 'Coral Bread', '#e9b07a'),
  def('saltcane', 'Saltcane', '#d6e08a'),
  def('seaRum', 'Sea-Rum', '#c46a3a'),
  def('coolantGel', 'Coolant Gel', '#5fe0d0'),
  def('coolingSuits', 'Cooling Suits', '#4ab0ff'),
  def('rareEarths', 'Rare Earths', '#b07cff'),
  def('coffeeCherries', 'Coffee Cherries', '#d8463c'),
  def('heirloomCoffee', 'Heirloom Coffee', '#8a5a3c'),
]) as Record<Good, GoodDef>;

export const GOOD_IDS = Object.keys(GOODS) as Good[];

/** Goods used to build and upgrade, shown as their own row in the HUD. */
export const MATERIALS: Good[] = ['scrap', 'alloy', 'smartGlass'];
