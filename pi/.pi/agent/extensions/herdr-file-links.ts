import { statSync } from "node:fs";
import { createConnection } from "node:net";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// Pi normally drops line suffixes when converting Markdown paths into file URLs.
function withLocation(href: string, cwd: string): string | undefined {
	if (/^[a-z][a-z0-9+.-]*:\/\/|^(?:mailto|file):|^\/\//i.test(href)) return;
	const location = href.match(/(?:#L(\d+)(?:-L?\d+)?|:(\d+)(?::(\d+))?)$/);
	if (!location?.index) return;
	const line = Number(location[1] ?? location[2]);
	const column = Number(location[3] ?? 1);
	if (![line, column].every((n) => Number.isInteger(n) && n >= 1 && n <= 2_147_483_647)) return;
	const filename = decodeURIComponent(href.slice(0, location.index).replace(/\\([()])/g, "$1"));
	if (/\p{Cc}/u.test(filename)) return;
	const path = resolve(cwd, filename);
	if (!statSync(path, { throwIfNoEntry: false })?.isFile()) return;
	const url = pathToFileURL(path);
	url.hash = `L${line}${column === 1 ? "" : `C${column}`}`;
	return url.href;
}

function openInHerdr(socketPath: string, pane: string, url: string): Promise<void> {
	return new Promise((done, fail) => {
		const socket = createConnection(socketPath);
		let response = "";
		const finish = (error?: Error) => {
			socket.destroy();
			if (error) fail(error);
			else done();
		};
		socket.setEncoding("utf8");
		socket.setTimeout(2000, () => finish(new Error("Herdr did not respond")));
		socket.once("error", finish);
		socket.once("end", () => finish(new Error("Herdr returned no response")));
		socket.once("connect", () => socket.write(`${JSON.stringify({
			id: "pi-file-click",
			method: "plugin.action.invoke",
			params: {
				plugin_id: "agent-config.neovim-links", action_id: "open",
				context: { focused_pane_id: pane, invocation_source: "pi_file_click", clicked_url: url },
			},
		})}\n`));
		socket.on("data", (chunk) => {
			response += chunk;
			if (response.length > 65536) return finish(new Error("Herdr response was too large"));
			const newline = response.indexOf("\n");
			if (newline < 0) return;
			try {
				const { result, error } = JSON.parse(response.slice(0, newline));
				finish(result?.type === "plugin_action_invoked" ? undefined : new Error(error?.message ?? "Herdr rejected the click"));
			} catch {
				finish(new Error("Herdr returned an invalid response"));
			}
		});
	});
}

export default function (pi: ExtensionAPI) {
	if (process.env.HERDR_ENV !== "1") return;
	let cwd = process.cwd();
	pi.on("session_start", (_event, ctx) => {
		cwd = ctx.cwd;
		const socket = process.env.HERDR_SOCKET_PATH;
		const pane = process.env.HERDR_PANE_ID;
		if (ctx.mode !== "tui" || !socket || !pane || process.env.PI_HERDR_PLAIN_FILE_CLICK === "0") return;
		ctx.ui.setWidget("herdr-file-click", (tui) => {
			const widget = { render: () => [], invalidate() {} };
			if (tui.mode !== "fullscreen") return widget;
			// Pi 1.11 has no public link hook. Its TUI reference binds calls to the active renderer.
			// Capture that renderer so disposal can restore the exact callback, not a proxy wrapper.
			const probe = Symbol("herdr-file-click");
			type Renderer = { openUrl?: (url: string) => void; [probe]?: unknown };
			if (!Reflect.set(tui, probe, function (this: Renderer) { return this; })) return widget;
			const readRenderer = Reflect.get(tui, probe);
			if (typeof readRenderer !== "function") return widget;
			const target: Renderer = readRenderer.call(tui);
			delete target[probe];
			const original = target.openUrl;
			if (typeof original !== "function" || !Object.getOwnPropertyDescriptor(target, "openUrl")?.writable) return widget;
			const open = (url: string) => {
				if (!/^file:\/\/(?:localhost)?\//i.test(url)) return original.call(target, url);
				void openInHerdr(socket, pane, url).catch((error: Error) => {
					ctx.ui.notify(`Open in Neovim: ${error.message}`, "warning");
				});
			};
			target.openUrl = open;
			return { ...widget, dispose() { if (target.openUrl === open) target.openUrl = original; } };
		});
	});
	pi.registerMarkdownTransformer((markdown, { isStreaming }) => {
		if (isStreaming) return markdown;
		let fence: string | undefined;
		return markdown.split("\n").map((line) => {
			const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
			if (marker) {
				if (!fence) fence = marker[1];
				else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
				return line;
			}
			if (fence || /^(?: {4}|\t)/.test(line)) return line;
			// Match code spans first so examples of Markdown links stay literal.
			return line.replace(/(`+).*?\1|(?<![!\\])(\[(?:\\.|[^\]\\])+\])\((?:<([^>]+)>|((?:\\[()]|[^\s()])+))\)/g,
				(original, _ticks, label: string | undefined, angle: string | undefined, bare: string | undefined) => {
					if (!label) return original;
					try {
						const url = withLocation(angle ?? bare ?? "", cwd);
						return url ? `${label}(${url})` : original;
					} catch {
						return original;
					}
				});
		}).join("\n");
	}, { messageTypes: ["assistant"] });
}
