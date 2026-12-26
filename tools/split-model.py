"""모델에서 큰 값만 따로 떼어 낸다. 브라우저가 모델을 여는 동안 같은 값을 여러 벌 들고 있지 않게 해 메모리를 줄인다.
사용: python3 tools/split-model.py 모델.onnx 출력폴더  → vision.onnx, vision.data"""
import sys; from pathlib import Path; sys.path.insert(0,str(Path(__file__).parent)); from onnxlite import *
m=parse(Path(sys.argv[1]).read_bytes()); gi=next(i for i,x in enumerate(m) if x[0]==7); g=parse(m[gi][2]); data=bytearray(); O=Path(sys.argv[2])
for i,(f,w,v) in enumerate(g):
    if f!=5: continue
    t=parse(v); raw=one(t,9)
    if raw is None or len(raw)<4096: continue
    data+=b'\0'*(-len(data)%4096); kv=lambda k,x: (13,2,dump([(1,2,k),(2,2,str(x).encode())]))
    g[i]=(5,2,dump([x for x in t if x[0]!=9]+[kv(b'location','vision.data'),kv(b'offset',len(data)),kv(b'length',len(raw)),(14,0,1)])); data+=raw
m[gi]=(7,2,dump(g)); (O/'vision.onnx').write_bytes(dump(m)); (O/'vision.data').write_bytes(data); print('vision.onnx',(O/'vision.onnx').stat().st_size,'vision.data',len(data))
