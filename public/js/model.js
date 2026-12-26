// 모델 주소. 파일 하나를 25MiB 한도 아래로 나눠 둔 것이라 순서대로 이어 붙인다.
const at = f => new URL('../model/' + f, import.meta.url).href;
export const MODEL = { graph: at('vision.onnx'), size: 93372416, parts: [0, 1, 2, 3].map(i => at('data.part' + i)) };
