const norm = (p) => { const out = []; for (const s of p.split("/")) { if (s === "..") out.pop(); else if (s && s !== ".") out.push(s); } return "/" + out.join("/"); };
export const join = (...a) => norm(a.join("/"));
export const resolve = (...a) => norm(a.join("/"));
export const dirname = (p) => norm(p + "/..");
export default { join, resolve, dirname };
