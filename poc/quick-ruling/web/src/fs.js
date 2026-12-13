// browser stand-in for node:fs: files are preloaded into globalThis.__VFS by basename
const base = (p) => String(p instanceof URL ? p.pathname : p).split("/").pop();
export function readFileSync(p) { const k = base(p); const v = globalThis.__VFS?.[k]; if (v == null) throw new Error("not loaded: " + k); return v; }
export function existsSync(p) { return globalThis.__VFS?.[base(p)] != null || /\/$|^\/repo\/?$|\/repo$/.test(String(p)); }
export function writeFileSync() {}
export function mkdirSync() {}
export default { readFileSync, existsSync, writeFileSync, mkdirSync };
