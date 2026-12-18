"""v0.6 tests; deterministic fixture rolls, original scenario data."""
import unittest,tempfile,json,random,copy
from pathlib import Path
import mechanics as m
from test_v05 import setup,op,cast
from test_mechanics import Fixed,W,SCORES
from campaign import initialize,apply,apply_batch,get,verify,fork
from advanced import POTIONS

class Effects(unittest.TestCase):
 def test_registry(self):from spell_registry import V07_SPELLS;self.assertEqual(len(set(m.SPELLS)-set(V07_SPELLS)),28)
 def test_bless_multi(self):
  s,r=cast(setup(),'Bless',targets=['a','c']);self.assertEqual(s['actors']['a']['concentration'],'Bless');self.assertEqual(len(s['advanced_effects']),2);self.assertEqual(s['actors']['a']['slots']['1'],3)
  s,r=op(s,'save',(4,9),id='c',ability='wis',dc=15);self.assertTrue(r['success'])
 def test_bless_attack(self):
  s,r=cast(setup(),'Bless',targets=['c']);s,_=op(s,'next');s,_=op(s,'next');s['actors']['c']['pos']=[3,1];s,r=op(s,'attack',(4,6,5),id='c',target='b',weapon='blade',clear_path=True);self.assertTrue(r['hit']);self.assertEqual(r['bonus'],9)
 def test_concentration_damage_breaks(self):
  s,_=cast(setup(),'Bless',targets=['c']);s,r=op(s,'damage',(1,),id='a',amount=5,type='fire');self.assertFalse(r['concentration_save']['success']);self.assertFalse(s['advanced_effects']);self.assertNotIn('advanced_mods',s['actors']['c'])
 def test_concentration_damage_passes(self):
  s,_=cast(setup(),'Bless',targets=['c']);s,r=op(s,'damage',(20,),id='a',amount=5,type='fire');self.assertTrue(r['concentration_save']['success']);self.assertTrue(s['advanced_effects'])
 def test_concentration_replacement(self):
  s,_=cast(setup(),'Bless',targets=['c']);s,_=op(s,'next');s,_=op(s,'next');s,_=op(s,'next');s,_=cast(s,'Shield of Faith',target='a');self.assertEqual(s['actors']['a']['concentration'],'Shield of Faith');self.assertNotIn('advanced_mods',s['actors']['c']);self.assertEqual(s['actors']['a']['advanced_mods']['ac'],2)
 def test_concentration_incapacitated(self):
  s,_=cast(setup(),'Bless',targets=['c']);s,_=op(s,'condition',id='a',condition='stunned');self.assertFalse(s['advanced_effects'])
 def test_drop_concentration(self):
  s,_=cast(setup(),'Bless',targets=['c']);s,_=op(s,'drop_concentration',id='a');self.assertFalse(s['advanced_effects']);self.assertIsNone(s['actors']['a']['concentration'])
 def test_bane_save(self):
  s,r=cast(setup(),'Bane',(1,),target='b',visible=True);self.assertTrue(r['effects'][0]['applied']);s,r=op(s,'save',(4,11),id='b',ability='wis',dc=12);self.assertFalse(r['success'])
 def test_bane_resist(self):
  s,r=cast(setup(),'Bane',(20,),target='b',visible=True);self.assertFalse(r['effects'][0]['applied']);self.assertIsNone(s['actors']['a']['concentration'])
 def test_bless_limit_rollback(self):
  s=setup();self.assertRaises(m.RuleError,cast,s,'Bless',targets=['a','a']);self.assertTrue(s['actors']['a']['budget']['action']);self.assertEqual(s['actors']['a']['slots']['1'],4)
 def test_shield_ac(self):
  s,_=cast(setup(),'Shield of Faith',target='a');s,_=op(s,'next');s,r=op(s,'attack',(11,),id='b',target='a',weapon='blade',clear_path=True);self.assertFalse(r['hit']);self.assertEqual(r['ac'],17)
 def test_guidance_skill(self):
  s,_=cast(setup(),'Guidance',target='a',willing=True,skill='arcana');s,r=op(s,'check',(4,8),id='a',ability='int',skill='arcana',dc=15);self.assertTrue(r['success']);s,r=op(s,'check',(8,),id='a',ability='int',skill='history',dc=15);self.assertFalse(r['success'])
 def test_guidance_wrong_ability(self):
  s,_=cast(setup(),'Guidance',target='a',willing=True,skill='arcana');self.assertRaises(m.RuleError,op,s,'check',id='a',ability='str',skill='arcana',dc=10)
 def test_hold_requires_humanoid(self):self.assertRaises(m.RuleError,cast,setup(),'Hold Person',target='b',visible=True)
 def test_hold_and_repeat(self):
  s=setup();s['actors']['b']['creature_type']='humanoid';s,r=cast(s,'Hold Person',(1,),target='b',visible=True);self.assertTrue(m.incapacitated(s['actors']['b']));s,_=op(s,'next');self.assertEqual(s['actors']['b']['budget']['movement'],0);s,r=op(s,'next',(20,));self.assertTrue(r['repeat_saves'][0]['save']['success']);self.assertFalse(m.incapacitated(s['actors']['b']));self.assertIsNone(s['actors']['a']['concentration'])
 def test_hold_existing_condition_preserved(self):
  s=setup();s['actors']['b']['creature_type']='humanoid';s['actors']['b']['conditions']=['paralyzed'];s,_=cast(s,'Hold Person',(1,),target='b',visible=True);s,_=op(s,'drop_concentration',id='a');self.assertIn('paralyzed',m.cond(s['actors']['b']))
 def test_blind_repeat(self):
  s,r=cast(setup(),'Blindness/Deafness',(1,),target='b',visible=True,condition='blinded');self.assertIn('blinded',m.cond(s['actors']['b']));s,_=op(s,'next');s,r=op(s,'next',(20,));self.assertNotIn('blinded',m.cond(s['actors']['b']))
 def test_restore_linked_condition(self):
  s,_=cast(setup(),'Blindness/Deafness',(1,),target='b',visible=True,condition='deafened');s,_=op(s,'next');s,_=op(s,'next',(1,));s,_=op(s,'next');s,_=cast(s,'Lesser Restoration',target='b',condition='deafened');self.assertNotIn('deafened',m.cond(s['actors']['b']));self.assertFalse(s['advanced_effects'])
 def test_expiration(self):
  s,_=cast(setup(),'Bless',targets=['a']);
  for _ in range(29):s,_=op(s,'next')
  self.assertTrue(s['advanced_effects']);s,r=op(s,'next');self.assertFalse(s['advanced_effects']);self.assertIn('expired_effects',r)
 def test_end_clears(self):
  s,_=cast(setup(),'Bless',targets=['a']);s,_=op(s,'end');self.assertFalse(s['advanced_effects']);self.assertIsNone(s['actors']['a']['concentration'])
 def test_chill_touch_duration(self):
  s,_=cast(setup(),'Chill Touch',(15,3,4),target='b');hp=s['actors']['b']['hp'];s,r=op(s,'heal',id='b',amount=10);self.assertEqual(r['healed'],0)
  for _ in range(3):s,_=op(s,'next')
  self.assertTrue(s['actors']['b']['advanced_mods']['no_heal']);s,_=op(s,'next');s,r=op(s,'heal',id='b',amount=1);self.assertEqual(r['healed'],1)
 def test_death_save_bless(self):
  s,_=cast(setup(),'Bless',target='c');a=s['actors']['c'];a['hp']=0;a['conditions']=['unconscious','prone'];r=m.death_save(a,Fixed(4,6));self.assertEqual(r['successes'],1)
 def test_stacking_same_spell(self):
  s,_=cast(setup(),'Bless',target='c');s,_=op(s,'next');s,_=op(s,'next');a=s['actors']['c'];a.update(spells=['Bless'],spell_ability='wis',slots={'1':2},slot_max={'1':2});s,_=op(s,'cast',id='c',spell='Bless',target='c',components_ok=True,clear_path=True);self.assertEqual(len(s['advanced_effects']),2);s,r=op(s,'save',(4,9),id='c',ability='wis',dc=15);self.assertEqual(r['bonus'],6)
