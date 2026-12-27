"""tokenizers 1.0 기준. 문구 9종의 값을 미리 계산해 public/data/kinds.json에 저장한다. 문구는 model-test의 테스트와 같다."""
import base64, json; from pathlib import Path; import numpy as np, onnxruntime as ort; from tokenizers import Tokenizer, Padding, Truncation
A=Path(__file__).resolve().parents[1]; I=A.parent/'model-test/input/model'
K=[('rest','concept',['a cozy, relaxed dog resting comfortably at home']),('happy','concept',['a happy, cheerful dog full of joy']),('outdoors','concept',['a dog enjoying a day outdoors']),('loved','concept',['a dog being loved and cared for by people']),
('ball','action',['a dog playing with a ball','a dog chasing a ball on the grass']),('eat','action',['a photo of a dog eating','a photo of a dog chewing a snack','a photo of a dog eating from a bowl']),
('toy','item',['a photo of a dog playing with a toy','a photo of a dog with a toy','a dog biting a toy']),('clothes','item',['a dog wearing clothes','a dog wearing a sweater or raincoat']),('towel','item',['a dog tucked into a blanket','a dog lying on a knitted throw'])]
s=ort.InferenceSession(str(I/'text_model_int8.onnx'),providers=['CPUExecutionProvider']); t=Tokenizer.from_file(str(I/'tokenizer.json')); t.padding=Padding(length=64,pad_id=0,pad_token='<pad>'); t.truncation=Truncation(64); t=t.compile()
def vec(x):
    v=s.run(['pooler_output'],{'input_ids':np.array([t.encode(x.lower()).ids],np.int64)})[0][0]; return base64.b64encode((v/np.linalg.norm(v)).astype('<f4').tobytes()).decode()
out=[]
for i,g,ps in K:
    e={'id':i,'group':g,'dog':[vec(p) for p in ps],'cat':[vec(p.replace('dog','cat')) for p in ps]}
    out.append(e)
F=A/'public/data/kinds.json'; F.parent.mkdir(exist_ok=True); old=json.loads(F.read_text()) if F.exists() else {}; gate={k['id']:k['sure'] for k in old.get('kinds',[]) if 'sure' in k}   # 학습한 판별기는 그대로 둔다
for e in out: e|={'sure':gate[e['id']]} if e['id'] in gate else {}
F.write_text(json.dumps(({'bad':old['bad']} if 'bad' in old else {})|{'quality':{a:[vec(f'a sharp bright photo of a {a}'),vec(f'a blurry dark photo of a {a}')] for a in('dog','cat')},'kinds':out})); print(len(out))
