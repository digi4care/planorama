

export const index = 2;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/_page.svelte.js')).default;
export const imports = ["_app/immutable/nodes/2.BsMDwQ2B.js","_app/immutable/chunks/BQtBkKUC.js"];
export const stylesheets = [];
export const fonts = [];
