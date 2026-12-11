// all-MiniLM-L6-v2 sentence embeddings (quantized ONNX) with onnxruntime-web, no other dependency.
// Used by the catalog page in the browser AND by pipeline/embed.mjs in Node, so item and query
// vectors come from exactly the same code. BERT uncased WordPiece tokenizer, mean pooling, L2 norm.
import * as ort from "./ort.wasm.min.mjs";

const isPunct = c => { const k = c.codePointAt(0);
  return (k >= 33 && k <= 47) || (k >= 58 && k <= 64) || (k >= 91 && k <= 96) || (k >= 123 && k <= 126) || /\p{P}/u.test(c) };
const isCJK = k => (k >= 0x4E00 && k <= 0x9FFF) || (k >= 0x3400 && k <= 0x4DBF) || (k >= 0x20000 && k <= 0x2A6DF) || (k >= 0x2A700 && k <= 0x2B81F) ||
  (k >= 0x2B820 && k <= 0x2CEAF) || (k >= 0xF900 && k <= 0xFAFF) || (k >= 0x2F800 && k <= 0x2FA1F);

export function makeTokenizer(vocabText) {
  const list = vocabText.split("\n"); if (list[list.length - 1] === "") list.pop();
  const V = new Map(list.map((w, i) => [w, i]));
  const UNK = V.get("[UNK]"), CLS = V.get("[CLS]"), SEP = V.get("[SEP]");
  const basic = text => {
    let s = "";
    for (const c of text.normalize("NFD")) {
      const k = c.codePointAt(0);
      if (k === 0 || k === 0xFFFD || (/\p{C}/u.test(c) && !/[\t\n\r]/.test(c))) continue;
      if (/\p{Mn}/u.test(c)) continue;                       // strip accents (lowercase implies it)
      if (/\s/.test(c)) s += " ";
      else if (isCJK(k) || isPunct(c)) s += " " + c + " ";
      else s += c;
    }
    return s.toLowerCase().split(" ").filter(Boolean);
  };
  const wordpiece = w => {
    if ([...w].length > 100) return [UNK];
    const out = []; let start = 0;
    while (start < w.length) {
      let end = w.length, cur = null;
      while (start < end) { const sub = (start > 0 ? "##" : "") + w.slice(start, end); if (V.has(sub)) { cur = V.get(sub); break } end-- }
      if (cur === null) return [UNK];
      out.push(cur); start = end;
    }
    return out;
  };
  return (text, maxLen = 128) => {
    const ids = [];
    for (const w of basic(text)) { for (const id of wordpiece(w)) ids.push(id); if (ids.length >= maxLen - 2) break }
    return [CLS, ...ids.slice(0, maxLen - 2), SEP];
  };
}

// opts: { model: ArrayBuffer|Uint8Array, vocab: string, wasmBinary?: ArrayBuffer, wasmPaths?: string }
export async function loadEmbedder(opts) {
  ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
  if (opts.wasmBinary) ort.env.wasm.wasmBinary = opts.wasmBinary;
  if (opts.wasmPaths) ort.env.wasm.wasmPaths = opts.wasmPaths;
  const session = await ort.InferenceSession.create(opts.model instanceof Uint8Array ? opts.model : new Uint8Array(opts.model), { executionProviders: ["wasm"] });
  const tokenize = makeTokenizer(opts.vocab);
  const D = 384;
  // embed a batch of texts -> array of Float32Array(384), unit length
  return async (texts, maxLen = 128) => {
    const toks = texts.map(t => tokenize(t, maxLen)), L = Math.max(...toks.map(t => t.length)), B = toks.length;
    const ids = new BigInt64Array(B * L), mask = new BigInt64Array(B * L), type = new BigInt64Array(B * L);
    toks.forEach((t, b) => t.forEach((id, j) => { ids[b * L + j] = BigInt(id); mask[b * L + j] = 1n }));
    const feeds = { input_ids: new ort.Tensor("int64", ids, [B, L]), attention_mask: new ort.Tensor("int64", mask, [B, L]) };
    if (session.inputNames.includes("token_type_ids")) feeds.token_type_ids = new ort.Tensor("int64", type, [B, L]);
    const out = await session.run(feeds), h = out[session.outputNames[0]].data;   // [B, L, 384]
    return toks.map((t, b) => {
      const v = new Float32Array(D);
      for (let j = 0; j < t.length; j++) for (let d = 0; d < D; d++) v[d] += h[(b * L + j) * D + d];
      let n = 0; for (let d = 0; d < D; d++) n += v[d] * v[d]; n = Math.sqrt(n) || 1;
      for (let d = 0; d < D; d++) v[d] /= n;
      return v;
    });
  };
}
