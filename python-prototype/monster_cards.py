"""Extract partial SRD monster stat headers and strictly simple attack profiles.
No commercial text copied. CC-BY-4.0; see srd/ATTRIBUTION.txt.
Unparsed traits/actions are never silently promoted to executable behavior.
"""
import json,re,sqlite3
from pathlib import Path
from collections import Counter
from contextlib import closing
from mechanics import mod,DAMAGE
ROOT=Path(__file__).resolve().parent
ATTR=(ROOT/'srd/ATTRIBUTION.txt').read_text().strip()
TYPE=re.compile(r'^(Tiny|Small|Medium|Large|Huge|Gargantuan) (.+?), (.+)$')
SCORES=('Str','Dex','Con','Int','Wis','Cha')
SIGN=r'[+-]\d+'
def normalize(t):return t.replace('−','-').replace('\u00a0',' ').replace('\u00ad','').replace('\u200b','')
def build():
    with closing(sqlite3.connect(ROOT/'srd/srd.sqlite3')) as c:
        pages=c.execute('SELECT page,raw_text FROM pages WHERE page BETWEEN 258 AND 364 ORDER BY page').fetchall()
    with closing(sqlite3.connect(ROOT/'catalog.sqlite3')) as c:
        indexed=dict(c.execute("SELECT name,page FROM entries WHERE source='SRD5.2.1' AND category='monster'"))
    lines=[];pmap=[]
    for p,t in pages:
        for l in normalize(t).splitlines():
            l=l.strip()
            if not l or l==str(p) or l=='System Reference Document 5.2.1':continue
            lines.append(l);pmap.append(p)
    starts=[]
    for i in range(1,len(lines)-1):
        if TYPE.fullmatch(lines[i]) and lines[i+1].startswith('AC ') and lines[i-1] in indexed:starts.append(i-1)
    cards={};errors={}
    for j,i in enumerate(starts):
        name=lines[i];stop=starts[j+1] if j+1<len(starts) else len(lines);block=' '.join(lines[i:stop]);page=pmap[i]
        try:
            size,typ,alignment=TYPE.fullmatch(lines[i+1]).groups();header=re.search(r'\bAC (\d+)\s+Initiative ('+SIGN+r')\s*\((\d+)\)\s+HP (\d+)\s*\(([^)]+)\)\s+Speed (.*?)\s+MOD SAVE',block);assert header,'Header pattern'
            ac,initiative,init_score,hp,hp_dice,movement=header.groups();scores={};saves={};remainder=block[header.end():];pat=r'\b(Str|Dex|Con|Int|Wis|Cha)\s+(\d+)\s+('+SIGN+r')\s+('+SIGN+r')';anomalies=[]
            if name=='Young White Dragon':
                # Printed p.340 shows an unsigned 2 in the INT save column. Preserve
                # the literal numeric value and require GM review rather than inventing a minus.
                remainder,nfix=re.subn(r'\bInt\s+6\s+-2\s+2(?=\s+Wis)', 'Int 6 -2 +2',remainder,count=1);assert nfix==1,'Unexpected INT source column';anomalies.append('Page 340 prints INT save as unsigned 2; interpreted literally as +2, not independently errata-verified. GM review required.')
            matches=list(re.finditer(pat,remainder));assert len(matches)>=6,'Six ability columns missing'
            for expected,match in zip(SCORES,matches[:6]):
                ab,score,modifier,save=match.groups();assert ab==expected and mod(int(score))==int(modifier),'Ability column mismatch';scores[ab.lower()]=int(score);saves[ab.lower()]=int(save)
            cr=re.search(r'\bCR (\d+(?:/\d+)?)\s*\((.*?)\bPB \+(\d+)\)',remainder);assert cr,'CR/PB missing';crv,xp_text,pb=cr.groups();xp=re.search(r'(?:XP\s+([\d,]+)|([\d,]+)\s+XP)',xp_text);assert xp,'XP missing';xp=int((xp[1] or xp[2]).replace(',',''))
            speed=re.match(r'(\d+) ft\.',movement);assert speed,'Walking speed missing'
            # Strictly only attacks whose entire damage clause is a single dice expression.
            # Match across wrapped lines, excluding any extra sentence/conditional after damage.
            attacks={};action_text=block.split(' Actions ',1)[1] if ' Actions ' in block else '';action_text=re.split(r' (?:Bonus Actions|Reactions|Legendary Actions) ',action_text,maxsplit=1)[0]
            pattern=r'(?:^|(?<=\. ))([A-Z][A-Za-z ]{0,35})\. (Melee|Ranged) Attack Roll: ('+SIGN+r'), (?:reach|range) (\d+)(?:/(\d+))?\s*ft\. Hit: \d+ \((\d+d(?:4|6|8|10|12|20)(?:\s*[+-]\s*\d+)?)\) ([A-Za-z]+) damage\.(?= (?:[A-Z][A-Za-z ]{0,35}\. (?:Melee|Ranged) Attack Roll:|Bonus Actions|Reactions|Legendary Actions|[A-Z][A-Za-z -]+ (?:Tiny|Small|Medium|Large|Huge|Gargantuan) )|$)'
            for a in re.finditer(pattern,action_text):
                n,mode,bonus,r1,r2,dice,kind=a.groups();kind=kind.lower()
                if kind not in DAMAGE:continue
                attacks[n]={'bonus':int(bonus),'damage':re.sub(r'\s+','',dice),'type':kind,'range':int(r1),'long_range':int(r2 or r1),'ranged':mode=='Ranged'}
            cards[name]={'name':name,'page':page,'index_page':indexed[name],'size':size,'creature_type':typ,'alignment':alignment,'ac':int(ac),'initiative_modifier':int(initiative),'initiative_score':int(init_score),'hp':int(hp),'hp_dice':hp_dice,'movement':movement,'walking_speed':int(speed[1]),'scores':scores,'save_bonuses':saves,'cr':crv,'xp':xp,'pb':int(pb),'simple_attack_candidates':attacks,'source_anomalies':anomalies,'coverage':'header only; traits, resistances, immunities, movement modes, action riders, special actions and all other effects require GM review'}
        except (AssertionError,ValueError,AttributeError) as e:errors[name]=str(e)
    missing=sorted(set(indexed)-set(cards));return {'source':'SRD5.2.1','license':'CC-BY-4.0','attribution':ATTR,'changes':'Normalized stat block headers and strictly matched basic attack candidates; incomplete mechanics explicitly flagged.','indexed_names':len(indexed),'cards':cards,'missing':missing,'parse_errors':errors}
if __name__=='__main__':
    d=build();(ROOT/'srd_monster_cards.json').write_text(json.dumps(d,ensure_ascii=False,indent=2));print(json.dumps({'indexed':d['indexed_names'],'parsed':len(d['cards']),'missing':d['missing'],'errors':d['parse_errors'],'attack_candidates':sum(len(c['simple_attack_candidates']) for c in d['cards'].values())},indent=2))
