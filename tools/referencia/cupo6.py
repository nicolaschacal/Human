import random, itertools, json
K=['T','R','P']; NOM={'T':'Trabajo','R':'Reunión','P':'Pausa'}
def pred(G,t): return [s for s in K if t in G[s]]
def resolver(p,G,N,cf,cc):
    tab=dict(p); pasos=[]
    L=[('f',i,[(i,j) for j in range(N)]) for i in range(N)]+[('c',j,[(i,j) for i in range(N)]) for j in range(N)]
    cupo=lambda t,i: cf[i] if t=='f' else cc[i]
    while len(tab)<N*N:
        vac=[(i,j) for i,j in itertools.product(range(N),range(N)) if (i,j) not in tab]
        D={}
        for i,j in vac:
            d=set(K)
            for v,tipo in (((i,j-1),0),((i-1,j),0),((i,j+1),1),((i+1,j),1)):
                if v in tab: d&=set(G[tab[v]]) if tipo==0 else set(pred(G,tab[v]))
            D[(i,j)]=d
        if any(not d for d in D.values()): return None,None
        # 1) local puro
        loc=[c for c in vac if len(D[c])==1]
        if loc:
            c=loc[0]; tab[c]=D[c].pop(); pasos.append((c,tab[c],'local',None)); continue
        # 2) cupos: lleno -> sacar R; justo -> poner R
        hecho=False
        for t,i,cel in L:
            ya=sum(tab.get(c)=='R' for c in cel); pos=[c for c in cel if c in D and 'R' in D[c]]
            if ya+len(pos)<cupo(t,i): return None,None
            if pos and ya+len(pos)==cupo(t,i):
                c=pos[0]; tab[c]='R'; pasos.append((c,'R','cupo_falta',(t,i))); hecho=True; break
            if ya==cupo(t,i):
                for c in pos:
                    if len(D[c]-{'R'})==1:
                        tab[c]=(D[c]-{'R'}).pop(); pasos.append((c,tab[c],'cupo_lleno',(t,i))); hecho=True; break
                if hecho: break
        if not hecho: return None,None
    return tab,pasos
def generar(N,G,rng,intentos):
    mejor=None
    for _ in range(intentos):
        sol={}; ok=True
        for i,j in itertools.product(range(N),range(N)):
            ops=[t for t in K if (j==0 or t in G[sol[(i,j-1)]]) and (i==0 or t in G[sol[(i-1,j)]])]
            if not ops: ok=False;break
            sol[(i,j)]=rng.choice(ops)
        if not ok: continue
        filas=[''.join(sol[(i,j)] for j in range(N)) for i in range(N)]
        if all(sol[(i,j)]==sol[(j,i)] for i in range(N) for j in range(N)) or sum(sol[(i,j)]=='R' for i in range(N) for j in range(N))<5 or len(set(filas))<N or any(b[1:]==a[:-1] or b[:-1]==a[1:] for a,b in zip(filas,filas[1:])): continue
        cf=[sum(sol[(i,j)]=='R' for j in range(N)) for i in range(N)]; cc=[sum(sol[(i,j)]=='R' for i in range(N)) for j in range(N)]
        orden=list(sol); rng.shuffle(orden); p=dict(sol)
        for c in orden:
            q=dict(p); del q[c]
            t,_=resolver(q,G,N,cf,cc)
            if t==sol: p=q
        t,pasos=resolver(p,G,N,cf,cc)
        if t!=sol: continue
        nc=sum(1 for x in pasos if x[2]!='local')
        ceros=sum(1 for x in cf+cc if x==0)
        if ceros>1 or len(p)>5: continue
        score=nc*3-len(p)*2+sum(1 for x in pasos if x[2]=='cupo_falta')*2
        if mejor is None or score>mejor[0]: mejor=(score,sol,p,pasos,cf,cc,nc)
    return mejor
rng=random.Random(31)
MAN={'Anti-Monotonía':{'T':{'R','P'},'R':{'T','P'},'P':{'T','R'}},'Recuperación':{'T':{'T','R'},'R':{'P'},'P':{'T','R'}}}
res={}
for nom,G in list(MAN.items())[:1]:
    for N in (6,):
        m=generar(N,G,rng,7000)
        if not m: print(nom,N,'nada'); continue
        _,sol,p,pasos,cf,cc,nc=m
        print(f'{nom} {N}x{N}: dadas {len(p)}, pasos {len(pasos)}, pasos que usan el cupo {nc} ({nc*100//len(pasos)}%)')
        res['dificil']=(G,sol,p,pasos,cf,cc)
G,sol,p,pasos,cf,cc=res['dificil']
N=6
print('cupos filas',cf,'cols',cc)
for i in range(N): print(' '.join(p.get((i,j),'·') for j in range(N)))
print()
for i in range(N): print(' '.join(sol[(i,j)] for j in range(N)))
json.dump({k:{'G':{a:sorted(b) for a,b in v[0].items()},'SOL':[''.join(v[1][(i,j)] for j in range(len(v[4]))) for i in range(len(v[4]))],'PIS':{f'{i},{j}':x for (i,j),x in v[2].items()},'CF':v[4],'CC':v[5],'PASOS':[[f'{c[0]},{c[1]}',t,ty,ln] for c,t,ty,ln in v[3]]} for k,v in res.items()},open('cupo6.json','w'),ensure_ascii=False)
