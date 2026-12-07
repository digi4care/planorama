// LAN mode mints a per-serve token and puts it in the page URL (?t=...). The
// page carries it on every fetch so a LAN socket that requires it keeps working;
// on loopback there is no token and the paths stay exactly as before. Read once at
// module init; during SSR there is no location and no fetch ever happens.
const LAN_TOKEN =
  typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("t") || "";
export const withToken = (p) =>
  LAN_TOKEN ? p + (p.includes("?") ? "&" : "?") + "t=" + encodeURIComponent(LAN_TOKEN) : p;
