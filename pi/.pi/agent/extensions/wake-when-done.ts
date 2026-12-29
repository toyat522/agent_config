import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

const startType = "wake-when-done-start";
const endType = "wake-when-done-end";
const maxOutput = 4000;

interface Watch {
	id: string;
	sessionId: string;
	label: string;
	command: string;
}

export default function (pi: ExtensionAPI) {
	const running = new Map<string, ChildProcess>();
	let closed = false;

	function wake(content: string) {
		pi.sendMessage({ customType: "wake-when-done", content, display: true }, { triggerTurn: true, deliverAs: "followUp" });
	}

	pi.on("session_start", (_event, ctx) => {
		// Watches die with the Pi process or a reload. Report them instead of rerunning them, since a rerun could submit a prompt twice.
		const sessionId = ctx.sessionManager.getSessionId();
		const lost = new Map<string, Watch>();
		for (const entry of ctx.sessionManager.getEntries()) {
			if (entry.type !== "custom") continue;
			const watch = entry.data as Watch;
			// A forked session copies these entries, but the original session still owns the watch.
			if (entry.customType === startType && watch.sessionId === sessionId) lost.set(watch.id, watch);
			if (entry.customType === endType) lost.delete(watch.id);
		}
		if (!lost.size) return;
		for (const id of lost.keys()) pi.appendEntry(endType, { id });
		wake([
			"Pi restarted or reloaded and stopped these background waits. The agents themselves may still be running or may have finished.",
			...[...lost.values()].map((watch) => `- ${watch.label}\n  ${watch.command}`),
			"Check each agent's state now. If one is still working, call wake_when_done again with a command that only waits. Do not submit its prompt again.",
		].join("\n"));
	});

	pi.on("session_shutdown", () => {
		closed = true;
		for (const child of running.values()) {
			try {
				process.kill(-child.pid!, "SIGTERM");
			} catch {
				// The process already exited.
			}
		}
	});

	pi.registerTool({
		name: "wake_when_done",
		label: "Wake when done",
		description: "Run a shell command that blocks until some work finishes, without blocking this chat. Returns at once. When the command exits, its exit code and last output arrive as a message that starts a new turn.",
		promptSnippet: "Get woken automatically when an agent in another pane or on another machine finishes",
		promptGuidelines: [
			"Whenever you dispatch an agent outside the subagent tools, on this or another machine, use wake_when_done so its completion wakes you. Never ask the user to tell you when it is done. Background subagent runs already wake you.",
			"For a Herdr agent, submit the task through wake_when_done with `herdr agent prompt <target> \"<task>\" --wait`, adding `--machine <label>` after `herdr` for another machine. Omit --timeout. If it is already working, use `herdr agent wait <target>` instead.",
			"For any other remote agent, pass wake_when_done a command that exits when the work ends, such as a foreground `ssh host '<agent command>'`.",
			"After calling wake_when_done, do other useful work or end your turn. Do not poll. When woken, read the agent's output and check the result before reporting it, because a settled state does not prove success. If the agent is blocked on a question, tell the user. If only the wait failed, check the agent's state and wait again without resubmitting the task.",
		],
		parameters: Type.Object({
			command: Type.String({ minLength: 1, description: "Bash command that exits when the work is done" }),
			label: Type.String({ minLength: 1, description: "Short name for the work, such as the agent, machine and task" }),
		}),
		async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
			if (ctx.mode !== "tui" && ctx.mode !== "rpc") {
				throw new Error("This Pi process exits after its turn and cannot be woken. Run the command in the foreground instead.");
			}
			const watch: Watch = { id: randomUUID(), sessionId: ctx.sessionManager.getSessionId(), ...params };
			const child = spawn("bash", ["-c", watch.command], { cwd: ctx.cwd, detached: true, stdio: ["ignore", "pipe", "pipe"] });
			await new Promise<void>((resolve, reject) => {
				child.once("spawn", resolve);
				child.once("error", reject);
			});
			running.set(watch.id, child);
			pi.appendEntry(startType, watch);

			let output = "";
			for (const stream of [child.stdout, child.stderr]) {
				stream.setEncoding("utf8");
				stream.on("data", (chunk: string) => {
					output = (output + chunk).slice(-maxOutput);
				});
			}
			child.once("close", (code, signal) => {
				running.delete(watch.id);
				if (closed) return;
				pi.appendEntry(endType, { id: watch.id });
				const status = code === 0 ? "finished" : `failed (${signal ? `signal ${signal}` : `exit code ${code}`})`;
				wake(`Background wait ${status}: ${watch.label}\nCommand: ${watch.command}\nLast output:\n${output.trim() || "(none)"}`);
			});
			return {
				content: [{ type: "text", text: `Waiting in the background for ${watch.label}. You will be woken when the command exits.` }],
				details: { id: watch.id },
			};
		},
	});
}
