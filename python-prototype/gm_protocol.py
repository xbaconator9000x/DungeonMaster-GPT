"""Human-reviewed JSON handoff between a narrative GM and authoritative engine.
No external model or API call. A proposal never executes until explicit approval.
The token binds a proposal to a campaign revision/state and exact commands; it
is a consistency checksum, not an authorization credential.
"""
import argparse,json,hashlib
from pathlib import Path
from campaign import get,apply_batch,digest,dump
from gm_context import project
from mechanics import require,RuleError
from story import text
# Deliberately excludes raw damage, arbitrary inventory creation, notes, build edits,
# state overwrite, file access, scenario injection and source substitutions.
ALLOWED={'move','stand','dash','dodge','disengage','tactical_attack','martial_attack','attack_sequence','martial_sequence','cast','steady_aim','second_wind','action_surge','cunning_action','lay_on_hands','potion','drop_concentration','automated_turn','next','scene_choose','scene_check','encounter_launch','encounter_resolve'}
MAX_COMMANDS=12
INSTRUCTIONS='Propose only commands in allowed_operations. Never invent stats, rolls, spell effects, missing rules or state changes. Use existing actor and scene IDs. Narrative is a proposal, not a record of success. Stop for GM review on ambiguity. The engine executes the approved commands, then provides authoritative results. Do not claim that a proposed action succeeded before the result.'

def request(db):
    g=get(db);s=g['state'];return {'protocol':'dm-gm-handoff-1','revision':g['revision'],'state_hash':digest(s),'context':project(s,'gm'),'allowed_operations':sorted(ALLOWED),'maximum_commands':MAX_COMMANDS,'response_shape':{'revision':g['revision'],'state_hash':digest(s),'narrative':'Proposed narration','commands':[],'needs_review':[]},'instructions':INSTRUCTIONS}

def validate(db,p):
    require(isinstance(p,dict) and set(p)=={'revision','state_hash','narrative','commands','needs_review'},'Invalid proposal fields');g=get(db);require(type(p['revision']) is int and p['revision']==g['revision'] and p['state_hash']==digest(g['state']),'Stale proposal; regenerate context');require(isinstance(p['narrative'],str) and len(p['narrative'])<=12000,'Narrative too large');require(isinstance(p['needs_review'],list) and len(p['needs_review'])<=20 and all(isinstance(x,str) and len(x)<=1000 for x in p['needs_review']),'Invalid review notes');cs=p['commands'];require(isinstance(cs,list) and len(cs)<=MAX_COMMANDS,'Too many commands');require(len(dump(p))<=150000,'Proposal too large');s=g['state']
    for c in cs:
        require(isinstance(c,dict) and c.get('op') in ALLOWED,'Operation not permitted in handoff');require(not c.get('gm_override'),'Override requires direct GM command');
        if 'id' in c:require(isinstance(c['id'],str) and c['id'] in s['actors'],'Unknown actor ID')
        if 'target' in c:require(isinstance(c['target'],str) and c['target'] in s['actors'],'Unknown target ID')
    return {'revision':g['revision'],'approval_checksum':digest(p),'commands':cs,'narrative':p['narrative'],'needs_review':p['needs_review'],'status':'awaiting_human_approval','note':'Shape/identity validation only; mechanical legality is checked atomically on execution. No dice rolled.'}

def commit(db,p,checksum,approved=False):
    v=validate(db,p);require(approved is True and checksum==v['approval_checksum'],'Explicit approval of exact proposal checksum required');require(not p['needs_review'],'Resolve review notes before committing');require(bool(p['commands']),'No mechanical commands to commit');r=apply_batch(db,p['commands'],p['revision']);return {'status':'committed','result':r,'context':project(get(db)['state'],'gm'),'note':'Narrative proposal not automatically added to journal; render actual results after execution.'}

def main():
    p=argparse.ArgumentParser();p.add_argument('db',type=Path);sp=p.add_subparsers(dest='op',required=True);sp.add_parser('request');v=sp.add_parser('review');v.add_argument('proposal',type=Path);a=sp.add_parser('commit');a.add_argument('proposal',type=Path);a.add_argument('--checksum',required=True);a.add_argument('--approve',action='store_true');q=p.parse_args()
    try:
        if q.op=='request':r=request(q.db)
        else:
            proposal=json.loads(q.proposal.read_text());r=validate(q.db,proposal) if q.op=='review' else commit(q.db,proposal,q.checksum,q.approve)
        print(json.dumps(r,indent=2,ensure_ascii=False))
    except (RuleError,KeyError,ValueError,TypeError) as e:p.exit(2,str(e)+'\n')
if __name__=='__main__':main()
