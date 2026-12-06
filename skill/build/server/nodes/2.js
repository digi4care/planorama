

export const index = 2;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/_page.svelte.js')).default;
export const imports = ["_app/immutable/nodes/2.C40ZtaEB.js","_app/immutable/chunks/C0HUigP0.js"];
export const stylesheets = [];
export const fonts = [];