class InstantSpells(unittest.TestCase):
 def test_misty_step(self):
  s,r=cast(setup(),'Misty Step',destination=[5,5],visible=True);self.assertEqual(s['actors']['a']['pos'],[5,5]);self.assertEqual(s['actors']['a']['budget']['movement'],30)
 def test_misty_occupied(self):self.assertRaises(m.RuleError,cast,setup(),'Misty Step',destination=[2,1],visible=True)
 def test_misty_wall(self):s=setup();s['walls']=[[1,2]];self.assertRaises(m.RuleError,cast,s,'Misty Step',destination=[1,3],visible=True)
 def test_mass_word(self):
  s=setup();s['actors']['a']['hp']=10;s['actors']['c']['hp']=10;s,r=cast(s,'Mass Healing Word',(4,4),targets=['a','c'],visible=True);self.assertEqual([s['actors'][id]['hp'] for id in ['a','c']],[21,21]);self.assertFalse(s['actors']['a']['budget']['bonus'])
 def test_heal(self):
  s=setup();s['actors']['a']['slots']['6']=1;s['actors']['c'].update(hp=1,conditions=['poisoned','blinded','deafened']);s,r=cast(s,'Heal',target='c',visible=True);self.assertEqual(s['actors']['c']['hp'],30);self.assertFalse(m.cond(s['actors']['c']))
 def test_mass_heal(self):
  s=setup();s['actors']['a']['slots']['9']=1;s['actors']['a']['hp']=1;s['actors']['c']['hp']=1;s,r=cast(s,'Mass Heal',amounts={'a':10,'c':20},visible=True);self.assertEqual((s['actors']['a']['hp'],s['actors']['c']['hp']),(11,21))
 def test_mass_heal_cap(self):
  s=setup();s['actors']['a']['slots']['9']=1;self.assertRaises(m.RuleError,cast,s,'Mass Heal',amounts={'a':400,'c':400},visible=True)
 def test_scorching_ray(self):
  s=setup();s['actors']['b']['pos']=[3,1];s,r=cast(s,'Scorching Ray',(15,3,3,1,15,4,4),targets=['b','b','b']);self.assertEqual(s['actors']['b']['hp'],26);self.assertEqual(len(r['effects']),3)
 def test_blight_plant(self):
  s=setup();s['actors']['b']['creature_type']='plant';s,r=cast(s,'Blight',tuple([4]*8),target='b',visible=True);self.assertTrue(r['save']['auto_fail']);self.assertEqual(s['actors']['b']['hp'],8)
 def test_blight_nonplant_half(self):
  s=setup();s['actors']['b']['creature_type']='humanoid';s,r=cast(s,'Blight',(20,*([4]*8)),target='b',visible=True);self.assertEqual(s['actors']['b']['hp'],24)
 def test_potion_all_tiers(self):
  for name,rolls,n in [('Potion of Healing',(4,4),10),('Potion of Healing (greater)',(4,)*4,20),('Potion of Healing (superior)',(4,)*8,40),('Potion of Healing (supreme)',(4,)*10,60)]:
   s=setup();s['actors']['a'].update(hp=1,max_hp=100,inventory={name:1});s,r=op(s,'potion',rolls,id='a',name=name,gm_touch=True);self.assertEqual(r['heal']['healed'],n);self.assertFalse(s['actors']['a']['inventory']);self.assertFalse(s['actors']['a']['budget']['bonus'])
 def test_potion_reject_missing(self):self.assertRaises(m.RuleError,op,setup(),'potion',id='a',name='Potion of Healing',gm_touch=True)
 def test_potion_administer(self):
  s=setup();s['actors']['a']['inventory']={'Potion of Healing':1};s['actors']['b']['hp']=1;s,r=op(s,'potion',(2,2),id='a',target='b',name='Potion of Healing',gm_touch=True);self.assertEqual(s['actors']['b']['hp'],7)

