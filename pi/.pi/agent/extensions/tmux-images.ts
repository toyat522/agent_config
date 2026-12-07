import { execFileSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { convertToPng, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { getCapabilities, getCellDimensions, getPngDimensions, Text, type Component, type ImageDimensions } from "@earendil-works/pi-tui";

// First 60 entries of Kitty's rowcolumn-diacritics table (graphics protocol).
const coordinates = [
  0x0305, 0x030d, 0x030e, 0x0310, 0x0312, 0x033d, 0x033e, 0x033f, 0x0346, 0x034a,
  0x034b, 0x034c, 0x0350, 0x0351, 0x0352, 0x0357, 0x035b, 0x0363, 0x0364, 0x0365,
  0x0366, 0x0367, 0x0368, 0x0369, 0x036a, 0x036b, 0x036c, 0x036d, 0x036e, 0x036f,
  0x0483, 0x0484, 0x0485, 0x0486, 0x0487, 0x0592, 0x0593, 0x0594, 0x0595, 0x0597,
  0x0598, 0x0599, 0x059c, 0x059d, 0x059e, 0x059f, 0x05a0, 0x05a1, 0x05a8, 0x05a9,
  0x05ab, 0x05ac, 0x05af, 0x05c4, 0x0610, 0x0611, 0x0612, 0x0613, 0x0614, 0x0615,
];

const maxBase64Length = 8 * 1024 * 1024;
type ClientRoute = { key: string; layers: 1 | 2 };

function upload(png: string, id: number, columns: number, rows: number, layers: number) {
  const chunks: string[] = [];
  for (let offset = 0; offset < png.length; offset += 4096) {
    const header = offset === 0 ? `a=T,f=100,q=2,U=1,C=1,i=${id},c=${columns},r=${rows},` : "";
    const more = offset + 4096 < png.length ? 1 : 0;
    let frame = `\x1b_G${header}m=${more};${png.slice(offset, offset + 4096)}\x1b\\`;
    for (let layer = 0; layer < layers; layer++) {
      frame = `\x1bPtmux;${frame.replaceAll("\x1b", "\x1b\x1b")}\x1b\\`;
    }
    chunks.push(frame);
  }
  // Upload a virtual placement without moving the cursor. Pi renders the cells below.
  process.stdout.write(chunks.join(""));
}

class Preview implements Component {
  private readonly id = randomInt(256, 0x1000000);
  private png?: string;
  private dimensions?: ImageDimensions;
  private failed = false;
  private lastUpload = "";
  private lines: string[] = [];

  constructor(
    readonly data: string,
    readonly mimeType: string,
    private readonly clientRoute: () => ClientRoute | undefined,
    invalidate: () => void,
  ) {
    if (data.length > maxBase64Length) {
      this.failed = true;
      return;
    }
    void convertToPng(data, mimeType).then((image) => {
      if (image && image.data.length <= maxBase64Length) {
        this.png = image.data;
        this.dimensions = getPngDimensions(image.data) ?? undefined;
      }
      this.failed = !this.dimensions?.widthPx || !this.dimensions.heightPx;
    }).catch(() => {
      this.failed = true;
    }).finally(invalidate);
  }

  invalidate() {}

  render(width: number): string[] {
    if (width < 1) return [];
    const route = this.clientRoute();
    if (!route) {
      this.lastUpload = "";
      return new Text("Image preview needs Kitty, truecolor, and tmux passthrough. For nested tmux, reconnect with TERM=tmux-256color.", 0, 0).render(width);
    }
    if (!this.png || !this.dimensions || this.failed) {
      return new Text(this.failed ? "Image preview unavailable for this file." : "Preparing image preview…", 0, 0).render(width);
    }

    const cell = getCellDimensions();
    const ratio = this.dimensions.heightPx * cell.widthPx / (this.dimensions.widthPx * cell.heightPx);
    const maxRows = Math.max(1, Math.min(20, Math.floor((process.stdout.rows || 24) / 2)));
    const columns = Math.max(1, Math.min(width, coordinates.length, Math.floor(maxRows / ratio)));
    const rows = Math.max(1, Math.min(maxRows, Math.round(columns * ratio)));
    const placement = `${route.layers}:${route.key}:${columns}x${rows}`;
    if (this.lastUpload !== placement) {
      upload(this.png, this.id, columns, rows, route.layers);
      this.lastUpload = placement;
      const color = `\x1b[38;2;${this.id >> 16};${(this.id >> 8) & 255};${this.id & 255}m`;
      this.lines = Array.from({ length: rows }, (_, row) => color + coordinates.slice(0, columns)
        .map((column) => String.fromCodePoint(0x10eeee, coordinates[row]!, column)).join("") + "\x1b[39m");
    }
    return this.lines;
  }
}

export default function (pi: ExtensionAPI) {
  const socket = process.env.TMUX?.split(",")[0];
  const pane = process.env.TMUX_PANE;
  if (!socket || !pane || !process.stdout.isTTY) return;

  let interactive = false;
  pi.on("session_start", (_event, ctx) => { interactive = ctx.mode === "tui"; });
  pi.on("session_shutdown", () => { interactive = false; });

  const allowLegacyTerm = process.env.PI_TMUX_IMAGE_LAYERS === "2";
  const tmux = (...args: string[]) => execFileSync("tmux", ["-S", socket, ...args], {
    encoding: "utf8", timeout: 500, stdio: ["ignore", "pipe", "ignore"],
  }).trim();
  let route: ClientRoute | undefined;
  let checkedAt = 0;
  function clientRoute() {
    // Don't start subprocesses on every frame. A reattach gets a fresh upload on redraw.
    if (Date.now() - checkedAt < 2000) return route;
    checkedAt = Date.now();
    route = undefined;
    try {
      if (!/^(on|all)$/.test(tmux("show-options", "-Avw", "-t", pane!, "allow-passthrough"))) return;
      const attached = tmux("list-clients", "-F", "#{client_termname} #{client_termfeatures} #{client_name} #{client_created}");
      if (!attached) return;
      const clients = attached.split("\n").map((line) => line.split(" ", 2));
      if (!clients.every(([, features]) => features?.split(",").includes("RGB"))) return;
      if (clients.every(([term]) => term === "xterm-kitty")) {
        route = { key: attached, layers: 1 };
      } else if (clients.every(([term]) => term === "tmux-256color" || (allowLegacyTerm && term === "xterm-256color"))) {
        // A tmux client advertising tmux-256color adds one more passthrough layer.
        route = { key: attached, layers: 2 };
      }
    } catch {
      // Detached or unavailable tmux server: do not emit graphics.
    }
    return route;
  }

  pi.registerToolRenderer((toolName, next) => {
    const original = next();
    if (toolName !== "read") return original;
    return {
      ...original,
      renderResult(result, options, theme, context) {
        const image = result.content.find((block) => block.type === "image");
        if (interactive && context.showImages && !getCapabilities().images && !options.isPartial && image) {
          const previous = context.lastComponent;
          return previous instanceof Preview && previous.data === image.data && previous.mimeType === image.mimeType
            ? previous
            : new Preview(image.data, image.mimeType, clientRoute, context.invalidate);
        }
        return original?.renderResult?.(result, options, theme, context) ?? new Text(
          result.content.flatMap((block) => block.type === "text" ? [block.text] : []).join("\n"), 0, 0,
        );
      },
    };
  });
}
