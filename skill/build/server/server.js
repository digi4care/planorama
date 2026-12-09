import { create_server } from './index.js';
const manifest = (() => {
function __memo(fn) {
	let value;
	return () => value ??= (value = fn());
}

return {
	app_dir: "_app",
	app_path: "_app",
	assets: new Set([]),
	mime_types: {},
	client: {start:"_app/immutable/entry/start.D7oNbZv0.js",app:"_app/immutable/entry/app.Ccodsyfd.js",imports:["_app/immutable/entry/start.D7oNbZv0.js","_app/immutable/entry/payload.DSmR2FwN.js","_app/immutable/chunks/DUTjbZNf.js","_app/immutable/chunks/DHZu1aN-.js","_app/immutable/chunks/Bcj1Rkc6.js","_app/immutable/chunks/CtiOBVJJ.js","_app/immutable/entry/app.Ccodsyfd.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
	
	nodes: [
		__memo(() => import('./nodes/0.js')),
		__memo(() => import('./nodes/1.js')),
		__memo(() => import('./nodes/2.js'))
	],
	remotes: {
		
	},
	routes: [
		{
			id: "/",
			pattern: /^\/$/,
			params: [],
			page: { layouts: [0,], errors: [1,], leaf: 2 },
			endpoint: null
		},
		{
			id: "/events",
			pattern: /^\/events\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/events/_server.js'))
		},
		{
			id: "/listener",
			pattern: /^\/listener\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/listener/_server.js'))
		},
		{
			id: "/send",
			pattern: /^\/send\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/send/_server.js'))
		},
		{
			id: "/state",
			pattern: /^\/state\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/state/_server.js'))
		},
		{
			id: "/theme",
			pattern: /^\/theme\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/theme/_server.js'))
		},
		{
			id: "/visual",
			pattern: /^\/visual\/?$/,
			params: [],
			page: null,
			endpoint: __memo(() => import('./entries/endpoints/visual/_server.js'))
		}
	],
	prerendered_routes: new Set([]),
	matchers: async () => {
		return {};
	},
	server_assets: {}
}
})();
export const server = create_server(manifest);