class Martial(unittest.TestCase):
 def make(self,name,kind='slashing',ability='str',cls='Fighter',level=5,mastery=True):
  s=setup(False);a=s['actors']['a'];a['level']=level;a['attacks']['blade']['type']=kind
  s,_=op(s,'enable_class',id='a',class_name=cls,gm_confirmed=True,sync_attacks=True);s,_=op(s,'enable_martial',id='a',gm_confirmed=True,profiles={'blade':{'weapon':name,'ability':ability,'mastery':mastery}});m.start(s,Fixed(),{'a':20,'b':10,'c':5});return s
 def strike(self,s,rolls,**q):return op(s,'martial_attack',rolls,id='a',target='b',weapon='blade',clear_path=True,**q)
 def test_graze(self):s,r=self.strike(self.make('Greatsword'),(1,));self.assertEqual(r['graze']['damage'],3)
 def test_push(self):s,r=self.strike(self.make('Warhammer','bludgeoning'),(15,3),push_squares=2,gm_large_or_smaller=True);self.assertEqual(s['actors']['b']['pos'],[3,1]);self.assertEqual(r['push']['feet'],5) # c occupies [4,1]
 def test_push_requires_size(self):s=self.make('Warhammer','bludgeoning');self.assertRaises(m.RuleError,self.strike,s,(15,3),push_squares=1);self.assertEqual(s['actors']['b']['hp'],40)
 def test_topple(self):s,r=self.strike(self.make('Battleaxe'),(15,3,1));self.assertIn('prone',m.cond(s['actors']['b']))
 def test_slow(self):
  s,r=self.strike(self.make('Club','bludgeoning'),(15,3));self.assertEqual(m.speed(s['actors']['b']),20);s,_=op(s,'next');s,_=op(s,'next');s,_=op(s,'next');self.assertEqual(m.speed(s['actors']['b']),30)
 def test_sap(self):
  s,_=self.strike(self.make('Longsword'),(15,3));s,_=op(s,'next');s,r=op(s,'attack',(20,1),id='b',target='a',weapon='blade',clear_path=True);self.assertEqual(r['mode'],'disadvantage');self.assertFalse(s['advanced_effects'])
 def test_vex_sequence(self):
  s=self.make('Shortsword','piercing','dex');spec={'target':'b','weapon':'blade','clear_path':True};s,r=op(s,'martial_sequence',(15,3,1,15,4),id='a',attacks=[spec,spec]);self.assertEqual(r['attacks'][1]['attack']['mode'],'advantage')
 def test_sneak_ally(self):
  s=self.make('Shortsword','piercing','dex','Rogue',mastery=False);s['actors']['c']['pos']=[3,1];s,r=self.strike(s,(15,3,2,2,2),sneak_attack=True);self.assertEqual(r['attack']['sneak_dice']['total'],6);self.assertEqual(r['attack']['effect']['damage'],12)
 def test_sneak_no_ally(self):s,r=self.strike(self.make('Shortsword','piercing','dex','Rogue',mastery=False),(15,3),sneak_attack=True);self.assertNotIn('sneak_dice',r['attack'])
 def test_steady_aim(self):
  s=self.make('Shortsword','piercing','dex','Rogue',mastery=False);s,_=op(s,'steady_aim',id='a');self.assertEqual(m.speed(s['actors']['a']),0);s,r=self.strike(s,(1,15,3,2,2,2),sneak_attack=True);self.assertEqual(r['attack']['mode'],'advantage');self.assertEqual(r['attack']['sneak_dice']['total'],6);s,_=op(s,'next');self.assertEqual(m.speed(s['actors']['a']),30)
 def test_steady_aim_after_move_rejected(self):
  s=self.make('Shortsword','piercing','dex','Rogue',mastery=False);s,_=op(s,'move',id='a',path=[[1,2]]);self.assertRaises(m.RuleError,op,s,'steady_aim',id='a')
 def test_unsupported_mastery(self):self.assertRaises(m.RuleError,self.make,'Scimitar')

if __name__=='__main__':unittest.main(verbosity=2)
