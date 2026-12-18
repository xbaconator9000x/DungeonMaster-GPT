"""Deterministic, conservative 2-D tactical geometry; not full 5e visibility.
Every square is 5 ft. Walls block sight, including corner grazing. Creature
cover, darkness, heights and special senses remain GM decisions.
"""
import heapq
from mechanics import distance, pos, speed, require, incapacitated, cond

def clear_line(s,start,end):
    x,y=pos(s,start); ex,ey=pos(s,end)
    walls={tuple(p) for p in s['walls']}; dx=ex-x; dy=ey-y
    nx,ny=abs(dx),abs(dy); sx=(dx>0)-(dx<0); sy=(dy>0)-(dy<0)
    ix=iy=0
    if (x,y) in walls: return False
    while ix<nx or iy<ny:
        a=(1+2*ix)*ny; b=(1+2*iy)*nx
        if a==b:
            if (x+sx,y) in walls or (x,y+sy) in walls:return False
            x+=sx;y+=sy;ix+=1;iy+=1
        elif a<b:x+=sx;ix+=1
        else:y+=sy;iy+=1
        if (x,y) in walls:return False
    return True

def reachable(s,a,budget=None,avoid_reactions=True):
    start=tuple(a['pos']); budget=speed(a) if budget is None else budget
    require(type(budget) is int and 0<=budget<=1000,'Invalid movement budget')
    walls={tuple(p) for p in s['walls']}; difficult={tuple(p) for p in s['difficult']}
    occupied={tuple(x['pos']) for x in s['actors'].values() if x is not a and not x['dead']}
    enemies=[x for x in s['actors'].values() if x['team']!=a['team'] and not incapacitated(x) and x['budget'].get('reaction') and not x.get('oa_blocked',False)]
    cost={start:0}; prev={}; heap=[(0,start)]
    while heap:
        c,p=heapq.heappop(heap)
        if c!=cost[p]:continue
        for dx,dy in ((-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)):
            n=(p[0]+dx,p[1]+dy)
            if not (0<=n[0]<s['width'] and 0<=n[1]<s['height']) or n in walls or n in occupied:continue
            if dx and dy and ((n[0],p[1]) in walls or (p[0],n[1]) in walls):continue
            if avoid_reactions and not a['disengage'] and any(distance(p,x['pos'])<=5<distance(n,x['pos']) for x in enemies):continue
            nc=c+5*(1+int(n in difficult)+int('prone' in cond(a)))
            if nc<=budget and nc<cost.get(n,10**9):cost[n]=nc;prev[n]=p;heapq.heappush(heap,(nc,n))
    return cost,prev

def path_to(prev,end):
    p=tuple(end); path=[]
    while p in prev:path.append(list(p));p=prev[p]
    return path[::-1]

def plan(s,id):
    from mechanics import actor
    a=actor(s,id); require(s['active'] and s['order'][s['turn']]==id,'Not current actor')
    if incapacitated(a):return {'commands':[],'reason':'incapacitated'}
    if cond(a)&{'frightened','grappled','charmed','invisible','blinded'}:return {'commands':[],'reason':'GM must adjudicate contextual conditions'}
    enemies=sorted((x for x in s['actors'].values() if x['team']!=a['team'] and not x['dead'] and x['hp']>0),key=lambda x:x['id'])
    if not enemies:return {'commands':[],'reason':'no standing opponents'}
    if any(cond(x)&{'invisible'} for x in enemies):return {'commands':[],'reason':'GM must adjudicate visibility'}
    b=a['budget']; budget=max(0,speed(a)*(1+b['dashes'])-b['movement_spent']);start=tuple(a['pos'])
    costs,prev=reachable(s,a,budget)
    choices=[]
    if b['action']:
        for p,c in costs.items():
            for t in enemies:
                if not clear_line(s,p,t['pos']):continue
                d=distance(p,t['pos'])
                for w,profile in sorted(a['attacks'].items()):
                    if d>profile['long_range']:continue
                    disadvantaged=d>profile['range'] or (profile['ranged'] and any(not incapacitated(e) and distance(p,e['pos'])<=5 for e in enemies))
                    choices.append((int(disadvantaged),c,t['hp'],t['id'],w,p))
    if choices:
        _,_,_,target,w,p=min(choices);path=path_to(prev,p)
        commands=([{'op':'move','id':id,'path':path}] if path else [])+[{'op':'attack','id':id,'target':target,'weapon':w,'clear_path':True}]
        return {'commands':commands,'reason':'reachable attack; prefer normal range and short movement'}
    p=min(costs,key=lambda p:(min(distance(p,t['pos']) for t in enemies),costs[p],p));path=path_to(prev,p)
    commands=([{'op':'move','id':id,'path':path}] if path else [])
    if b['action']:commands.append({'op':'dodge','id':id})
    return {'commands':commands,'reason':'no reachable attack; approach and defend'}
