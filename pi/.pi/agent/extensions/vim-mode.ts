/**
 * Vim keybindings for the Pi prompt editor.
 *
 * Starts in INSERT mode. Esc enters NORMAL mode; Esc in NORMAL mode keeps
 * Pi's default behavior (interrupt the agent, etc.). Enter submits in either
 * mode and returns to INSERT. `/vim` toggles the extension on and off.
 *
 * NORMAL mode supports:
 *   counts         3w, 2dd, d3w, ...
 *   motions        h j k l 0 ^ $ w W b B e E gg G f F t T ; , (space/backspace)
 *   operators      d c y (+ dd cc yy) with any motion or text object
 *   text objects   iw aw iW aW i" a" i' a' i` a` i( a( ib i[ a[ i{ a{ iB i< a<
 *   edits          x X s S D C Y p P r ~ J u
 *   insert         i a I A o O
 *   k on the first line / j on the last line browse prompt history.
 *
 * Uses Editor internals (state, pushUndoSnapshot, undo) that are private in
 * the type declarations but available at runtime.
 */
import { CustomEditor, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { decodePrintableKey, matchesKey, truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

type Mode = "insert" | "normal";
type Kind = "exclusive" | "inclusive" | "linewise";
type Target = { start: number; end: number; kind: Kind; pos?: number };
type Register = { text: string; linewise: boolean };
type Find = { cmd: "f" | "F" | "t" | "T"; ch: string };

const INCOMPLETE = Symbol("incomplete");
const INVALID = Symbol("invalid");
type Parsed<T> = T | typeof INCOMPLETE | typeof INVALID;

const OPERATORS = new Set(["d", "c", "y"]);
const PAIRS: Record<string, [string, string]> = {
	"(": ["(", ")"], ")": ["(", ")"], b: ["(", ")"],
	"[": ["[", "]"], "]": ["[", "]"],
	"{": ["{", "}"], "}": ["{", "}"], B: ["{", "}"],
	"<": ["<", ">"], ">": ["<", ">"],
};

const isBlank = (c: string | undefined) => c === " " || c === "\t";
const isSpace = (c: string | undefined) => c === undefined || /\s/.test(c);
function charClass(c: string | undefined, big: boolean): number {
	if (isSpace(c)) return 0;
	if (big) return 1;
	return /[\p{L}\p{N}_]/u.test(c!) ? 1 : 2;
}

// ---- text helpers (flat string + offset) ----
const lineStart = (t: string, p: number) => (p <= 0 ? 0 : t.lastIndexOf("\n", p - 1) + 1);
function lineEnd(t: string, p: number): number {
	const i = t.indexOf("\n", p);
	return i === -1 ? t.length : i;
}
function firstNonBlank(t: string, p: number): number {
	let i = lineStart(t, p);
	const e = lineEnd(t, i);
	while (i < e && isBlank(t[i])) i++;
	return i;
}
function lineIndex(t: string, p: number): number {
	let n = 0;
	for (let i = t.indexOf("\n"); i !== -1 && i < p; i = t.indexOf("\n", i + 1)) n++;
	return n;
}
function lineOffset(t: string, line: number): number {
	let p = 0;
	for (let i = 0; i < line; i++) {
		const nl = t.indexOf("\n", p);
		if (nl === -1) break;
		p = nl + 1;
	}
	return p;
}
const lineCount = (t: string) => t.split("\n").length;

function nextWordStart(t: string, p: number, big: boolean): number {
	const n = t.length;
	if (p >= n) return n;
	const c = charClass(t[p], big);
	if (c !== 0) while (p < n && charClass(t[p], big) === c) p++;
	while (p < n && isSpace(t[p])) {
		if (t[p] === "\n" && t[p + 1] === "\n") return p + 1; // stop on empty line
		p++;
	}
	return p;
}
function wordEnd(t: string, p: number, big: boolean): number {
	const n = t.length;
	p++;
	while (p < n && isSpace(t[p])) p++;
	if (p >= n) return Math.max(0, n - 1);
	const c = charClass(t[p], big);
	while (p + 1 < n && charClass(t[p + 1], big) === c) p++;
	return p;
}
function prevWordStart(t: string, p: number, big: boolean): number {
	if (p <= 0) return 0;
	p--;
	while (p > 0 && isSpace(t[p])) p--;
	const c = charClass(t[p], big);
	while (p > 0 && charClass(t[p - 1], big) === c) p--;
	return p;
}

function findChar(t: string, p: number, f: Find, count: number): number | undefined {
	const s = lineStart(t, p);
	const e = lineEnd(t, p);
	let i = p;
	for (let k = 0; k < count; k++) {
		if (f.cmd === "f" || f.cmd === "t") {
			// For repeated t, skip the char directly in front of us.
			const from = f.cmd === "t" && k === 0 && t[i + 1] === f.ch ? i + 2 : i + 1;
			i = t.indexOf(f.ch, from);
			if (i === -1 || i >= e) return undefined;
		} else {
			const from = f.cmd === "T" && k === 0 && t[i - 1] === f.ch ? i - 2 : i - 1;
			if (from < s) return undefined;
			i = t.lastIndexOf(f.ch, from);
			if (i === -1 || i < s) return undefined;
		}
	}
	if (f.cmd === "t") return i - 1;
	if (f.cmd === "T") return i + 1;
	return i;
}

function wordObject(t: string, p: number, around: boolean, big: boolean): Target | undefined {
	const s = lineStart(t, p);
	const e = lineEnd(t, p);
	if (s === e) return undefined;
	p = Math.min(p, e - 1);
	const onBlank = isBlank(t[p]);
	const cls = charClass(t[p], big);
	const same = (i: number) => (onBlank ? isBlank(t[i]) : charClass(t[i], big) === cls);
	let a = p;
	let b = p + 1;
	while (a > s && same(a - 1)) a--;
	while (b < e && same(b)) b++;
	if (around) {
		if (onBlank) {
			const c = charClass(t[b], big);
			while (b < e && c !== 0 && charClass(t[b], big) === c) b++;
		} else if (b < e && isBlank(t[b])) {
			while (b < e && isBlank(t[b])) b++;
		} else {
			while (a > s && isBlank(t[a - 1])) a--;
		}
	}
	return { start: a, end: b, kind: "exclusive" };
}

function quoteObject(t: string, p: number, q: string, around: boolean): Target | undefined {
	const s = lineStart(t, p);
	const e = lineEnd(t, p);
	const qs: number[] = [];
	for (let i = s; i < e; i++) if (t[i] === q && t[i - 1] !== "\\") qs.push(i);
	for (let k = 0; k + 1 < qs.length; k += 2) {
		const [a, b] = [qs[k]!, qs[k + 1]!];
		if (p <= b) {
			return around ? { start: a, end: b + 1, kind: "exclusive" } : { start: a + 1, end: b, kind: "exclusive" };
		}
	}
	return undefined;
}

function pairObject(t: string, p: number, open: string, close: string, around: boolean): Target | undefined {
	let a = -1;
	if (t[p] === open) a = p;
	else {
		let depth = 0;
		for (let i = t[p] === close ? p - 1 : p; i >= 0; i--) {
			if (t[i] === close) depth++;
			else if (t[i] === open) {
				if (depth === 0) {
					a = i;
					break;
				}
				depth--;
			}
		}
	}
	if (a === -1) return undefined;
	let depth = 0;
	for (let i = a + 1; i < t.length; i++) {
		if (t[i] === open) depth++;
		else if (t[i] === close) {
			if (depth === 0) return around ? { start: a, end: i + 1, kind: "exclusive" } : { start: a + 1, end: i, kind: "exclusive" };
			depth--;
		}
	}
	return undefined;
}

export class VimEditor extends CustomEditor {
	private mode: Mode = "insert";
	private keys: string[] = [];
	private register: Register = { text: "", linewise: false };
	private lastFind?: Find;
	private stickyCol?: number;

	// ---- access to Editor internals ----
	private get ed(): any {
		return this;
	}
	private getPos(): { t: string; p: number } {
		const { lines, cursorLine, cursorCol } = this.ed.state as { lines: string[]; cursorLine: number; cursorCol: number };
		let p = cursorCol;
		for (let i = 0; i < cursorLine; i++) p += lines[i]!.length + 1;
		return { t: lines.join("\n"), p };
	}
	private moveTo(t: string, p: number): void {
		p = Math.max(0, Math.min(p, t.length));
		const st = this.ed.state;
		st.cursorLine = lineIndex(t, p);
		st.cursorCol = p - lineStart(t, p);
		this.ed.preferredVisualCol = null;
		this.ed.snappedFromCursorCol = null;
	}
	private replaceText(t: string, p: number): void {
		if (t !== this.getText()) {
			this.ed.pushUndoSnapshot?.();
			this.ed.exitHistoryBrowsing?.();
			this.ed.lastAction = null;
			this.ed.state.lines = t.split("\n");
			this.moveTo(t, p);
			this.onChange?.(t);
		} else {
			this.moveTo(t, p);
		}
	}
	private clampNormal(): void {
		const { t, p } = this.getPos();
		if (p > lineStart(t, p) && (p >= t.length || t[p] === "\n")) this.moveTo(t, p - 1);
	}
	private setMode(mode: Mode): void {
		this.mode = mode;
		this.keys = [];
		if (mode === "normal") {
			const { t, p } = this.getPos();
			if (p > lineStart(t, p)) this.moveTo(t, p - 1);
			this.clampNormal();
		}
		this.tui.requestRender();
	}

	// ---- input ----
	handleInput(data: string): void {
		// Keep bracketed pastes intact regardless of mode.
		if (this.ed.isInPaste || data.includes("\x1b[200~")) {
			super.handleInput(data);
			return;
		}

		if (matchesKey(data, "escape")) {
			if (this.mode === "insert") {
				if (this.isShowingAutocomplete()) super.handleInput(data); // close menu
				this.setMode("normal");
			} else if (this.keys.length > 0) {
				this.keys = [];
				this.tui.requestRender();
			} else {
				super.handleInput(data); // interrupt agent, etc.
			}
			return;
		}

		if (this.mode === "insert") {
			super.handleInput(data);
			return;
		}

		if (matchesKey(data, "enter")) {
			this.keys = [];
			this.mode = "insert";
			super.handleInput(data);
			return;
		}

		const printable = decodePrintableKey(data) ?? ([...data].length === 1 && data >= " " && data !== "\x7f" ? data : undefined);
		const key = matchesKey(data, "backspace") ? "\x7f" : printable;
		if (key === undefined) {
			// Control keys, arrows, app shortcuts: let Pi handle them.
			this.keys = [];
			super.handleInput(data);
			this.clampNormal();
			return;
		}

		this.keys.push(key);
		const result = this.run(this.keys);
		if (result !== INCOMPLETE) this.keys = [];
		if (this.mode === "normal") this.clampNormal();
		this.tui.requestRender();
	}

	// ---- command parsing/execution ----
	private run(keys: string[]): Parsed<true> {
		let i = 0;
		const readCount = (): number | undefined => {
			let s = "";
			while (i < keys.length && /[0-9]/.test(keys[i]!) && !(s === "" && keys[i] === "0")) s += keys[i++];
			return s ? Number(s) : undefined;
		};
		const count1 = readCount();
		const k = keys[i];
		if (k === undefined) return INCOMPLETE;

		if (OPERATORS.has(k)) {
			i++;
			const count2 = readCount();
			const count = (count1 ?? 1) * (count2 ?? 1);
			const m = keys[i];
			if (m === undefined) return INCOMPLETE;
			const { t, p } = this.getPos();
			let target: Parsed<Target | undefined>;
			if (m === k) {
				const s = lineStart(t, p);
				const last = Math.min(lineIndex(t, p) + count - 1, lineCount(t) - 1);
				target = { start: s, end: lineEnd(t, lineOffset(t, last)), kind: "linewise" };
			} else {
				target = this.parseTarget(keys, i, count, count1 !== undefined || count2 !== undefined, k);
			}
			if (target === INCOMPLETE || target === INVALID) return target;
			if (target) this.applyOperator(k as "d" | "c" | "y", target);
			return true;
		}

		const count = count1 ?? 1;
		const motion = this.parseTarget(keys, i, count, count1 !== undefined);
		if (motion === INCOMPLETE) return INCOMPLETE;
		if (motion !== INVALID) {
			if (motion?.pos !== undefined) {
				const { t } = this.getPos();
				this.moveTo(t, motion.pos);
			}
			return true;
		}
		return this.runCommand(keys, i, count);
	}

	/** Parse a motion (or, with an operator, a text object). Returns a range from the cursor. */
	private parseTarget(keys: string[], i: number, count: number, hasCount: boolean, op?: string): Parsed<Target | undefined> {
		const { t, p } = this.getPos();
		const k = keys[i]!;
		const arg = keys[i + 1];
		const range = (pos: number | undefined, kind: Kind): Target | undefined =>
			pos === undefined ? undefined : { start: Math.min(p, pos), end: Math.max(p, pos), kind, pos };
		const repeat = (f: (q: number) => number) => {
			let q = p;
			for (let c = 0; c < count; c++) q = f(q);
			return q;
		};
		const vertical = (delta: number): Target | undefined => {
			const cur = lineIndex(t, p);
			const target = cur + delta;
			if (target < 0 || target >= lineCount(t)) return undefined;
			const col = this.stickyCol ?? p - lineStart(t, p);
			this.stickyCol = col;
			const s = lineOffset(t, target);
			return { ...range(s, "linewise")!, pos: Math.min(s + col, lineEnd(t, s)) };
		};
		if (k !== "j" && k !== "k") this.stickyCol = undefined;

		switch (k) {
			case "h":
			case "\x7f":
				return range(Math.max(lineStart(t, p), p - count), "exclusive");
			case "l":
			case " ":
				return range(Math.min(lineEnd(t, p), p + count), "exclusive");
			case "0":
				return range(lineStart(t, p), "exclusive");
			case "^":
				return range(firstNonBlank(t, p), "exclusive");
			case "$": {
				const q = lineOffset(t, lineIndex(t, p) + count - 1);
				return range(lineEnd(t, q), "exclusive");
			}
			case "j":
			case "k": {
				const delta = k === "j" ? count : -count;
				const target = vertical(delta);
				if (target || op) return target ?? INVALID;
				// At the first/last line: fall back to Pi's history browsing.
				super.handleInput(k === "j" ? "\x1b[B" : "\x1b[A");
				return undefined;
			}
			case "G":
			case "g": {
				if (k === "g") {
					if (arg === undefined) return INCOMPLETE;
					if (arg !== "g") return INVALID;
				}
				const line = hasCount ? Math.min(count, lineCount(t)) - 1 : k === "G" ? lineCount(t) - 1 : 0;
				const s = lineOffset(t, line);
				return { ...range(s, "linewise")!, pos: firstNonBlank(t, s) };
			}
			case "w":
			case "W": {
				const big = k === "W";
				if (op === "c" && !isSpace(t[p])) {
					// cw on a word behaves like ce.
					let q = p - 1;
					for (let c = 0; c < count; c++) q = wordEnd(t, q, big);
					return range(q, "inclusive");
				}
				let q = p;
				for (let c = 0; c < count; c++) {
					const next = nextWordStart(t, q, big);
					// With an operator, the last word on a line stops at end of line.
					q = op && c === count - 1 && lineIndex(t, next) !== lineIndex(t, q) ? Math.max(lineEnd(t, q), q) : next;
				}
				return range(q, "exclusive");
			}
			case "e":
			case "E":
				return range(repeat((q) => wordEnd(t, q, k === "E")), "inclusive");
			case "b":
			case "B":
				return range(repeat((q) => prevWordStart(t, q, k === "B")), "exclusive");
			case "f":
			case "F":
			case "t":
			case "T": {
				if (arg === undefined) return INCOMPLETE;
				this.lastFind = { cmd: k, ch: arg };
				const q = findChar(t, p, this.lastFind, count);
				return range(q, k === "f" || k === "t" ? "inclusive" : "exclusive");
			}
			case ";":
			case ",": {
				if (!this.lastFind) return undefined;
				const rev = { f: "F", F: "f", t: "T", T: "t" } as const;
				const f: Find = k === ";" ? this.lastFind : { cmd: rev[this.lastFind.cmd], ch: this.lastFind.ch };
				const q = findChar(t, p, f, count);
				return range(q, f.cmd === "f" || f.cmd === "t" ? "inclusive" : "exclusive");
			}
			case "i":
			case "a": {
				if (!op) return INVALID; // i/a without operator are insert commands
				if (arg === undefined) return INCOMPLETE;
				const around = k === "a";
				if (arg === "w" || arg === "W") return wordObject(t, p, around, arg === "W");
				if (arg === '"' || arg === "'" || arg === "`") return quoteObject(t, p, arg, around);
				const pair = PAIRS[arg];
				if (pair) return pairObject(t, p, pair[0], pair[1], around);
				return INVALID;
			}
		}
		return INVALID;
	}

	private applyOperator(op: "d" | "c" | "y", target: Target): void {
		const { t, p } = this.getPos();
		let { start, end } = target;
		if (target.kind === "inclusive") end = Math.min(t.length, end + 1);

		if (target.kind === "linewise") {
			const s = lineStart(t, start);
			const e = lineEnd(t, end);
			this.register = { text: t.slice(s, e), linewise: true };
			if (op === "y") {
				this.moveTo(t, lineIndex(t, p) === lineIndex(t, s) ? p : s);
			} else if (op === "c") {
				const indent = t.slice(s, firstNonBlank(t, s));
				this.replaceText(t.slice(0, s) + indent + t.slice(e), s + indent.length);
				this.setMode("insert");
			} else if (e < t.length) {
				const nt = t.slice(0, s) + t.slice(e + 1);
				this.replaceText(nt, firstNonBlank(nt, s));
			} else {
				const from = Math.max(0, s - 1);
				const nt = t.slice(0, from) + t.slice(e);
				this.replaceText(nt, firstNonBlank(nt, Math.min(from, nt.length)));
			}
			return;
		}

		if (end <= start) {
			if (op === "c") this.setMode("insert");
			return;
		}
		this.register = { text: t.slice(start, end), linewise: false };
		if (op === "y") {
			this.moveTo(t, start);
			return;
		}
		this.replaceText(t.slice(0, start) + t.slice(end), start);
		if (op === "c") this.setMode("insert");
	}

	private runCommand(keys: string[], i: number, count: number): Parsed<true> {
		const { t, p } = this.getPos();
		const k = keys[i]!;
		const s = lineStart(t, p);
		const e = lineEnd(t, p);
		const op = (o: "d" | "c" | "y", motion: string[]) => {
			const target = this.parseTarget(motion, 0, count, count > 1, o);
			if (target !== INCOMPLETE && target !== INVALID && target) this.applyOperator(o, target);
		};
		const linewise = (o: "d" | "c" | "y") => {
			const last = Math.min(lineIndex(t, p) + count - 1, lineCount(t) - 1);
			this.applyOperator(o, { start: s, end: lineEnd(t, lineOffset(t, last)), kind: "linewise" });
		};

		switch (k) {
			case "i":
				this.setInsert();
				break;
			case "a":
				this.moveTo(t, Math.min(p + 1, e));
				this.setInsert();
				break;
			case "I":
				this.moveTo(t, firstNonBlank(t, p));
				this.setInsert();
				break;
			case "A":
				this.moveTo(t, e);
				this.setInsert();
				break;
			case "o":
				this.replaceText(`${t.slice(0, e)}\n${t.slice(e)}`, e + 1);
				this.setInsert();
				break;
			case "O":
				this.replaceText(`${t.slice(0, s)}\n${t.slice(s)}`, s);
				this.setInsert();
				break;
			case "x":
				if (s !== e) op("d", ["l"]);
				break;
			case "X":
				op("d", ["h"]);
				break;
			case "s":
				if (s !== e) op("c", ["l"]);
				else this.setInsert();
				break;
			case "S":
				linewise("c");
				break;
			case "D":
				op("d", ["$"]);
				break;
			case "C":
				op("c", ["$"]);
				break;
			case "Y":
				linewise("y");
				break;
			case "p":
			case "P":
				this.put(k === "P", count);
				break;
			case "u":
				for (let c = 0; c < count; c++) this.ed.undo?.();
				break;
			case "J": {
				let nt = t;
				let q = p;
				for (let c = 0; c < Math.max(1, count - 1); c++) {
					const le = lineEnd(nt, q);
					if (le >= nt.length) break;
					let ns = le + 1;
					while (ns < nt.length && isBlank(nt[ns])) ns++;
					const sep = nt[ns] === "\n" || ns >= nt.length || isBlank(nt[le - 1]) || nt[ns] === ")" ? "" : " ";
					nt = nt.slice(0, le) + sep + nt.slice(ns);
					q = le;
				}
				this.replaceText(nt, q);
				break;
			}
			case "r": {
				const ch = keys[i + 1];
				if (ch === undefined) return INCOMPLETE;
				if (p + count > e) break;
				this.replaceText(t.slice(0, p) + ch.repeat(count) + t.slice(p + count), p + count - 1);
				break;
			}
			case "~": {
				const end = Math.min(e, p + count);
				const swapped = [...t.slice(p, end)]
					.map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()))
					.join("");
				this.replaceText(t.slice(0, p) + swapped + t.slice(end), end);
				break;
			}
			default:
				return INVALID;
		}
		return true;
	}

	private setInsert(): void {
		this.mode = "insert";
		this.keys = [];
	}

	private put(before: boolean, count: number): void {
		const { t, p } = this.getPos();
		const { text, linewise } = this.register;
		if (!text && !linewise) return;
		if (linewise) {
			const block = Array(count).fill(text).join("\n");
			if (before) {
				const s = lineStart(t, p);
				this.replaceText(`${t.slice(0, s)}${block}\n${t.slice(s)}`, s);
				this.moveTo(this.getText(), firstNonBlank(this.getText(), s));
			} else {
				const e = lineEnd(t, p);
				const nt = `${t.slice(0, e)}\n${block}${t.slice(e)}`;
				this.replaceText(nt, firstNonBlank(nt, e + 1));
			}
			return;
		}
		const block = text.repeat(count);
		const at = before || lineStart(t, p) === lineEnd(t, p) ? p : p + 1;
		this.replaceText(t.slice(0, at) + block + t.slice(at), at + block.length - 1);
	}

	// ---- rendering ----
	protected renderBottomBorder(width: number, hiddenLineCount: number): string {
		const border = super.renderBottomBorder(width, hiddenLineCount);
		const label = this.mode === "normal" ? ` NORMAL${this.keys.length ? ` ${this.keys.join("")}` : ""} ` : " INSERT ";
		const labelWidth = visibleWidth(label) + 1;
		if (width < labelWidth + 4) return border;
		const styled = this.mode === "normal" ? `\x1b[7m${label}\x1b[27m` : this.borderColor(label);
		return truncateToWidth(border, width - labelWidth, "") + styled + this.borderColor("─");
	}
}

export default function (pi: ExtensionAPI) {
	let enabled = true;

	const apply = (ctx: { ui: { setEditorComponent: (f: any) => void } }) => {
		ctx.ui.setEditorComponent(enabled ? (tui: any, theme: any, kb: any) => new VimEditor(tui, theme, kb) : undefined);
	};

	pi.on("session_start", (_event, ctx) => apply(ctx));

	pi.registerCommand("vim", {
		description: "Toggle vim keybindings in the prompt editor",
		handler: async (_args, ctx) => {
			enabled = !enabled;
			apply(ctx);
			ctx.ui.notify(`Vim mode ${enabled ? "enabled" : "disabled"}`, "info");
		},
	});
}
