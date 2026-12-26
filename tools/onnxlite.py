"""ONNX 파일을 읽고 고치는 최소 도구(protobuf 직접 해석). onnx 패키지 없이 쓴다."""
def rv(b,i):
    r=s=0
    while 1:
        c=b[i]; i+=1; r|=(c&127)<<s; s+=7
        if c<128: return r,i
def wv(n):
    o=bytearray()
    while 1:
        c=n&127; n>>=7; o.append(c|(128 if n else 0))
        if not n: return bytes(o)
def parse(b):
    i=0; out=[]
    while i<len(b):
        k,i=rv(b,i); f,w=k>>3,k&7
        if w==0: v,i=rv(b,i)
        elif w==2: n,i=rv(b,i); v=bytes(b[i:i+n]); i+=n
        elif w==5: v=bytes(b[i:i+4]); i+=4
        elif w==1: v=bytes(b[i:i+8]); i+=8
        out.append((f,w,v))
    return out
def dump(fs): return b''.join(wv(f<<3|w)+(wv(v) if w==0 else wv(len(v))+v if w==2 else v) for f,w,v in fs)
def one(fs,f,d=None): return next((v for a,_,v in fs if a==f),d)
def many(fs,f): return [v for a,_,v in fs if a==f]
