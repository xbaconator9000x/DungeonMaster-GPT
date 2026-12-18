"""Deterministic combat/persistence demo with original, GM-defined actors."""
import argparse,json
from pathlib import Path
from campaign import initialize,apply,get,verify,journal

def demo(path):
 initialize(path,'gondara-demo',8,8)
 scores=dict(str=10,dex=14,con=14,int=12,wis=16,cha=10)
 w={'bonus':4,'damage':'1d6+2','type':'piercing','range':5,'long_range':5,'ranged':False}
 steps=[
 {'op':'create','id':'mira','name':'Mira','team':'party','scores':scores,'hp':20,'ac':15,'position':[1,1],'level':3,'spell_ability':'wis','spells':['Sacred Flame','Cure Wounds','Healing Word'],'slots':{'1':4,'2':2},'attacks':{'Dagger':w}},
 {'op':'create','id':'guard','name':'Practice Guard','team':'opponents','scores':scores,'hp':16,'ac':12,'position':[3,1],'pc':False,'attacks':{'Dagger':w}},
 {'op':'note','text':'Training encounter; recover a practice token.'},
 {'op':'start','initiatives':{'mira':18,'guard':10}},
 {'op':'move','id':'mira','path':[[2,1]]},
 {'op':'attack','id':'mira','target':'guard','weapon':'Dagger','clear_path':True},
 {'op':'next'},
 ]
 for step in steps:apply(path,step)
 if not get(path)['state']['actors']['guard']['dead']:
  apply(path,{'op':'attack','id':'guard','target':'mira','weapon':'Dagger','clear_path':True})
  apply(path,{'op':'next'})
  if not get(path)['state']['actors']['mira']['dead'] and get(path)['state']['actors']['mira']['hp']>0:
   apply(path,{'op':'cast','id':'mira','target':'mira','spell':'Healing Word','clear_path':True,'components_ok':True})
   apply(path,{'op':'cast','id':'mira','target':'guard','spell':'Sacred Flame','clear_path':True,'components_ok':True})
 apply(path,{'op':'end'})
 apply(path,{'op':'note','text':'GM ends training encounter.'})
 apply(path,{'op':'inventory','id':'mira','name':'Practice token','delta':1})
 apply(path,{'op':'xp','id':'mira','amount':100})
 return {'replay':verify(path),'events':journal(path),'final':get(path)}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('db',type=Path);a=p.parse_args();print(json.dumps(demo(a.db),indent=2))
