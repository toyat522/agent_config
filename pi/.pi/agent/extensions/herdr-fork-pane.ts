import { existsSync, writeFileSync } from "node:fs";
import { getAgentDir, SessionManager, UserMessageSelectorComponent, type ExtensionAPI, type SessionEntry } from "@earendil-works/pi-coding-agent";
import { truncateToWidth } from "@earendil-works/pi-tui";

const pluginId = "agent-config.pi-fork";

function userText(entry: SessionEntry | undefined): string {
	if (entry?.type !== "message" || entry.message.role !== "user") return "";
	const content = entry.message.content;
	return typeof content === "string" ? content : content.filter((part) => part.type === "text").map((part) => part.text).join("");
}

export default function (pi: ExtensionAPI) {
	const pane = process.env.HERDR_PANE_ID;
	if (process.env.HERDR_ENV !== "1" || !pane) return;
	let choosing = false;

	pi.on("session_start", (event, ctx) => {
		const source = process.env.HERDR_PI_FORK_SOURCE;
		const entry = process.env.HERDR_PI_FORK_ENTRY;
		if (event.reason !== "startup" || ctx.mode !== "tui" || !source || !entry) return;
		delete process.env.HERDR_PI_FORK_SOURCE;
		delete process.env.HERDR_PI_FORK_ENTRY;
		try {
			const snapshot = SessionManager.open(source, ctx.sessionManager.getSessionDir(), ctx.cwd);
			const text = userText(snapshot.getEntry(entry));
			if (text && !ctx.ui.getEditorText()) ctx.ui.setEditorText(text);
		} catch {
			ctx.ui.notify("Opened the fork, but its original prompt could not be restored.", "warning");
		}
	});

	async function herdr(args: string[]) {
		const result = await pi.exec("herdr", args, { timeout: 5000, maxBuffer: 512 * 1024 });
		if (result.code !== 0) throw new Error(result.stderr.trim() || result.stdout.trim() || "Herdr command failed");
		return JSON.parse(result.stdout).result;
	}

	async function splitDirection(): Promise<"right" | "down"> {
		try {
			const { layout } = await herdr(["pane", "layout", "--pane", pane!]);
			const rect = layout.panes.find((entry: { pane_id: string }) => entry.pane_id === pane)?.rect;
			return rect && rect.width < 2 * rect.height ? "down" : "right";
		} catch {
			return "right";
		}
	}

	pi.registerCommand("fork-pane", {
		description: "Fork from a user message in a new Herdr pane without stopping Pi",
		handler: async (_args, ctx) => {
			if (ctx.mode !== "tui" || choosing) return;
			const sessionFile = ctx.sessionManager.getSessionFile();
			if (!sessionFile || !existsSync(sessionFile)) {
				ctx.ui.notify("Send a message before forking into another pane.", "warning");
				return;
			}
			choosing = true;
			let savedFile: string | undefined;
			try {
				const pluginList = await herdr(["plugin", "list", "--plugin", pluginId, "--json"]);
				if (!pluginList.plugins.some((plugin: { enabled: boolean }) => plugin.enabled)) {
					throw new Error(`Enable the ${pluginId} plugin on this machine first`);
				}
				const sessionDir = ctx.sessionManager.getSessionDir();
				// Use an independent manager. createBranchedSession changes the manager's active file.
				const snapshot = SessionManager.open(sessionFile, sessionDir, ctx.cwd);
				const messages = snapshot.getEntries().map((entry) => ({ id: entry.id, text: userText(entry) })).filter((entry) => entry.text);
				if (!messages.length) {
					ctx.ui.notify("No user messages to fork from.", "warning");
					return;
				}
				const entryId = await ctx.ui.custom<string | undefined>((_tui, _theme, _keybindings, done) => {
					const selector = new UserMessageSelectorComponent(messages, done, () => done(undefined));
					const list = selector.getMessageList();
					return {
						capturesViewportInput: true,
						render: (width: number) => selector.render(width),
						invalidate: () => selector.invalidate(),
						handleInput: (key: string) => list.handleInput(key),
					};
				}, { blocked: { kind: "question", message: "Choose a message to fork from in a new Herdr pane" } });
				if (!entryId) return;

				// Like /fork, keep only the conversation before the chosen prompt.
				const parentId = snapshot.getEntry(entryId)?.parentId;
				const fork = parentId ? snapshot : SessionManager.create(ctx.cwd, sessionDir);
				const forkFile = parentId ? fork.createBranchedSession(parentId) : fork.newSession({ parentSession: sessionFile });
				if (!forkFile) throw new Error("Could not create a fork file");
				const title = (messages.find((message) => message.id === entryId)?.text ?? "").replace(/[\s\p{Cc}\p{Cf}]+/gu, " ").trim();
				const forkName = title ? truncateToWidth(title, 72) : "Pi fork";
				fork.appendSessionInfo(forkName);
				if (!existsSync(forkFile)) {
					// Pi defers saving an empty session, but another process needs a file to open.
					writeFileSync(forkFile, [fork.getHeader(), ...fork.getEntries()].map((entry) => JSON.stringify(entry)).join("\n") + "\n",
						{ flag: "wx", mode: 0o600 });
				}
				savedFile = forkFile;
				const result = await herdr([
					"plugin", "pane", "open", "--plugin", pluginId, "--entrypoint", "fork",
					"--target-pane", pane!, "--placement", "split", "--focus",
					"--direction", await splitDirection(), "--cwd", ctx.cwd,
					"--env", `HERDR_PI_AGENT_DIR=${getAgentDir()}`, "--env", `HERDR_PI_SESSION_DIR=${sessionDir}`,
					"--env", `HERDR_PI_FORK_FILE=${forkFile}`, "--env", `HERDR_PI_FORK_SOURCE=${sessionFile}`,
					"--env", `HERDR_PI_FORK_ENTRY=${entryId}`,
				]);
				const childPane = result.plugin_pane?.pane?.pane_id;
				// Keep the saved session name, but clear Herdr's required plugin pane title.
				if (childPane) await herdr(["pane", "rename", childPane, "--clear"]).catch(() => {});
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				ctx.ui.notify(`Fork pane: ${message}${savedFile ? `\nSaved fork: ${savedFile}` : ""}`, "error");
			} finally {
				choosing = false;
			}
		},
	});
}
