import unittest,json
from pathlib import Path
from srd_tables import build,armor_ac,weapon_profile
from character import draft
from mechanics import RuleError
S=dict(str=15,dex=14,con=13,int=12,wis=10,cha=8)
class Tables(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.t=build()
 def test_rebuild(self):self.assertEqual(self.t,json.loads(Path('srd_tables.json').read_text()))
 def test_class(self):self.assertEqual(self.t['classes']['Barbarian']['hit_die'],12);self.assertEqual(self.t['classes']['Wizard']['save_proficiencies'],['int','wis'])
 def test_species(self):self.assertEqual(self.t['species']['Goliath']['speed'],35);self.assertEqual(self.t['species']['Human']['sizes'],['Small','Medium'])
 def test_background(self):self.assertEqual(self.t['backgrounds']['Criminal']['skills'],['Sleight of Hand','Stealth'])
 def test_weapon(self):self.assertEqual(self.t['weapons']['Longbow']['range'],[150,600]);self.assertEqual(self.t['weapons']['Greataxe']['mastery'],'Cleave')
 def test_price(self):self.assertEqual(self.t['armor']['Plate Armor']['price_cp'],150000);self.assertEqual(self.t['weapons']['Club']['price_cp'],10)
 def test_armor(self):self.assertEqual(armor_ac(self.t,'Half Plate Armor',4,True),19);self.assertEqual(armor_ac(self.t,'Chain Mail',-2),16);self.assertEqual(armor_ac(self.t,'Hide Armor',-2),10)
 def test_versatile(self):self.assertEqual(weapon_profile(self.t,'Longsword',S,2,two_hands=True)['damage'],'1d10+2')
 def test_thrown(self):self.assertEqual(weapon_profile(self.t,'Javelin',S,2,mode='thrown')['long_range'],120)
 def test_finesse(self):self.assertEqual(weapon_profile(self.t,'Rapier',S,2,ability='dex')['bonus'],4)
 def test_illegal_ability(self):self.assertRaises(RuleError,weapon_profile,self.t,'Greataxe',S,2,'dex')
 def test_draft(self):r=draft('Fighter','Dwarf','Soldier',S,{'str':2,'con':1});self.assertEqual((r['hp'],r['scores']['str']),(13,17));self.assertEqual(r['status'],'partial_draft_requires_gm_completion')
 def test_invalid_background(self):self.assertRaises(RuleError,draft,'Fighter','Dwarf','Soldier',S,{'wis':2,'con':1})
 def test_size_choice(self):self.assertRaises(RuleError,draft,'Fighter','Human','Soldier',S,{'str':2,'con':1})
 def test_invalid_point_buy(self):self.assertRaises(RuleError,draft,'Fighter','Dwarf','Soldier',dict.fromkeys(S,15),{'str':2,'con':1},'point_buy')
 def test_armor_training(self):self.assertRaises(RuleError,draft,'Fighter','Dwarf','Soldier',S,{'str':2,'con':1},armor='Chain Mail')
if __name__=='__main__':unittest.main(verbosity=2)
