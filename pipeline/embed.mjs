// Writes catalog/sem/vectors.txt (base64, since the artifact host serves no .bin): one int8 all-MiniLM-L6-v2 vector (384 bytes) per item, in items.json order.
// Usage: node embed.mjs            (run after refresh.py; refresh.py calls it itself)
// Needs only Node 18+ and the files in pipeline/model/ (no network, no npm install).
// Vectors are cached in pipeline/emb-cache.json by a hash of the embedded text, so a daily run
// embeds only new or changed items. The page computes cosine itself, so per-vector scaling is fine.
import fs from "fs"; import path from "path"; import crypto from "crypto"; import { fileURLToPath } from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), CAT = path.dirname(HERE), M = path.join(HERE, "model");
const { loadEmbedder } = await import(path.join(M, "minilm.mjs"));
const itemText = i => `${i.n.replace(/[-_]+/g, " ")}. ${i.d || ""}`;   // the page embeds only queries

const items = JSON.parse(fs.readFileSync(path.join(CAT, "items.json"), "utf8"));
const cachePath = path.join(HERE, "emb-cache.json");
const cache = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, "utf8")) : {};
const key = t => crypto.createHash("sha1").update(t).digest("hex").slice(0, 16);
const texts = items.map(itemText), keys = texts.map(key);
const todo = [...new Set(keys.map((k, j) => cache[k] ? -1 : j).filter(j => j >= 0))];
if (todo.length) {
  const emb = await loadEmbedder({ model: fs.readFileSync(path.join(M, "model_quantized.onnx")), vocab: fs.readFileSync(path.join(M, "vocab.txt"), "utf8"),
                                   wasmBinary: fs.readFileSync(path.join(M, "ort-wasm-simd-threaded.wasm")) });
  for (let s = 0; s < todo.length; s += 32) {
    const batch = todo.slice(s, s + 32), vs = await emb(batch.map(j => texts[j]));
    batch.forEach((j, b) => { const v = vs[b]; let mx = 0; for (const x of v) mx = Math.max(mx, Math.abs(x));
      cache[keys[j]] = Buffer.from(Int8Array.from(v, x => Math.round(x / mx * 127)).buffer).toString("base64") });
  }
}
const out = Buffer.alloc(items.length * 384);
keys.forEach((k, j) => Buffer.from(cache[k], "base64").copy(out, j * 384));
fs.mkdirSync(path.join(CAT, "sem"), { recursive: true });
fs.writeFileSync(path.join(CAT, "sem", "vectors.txt"), out.toString("base64"));
try { fs.unlinkSync(path.join(CAT, "sem", "vectors.bin")) } catch (e) {}
const live = new Set(keys); for (const k of Object.keys(cache)) if (!live.has(k)) delete cache[k];   // drop vectors of removed items
fs.writeFileSync(cachePath, JSON.stringify(cache));
console.log(JSON.stringify({ items: items.length, newly_embedded: todo.length }));
