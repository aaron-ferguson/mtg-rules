export const fileURLToPath = (u) => (u instanceof URL ? u.pathname : new URL(u).pathname);
export const pathToFileURL = (p) => new URL("file://" + p);
export default { fileURLToPath, pathToFileURL };
