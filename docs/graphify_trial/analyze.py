# 온톨로지 스냅샷 + Graphify 묶음 결과 → 이어지지 않은 같은 이름 개념, 외톨이 개념 목록
import json,collections,re,csv,sys,itertools
src,graph,out=sys.argv[1:4]
C=[json.loads(l) for l in open(src+'/snapshot/concepts.jsonl',encoding='utf-8')]
D={c['id']:c for c in C}
g=json.load(open(graph,encoding='utf-8')); com={n['id']:n.get('community') for n in g['nodes']}
def series(c): return c['source_url'].split('github.io/')[-1].split('/')[0]
def key(s): return re.sub(r'[\s·\-_]+','',re.sub(r'\(.*?\)','',s or '')).lower()
adj=collections.defaultdict(set)
for c in C:
    for r in c['relations']: adj[c['id']].add(r['target']);adj[r['target']].add(c['id'])
nm=collections.defaultdict(list)
for c in C:
    if key(c['ko']): nm[key(c['ko'])].append(c)
rows=[]
for k,v in nm.items():
    if len({series(x) for x in v})<2: continue
    pairs=list(itertools.combinations(v,2)); linked=sum(b['id'] in adj[a['id']] for a,b in pairs)
    ens={key(x['en']) for x in v if x['en']}
    cs={com.get(x['id']) for x in v}
    rows.append(dict(name=v[0]['ko'],n=len(v),series=len({series(x) for x in v}),pairs=len(pairs),linked=linked,same_en=len(ens)<=1,ens=' | '.join(sorted({x['en'] or '' for x in v})),groups=len(cs),ids=' | '.join(x['id'] for x in v),urls=' | '.join(x['source_url'] for x in v)))
rows.sort(key=lambda r:(not r['same_en'],-r['n'],r['name']))
none=[r for r in rows if r['linked']==0]
print('여러 시리즈에 걸친 같은 이름 묶음',len(rows),'개념',sum(r['n'] for r in rows))
print('직접 관계 0인 묶음',len(none),'영문도 같음',sum(r['same_en'] for r in none),'영문 다름',sum(not r['same_en'] for r in none))
print('Graphify 묶음이 갈린 것',sum(r['groups']>1 for r in none), '영문같음 중',sum(r['groups']>1 for r in none if r['same_en']))
iso=[c for c in C if not adj[c['id']]]
print('외톨이',len(iso),collections.Counter(series(c) for c in iso).most_common(6))
W=lambda f,h,rs: csv.writer(open(out+'/'+f,'w',encoding='utf-8-sig',newline='')).writerows([h]+rs)
W('same_name_candidates.csv',['개념','영문 이름','판정','개념 수','시리즈 수','Graphify 묶음 수','개념 id','주소'],[[r['name'],r['ens'],'영문도 같음 (우선 검토)' if r['same_en'] else '영문 다름 (뜻 확인)',r['n'],r['series'],r['groups'],r['ids'],r['urls']] for r in none])
W('isolated_concepts.csv',['개념','영문 이름','종류','시리즈','개념 id','주소'],[[c['ko'],c['en'],c['kind_ko'],series(c),c['id'],c['source_url']] for c in sorted(iso,key=lambda c:(series(c),c['ko']))])
