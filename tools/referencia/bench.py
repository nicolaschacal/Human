import random, itertools, statistics
from multiprocessing import Pool
# ---------- SUDOKU 9x9 ----------
def sud_lleno(rng):
    g=[[0]*9 for _ in range(9)]
    def ok(r,c,v):
        if v in g[r]: return False
        if any(g[i][c]==v for i in range(9)): return False
        br,bc=r//3*3,c//3*3
        return all(g[i][j]!=v for i in range(br,br+3) for j in range(bc,bc+3))
    def bt(k):
        if k==81: return True
        r,c=divmod(k,9); vs=list(range(1,10)); rng.shuffle(vs)
        for v in vs:
            if ok(r,c,v):
                g[r][c]=v
                if bt(k+1): return True
        g[r][c]=0; return False
    bt(0); return g
UNID=[[(r,c) for c in range(9)] for r in range(9)]+[[(r,c) for r in range(9)] for c in range(9)]+[[(br+i,bc+j) for i in range(3) for j in range(3)] for br in (0,3,6) for bc in (0,3,6)]
PEERS={(r,c):set(x for u in UNID if (r,c) in u for x in u)-{(r,c)} for r in range(9) for c in range(9)}
def sud_resolver(p):
    tab=dict(p); tipos=[]; frente=[]
    while len(tab)<81:
        cand={c:set(range(1,10))-{tab[x] for x in PEERS[c] if x in tab} for c in PEERS if c not in tab}
        movs={}
        for c,s in cand.items():
            if len(s)==1: movs[c]=(next(iter(s)),'vecinas')
        for u in UNID:
            for v in range(1,10):
                if any(tab.get(c)==v for c in u): continue
                pos=[c for c in u if c in cand and v in cand[c]]
                if len(pos)==1: movs.setdefault(pos[0],(v,'linea'))
        if not movs: return None,None,None
        frente.append(len(movs)); c,(v,t)=next(iter(movs.items())); tab[c]=v; tipos.append(t)
    return tab,tipos,frente
def sudoku(seed):
    rng=random.Random(seed); g=sud_lleno(rng); sol={(r,c):g[r][c] for r in range(9) for c in range(9)}
    orden=list(sol); rng.shuffle(orden); p=dict(sol)
    objetivo=rng.choice([36,32,28,25])        # fácil / medio / difícil / muy difícil (dentro de la clase "sin técnicas avanzadas")
    for c in orden:
        if len(p)<=objetivo: break
        q=dict(p); del q[c]
        t,_,_=sud_resolver(q)
        if t==sol: p=q
    t,tipos,fr=sud_resolver(p)
    return ('sudoku',len(p),81-len(p),statistics.mean(fr),sum(x=='linea' for x in tipos)/len(tipos),sum(1 for x in fr if x<=2)/len(fr))
# ---------- AGENDA 7x7 (nunca dos iguales + cupo) ----------
K=['T','R','P']; N=7
def ag_resolver(p,cup):
    tab=dict(p); tipos=[]; frente=[]
    L=[[(i,j) for j in range(N)] for i in range(N)]+[[(i,j) for i in range(N)] for j in range(N)]
    while len(tab)<N*N:
        vac=[c for c in itertools.product(range(N),range(N)) if c not in tab]
        D={c:set(K)-{tab[v] for v in ((c[0],c[1]-1),(c[0]-1,c[1]),(c[0],c[1]+1),(c[0]+1,c[1])) if v in tab} for c in vac}
        if any(not d for d in D.values()): return None,None,None
        movs={c:(next(iter(d)),'vecinas') for c,d in D.items() if len(d)==1}
        for k,l in enumerate(L):
            ya=sum(tab.get(c)=='R' for c in l); pos=[c for c in l if c in D and 'R' in D[c]]
            if ya+len(pos)<cup[k]: return None,None,None
            if pos and ya+len(pos)==cup[k]:
                for c in pos: movs.setdefault(c,('R','linea'))
            if ya==cup[k]:
                for c in pos:
                    r=D[c]-{'R'}
                    if len(r)==1: movs.setdefault(c,(next(iter(r)),'linea'))
        if not movs: return None,None,None
        frente.append(len(movs)); c,(v,t)=next(iter(movs.items())); tab[c]=v; tipos.append(t)
    return tab,tipos,frente
def agenda(seed):
    rng=random.Random(seed)
    while True:
        sol={}; ok=True
        for i,j in itertools.product(range(N),range(N)):
            ops=[t for t in K if (j==0 or t!=sol[(i,j-1)]) and (i==0 or t!=sol[(i-1,j)])]
            sol[(i,j)]=rng.choice(ops)
        break
    L=[[(i,j) for j in range(N)] for i in range(N)]+[[(i,j) for i in range(N)] for j in range(N)]
    cup=[sum(sol[c]=='R' for c in l) for l in L]
    orden=list(sol); rng.shuffle(orden); p=dict(sol)
    for c in orden:
        q=dict(p); del q[c]
        t,_,_=ag_resolver(q,cup)
        if t==sol: p=q
    t,tipos,fr=ag_resolver(p,cup)
    return ('agenda',len(p),49-len(p),statistics.mean(fr),sum(x=='linea' for x in tipos)/len(tipos),sum(1 for x in fr if x<=2)/len(fr))
if __name__=='__main__':
    with Pool() as pool:
        s=pool.map(sudoku,range(300)); a=pool.map(agenda,range(300))
    def fila(nom,r):
        print(f'{nom:32s} casillas a llenar {statistics.median(x[2] for x in r):4.0f} · opciones disponibles por paso {statistics.median(x[3] for x in r):4.1f} · pasos que exigen mirar la fila/columna {statistics.median(x[4] for x in r)*100:3.0f}% · momentos "aprieta" (≤2 opciones) {statistics.median(x[5] for x in r)*100:3.0f}%')
    for lo,hi,n in ((33,99,'Sudoku fácil (33+ dadas)'),(29,32,'Sudoku medio (29-32 dadas)'),(0,28,'Sudoku difícil sin técnicas raras')):
        fila(n,[x for x in s if lo<=x[1]<=hi])
    fila('Agenda 7x7 (nuestro juego)',a)
