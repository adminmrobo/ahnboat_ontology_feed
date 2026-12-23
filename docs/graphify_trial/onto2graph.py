# ahnboat 온톨로지 스냅샷 → Graphify graph.json 형식 (뜻은 그대로, 관계는 모두 EXTRACTED)
import json,sys,collections
src,out=sys.argv[1:3]
C=[json.loads(l) for l in open(src+'/snapshot/concepts.jsonl')]
ids={c['id'] for c in C}
nodes=[{'id':c['id'],'label':c['ko'],'norm_label':c['ko'].lower(),'file_type':'concept','source_file':c['source_url'].split('#')[0].split('github.io/')[-1],'source_location':'#'+c['source_url'].split('#')[-1]} for c in C]
links=[];seen=set();miss=0
for c in C:
    for r in c['relations']:
        if r['target'] not in ids: miss+=1; continue
        k=(c['id'],r['target'],r['rel'])
        if k in seen or c['id']==r['target']: continue
        seen.add(k); links.append({'source':c['id'],'target':r['target'],'relation':r['rel'],'confidence':'EXTRACTED','confidence_score':1.0,'source_file':c['source_url'].split('#')[0].split('github.io/')[-1],'weight':1.0})
print(len(nodes),len(links),'missing target',miss,len(seen))
json.dump({'directed':True,'multigraph':False,'graph':{},'nodes':nodes,'links':links,'hyperedges':[]},open(out,'w'),ensure_ascii=False)
