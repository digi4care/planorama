

export const index = 0;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/_layout.svelte.js')).default;
export const imports = ["_app/immutable/nodes/0.Ca3HQUxr.js","_app/immutable/chunks/Bcj1Rkc6.js"];
export const stylesheets = ["_app/immutable/assets/0.CUTV-Otf.css"];
export const fonts = [];
