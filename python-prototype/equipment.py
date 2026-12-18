"""Opt-in ordinary SRD equipment and exact copper accounting (pp. 89–93).
Not a magic item, encumbrance, ammunition or alternate AC simulator.
"""
from character import TABLE
from srd_tables import armor_ac,weapon_profile
import mechanics as m
OPS={'gear_enable','gear_trade','gear_equip'}
CATALOG={**TABLE['weapons'],**TABLE['armor']}

def funds(a):return a['gp']*100+a.get('coin_remainder_cp',0)
def owned(a,name):return a['inventory'].get(name,0)>0

def protect(a,name,remaining):
    g=a.get('gear',{});m.require(remaining>=1 or name not in (g.get('armor'),g.get('weapon'),'Shield' if g.get('shield') else None),'Unequip last equipped item first')

def sync(a):
    g=a.get('gear',{});w=g.get('weapon');p=g.get('weapon_settings')
    if w and p:a['attacks'][w]=weapon_profile(TABLE,w,a['scores'],a['pb'] if p['proficient'] else 0,p['ability'],p['mode'],p['two_hands']);a.pop('martial_profiles',None);a.pop('combo_profiles',None)


def dispatch(s,op,q,rng):
    m.require(not s['active'] and q.get('gm_confirmed') is True,'GM approval outside combat required');a=m.actor(s,q['id']);m.require(a['pc'] and not a['dead'],'Living PC required')
    if op=='gear_enable':
        m.require('gear' not in a,'Gear already enabled');base=m.integer(q['base_speed'],0,200);training=q.get('armor_training',[]);m.require(isinstance(training,list) and len(set(training))==len(training) and set(training)<= {'Light Armor','Medium Armor','Heavy Armor','Shield'},'Invalid armor training');a['gear']={'base_speed':base,'armor_training':training,'armor':None,'shield':False,'weapon':None,'configured':False};a['coin_remainder_cp']=m.integer(q.get('remainder_cp',0),0,99);return {'gear':a['gear'],'funds_cp':funds(a),'note':'GM confirms standard AC calculation and base speed; existing profile unchanged until equipped'}
    g=a.get('gear');m.require(g is not None,'Enable gear first')
    if op=='gear_trade':
        name=q['name'];m.require(name in CATALOG,'Unknown ordinary SRD gear');n=m.integer(q.get('quantity',1),1,100);mode=q['mode'];m.require(mode in ('buy','sell'),'Invalid trade');m.require(q.get('gm_stock_confirmed') is True,'GM confirms merchant stock or willingness to buy');base=CATALOG[name]['price_cp'];price=m.integer(q.get('unit_cp',base if mode=='buy' else base//2),0,10**9);m.require('unit_cp' not in q or q.get('gm_price_confirmed') is True,'GM confirms negotiated price');total=price*n;bal=funds(a);qty=a['inventory'].get(name,0)
        if mode=='buy':m.require(bal>=total,'Insufficient funds');bal-=total;qty+=n
        else:
            m.require(qty>=n,'Insufficient gear');m.require(qty-n>=1 or name not in (g['armor'],g['weapon'],'Shield' if g['shield'] else None),'Unequip last equipped item before sale');qty-=n;bal+=total
        a['gp'],a['coin_remainder_cp']=divmod(bal,100)
        if qty:a['inventory'][name]=qty
        else:a['inventory'].pop(name,None)
        return {'name':name,'mode':mode,'quantity':qty,'total_cp':total,'funds_cp':bal,'page':CATALOG[name]['page']}
    armor=q.get('armor');shield=m.flag(q.get('shield',False));weapon=q.get('weapon');m.require(armor is None or (armor in TABLE['armor'] and TABLE['armor'][armor]['category']!='Shield' and owned(a,armor) and TABLE['armor'][armor]['category'] in g['armor_training']),'Owned, trained armor required');m.require(not shield or (owned(a,'Shield') and 'Shield' in g['armor_training']),'Owned, trained shield required');m.require(weapon is None or weapon in TABLE['weapons'] and owned(a,weapon),'Owned weapon required');m.require(q.get('gm_standard_ac') is True,'GM confirms standard AC, no alternate AC or magic modifiers');profile=None
    if weapon:
        w=TABLE['weapons'][weapon];two=m.flag(q.get('two_hands',False));m.require(not shield or not(two or 'Two-Handed' in w['properties']),'Shield incompatible with two-handed weapon');m.require(q.get('gm_proficient') in (True,False) and type(q.get('gm_proficient')) is bool,'Confirm weapon proficiency');profile=weapon_profile(TABLE,weapon,a['scores'],a['pb'] if q['gm_proficient'] else 0,q.get('ability'),q.get('mode','normal'),two)
    # Explicitly replace only managed weapon profiles; preserve unrelated approved attacks.
    old=g['weapon'];m.require(weapon is None or weapon not in a['attacks'] or weapon==old or q.get('gm_replace_profile') is True,'GM confirms replacement of existing attack profile')
    if old:a['attacks'].pop(old,None)
    if profile:a['attacks'][weapon]=profile
    # Changed equipment may invalidate manually approved mastery/combo profiles.
    for key in ('martial_profiles','combo_profiles'):
        if key in a:del a[key]
    a['ac']=armor_ac(TABLE,armor,m.mod(a['scores']['dex']),shield);minimum=TABLE['armor'][armor]['strength_min'] if armor else None;a['speed']=max(0,g['base_speed']-(10 if minimum and a['scores']['str']<minimum else 0));g.update(armor=armor,shield=shield,weapon=weapon,configured=True,weapon_settings={'proficient':q['gm_proficient'],'ability':q.get('ability'),'mode':q.get('mode','normal'),'two_hands':two} if weapon else None);return {'gear':g,'ac':a['ac'],'speed':a['speed'],'attack':profile,'note':'Reapprove mastery/combo profiles after equipment changes; no magic, encumbrance or ammunition simulation','pages':[91,92]}
