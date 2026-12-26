"""사진 모델을 브라우저용으로 고친다. 가중치 값은 그대로 두고 계산 순서만 바꾼다.
row   : 토큰마다 최댓값으로 나눈 뒤 8비트로 줄이고, 계산 뒤 되돌린다(토큰별 축소)
mix   : row에서 오차가 큰 계산(fc1, q, k, v)만 32비트로 한다
float : 가중치만 8비트로 보관하고 계산은 32비트로 한다
dq    : float과 같지만 계산할 때마다 가중치를 풀어 메모리를 줄인다
사용: python3 tools/convert-model.py row|mix|float|dq 출력파일"""
import sys,struct; from pathlib import Path; sys.path.insert(0,str(Path(__file__).parent)); from onnxlite import *
SRC=Path(__file__).resolve().parents[2]/'model-test/input/model/vision_model_int8.onnx'
def attr(name,v): # INT 또는 INTS
    return dump([(1,2,name)]+([(3,0,v),(20,0,2)] if isinstance(v,int) else [(8,0,x&(2**64-1)) for x in v]+[(20,0,7)]))
def node(op,i,o,attrs=()): return dump([(1,2,x) for x in i]+[(2,2,x) for x in o]+[(3,2,o[0]+b'_n'),(4,2,op)]+[(5,2,a) for a in attrs])
def scalar(name,x): return dump([(2,0,1),(8,2,name),(9,2,struct.pack('<f',x))])
def convert(mode,src=SRC,pick=lambda name:False):
    """pick이 참인 계산은 row 모드에서도 32비트로 한다"""
    base=mode
    m=parse(src.read_bytes()); gi=next(i for i,x in enumerate(m) if x[0]==7); g=parse(m[gi][2]); N=[parse(v) for f,_,v in g if f==1]; rest=[x for x in g if x[0]!=1]
    use={}
    for n in N:
        for x in many(n,1): use.setdefault(x,[]).append(n)
    dq={many(n,2)[0]:n for n in N if one(n,4)==b'DynamicQuantizeLinear'}; mmi=[n for n in N if one(n,4)==b'MatMulInteger']; after={}; pre={}; drop=set(); init=[]
    for n in mmi:
        a,w,az,wz=many(n,1); mode='float' if base in('float','dq') or pick(one(n,3).decode()) else 'row'; d=dq[a]; x=many(d,1)[0]; _,sc,_=many(d,2)
        cast=use[many(n,2)[0]]; assert len(cast)==1 and one(cast[0],4)==b'Cast'; mul=use[many(cast[0],2)[0]]; assert len(mul)==1 and one(mul[0],4)==b'Mul'; mul=mul[0]
        if mode=='row':
            r=x+b'_rowmax'; assert pre.get(id(d),1) is not None,'한 입력을 두 방식으로 씀'; pre[id(d)]=(x,r); out=many(mul,2)[0]; after[id(mul)]=(out,r)
        else:
            pre[id(d)]=None; drop.add(id(d)); init.append((sc,1.0)); wf=w+b'_f'; o=many(n,2)[0]
            n[:]=parse(node(b'MatMul',[x,wf],[o])); n.append((99,2,(w,wz)))
    axis=None; out=[]
    for n in N:
        if id(n) in drop: continue
        if id(n) in pre:
            x,r=pre[id(n)]
            out+=[node(b'Abs',[x],[r+b'_abs']),node(b'ReduceMax',[r+b'_abs'],[r+b'_raw'],[attr(b'axes',[-1]),attr(b'keepdims',1)]),node(b'Max',[r+b'_raw',b'row_eps'],[r]),node(b'Div',[x,r],[x+b'_rownorm'])]
            n=[(f,w,(x+b'_rownorm') if f==1 else v) for f,w,v in n]
        if id(n) in after:
            o,r=after[id(n)]; n=[(f,w,(o+b'_unrow') if f==2 else v) for f,w,v in n]; out+=[dump(n),node(b'Mul',[o+b'_unrow',r],[o])]; continue
        ex=[v for f,_,v in n if f==99]
        if ex: w,wz=ex[0]; out.append(node(b'DequantizeLinear',[w,b'dq_one'],[w+b'_f']) if base=='dq' else node(b'Cast',[w],[w+b'_f'],[attr(b'to',1)])); n=[x for x in n if x[0]!=99]
        out.append(dump(n))
    if base=='row': rest.append((5,2,scalar(b'row_eps',1e-6)))
    if base=='dq': rest.append((5,2,scalar(b'dq_one',1.0)))
    seen=set()
    for s,v in init:
        if s not in seen: seen.add(s); rest.append((5,2,scalar(s,v)))
    m[gi]=(7,2,dump([(1,2,x) for x in out]+rest)); return dump(m),len(mmi)
MIX=lambda name:'fc1' in name or any(p+'_proj' in name for p in 'qkv')
if __name__=='__main__': b,k=convert('row',pick=MIX) if sys.argv[1]=='mix' else convert(sys.argv[1]); Path(sys.argv[2]).write_bytes(b); print(sys.argv[1],k,'곳',len(b))
