import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSculta } from "sculta-3d";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 5173);
const MAX_BODY = 256 * 1024;
const VIEWS = new Set(["quad", "front", "back", "right", "left", "top", "iso"]);
const MODES = new Set(["shaded", "wire", "section", "scale"]);

const engine = await loadSculta();

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("请求体过大"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}"));
      } catch {
        reject(new Error("请求体不是合法 JSON"));
      }
    });
    req.on("error", reject);
  });
}

function render(body) {
  const code = typeof body.code === "string" ? body.code : "";
  if (!code.trim()) return { ok: false, error: "脚本为空" };

  const view = VIEWS.has(body.view) ? body.view : "quad";
  const mode = MODES.has(body.mode) ? body.mode : "shaded";
  const size = Math.min(1600, Math.max(256, Math.round(Number(body.size) || 768)));

  const session = engine.createSession();
  try {
    let obs;
    try {
      obs = session.eval(code, { dialect: "pipe", strict: false });
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }

    const warnings = obs.warnings ?? [];
    let png;
    try {
      const bytes = session.exportViewPngBytes({
        view,
        mode,
        size,
        scene: true,
        labels: true,
        transparent: false,
      });
      png = Buffer.from(bytes).toString("base64");
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        text: obs.text,
        warnings,
      };
    }

    return {
      ok: obs.ok,
      elapsed_ms: obs.elapsed_ms,
      text: obs.text,
      warnings,
      parts: obs.parts,
      png,
    };
  } finally {
    session.free();
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    const html = await readFile(path.join(ROOT, "public", "index.html"));
    res.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    });
    res.end(html);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/example") {
    try {
      const code = await readFile(path.join(ROOT, "examples", "flange.sculta"), "utf-8");
      sendJson(res, 200, { code });
    } catch (err) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/render") {
    try {
      const body = await readBody(req);
      sendJson(res, 200, render(body));
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : String(err) });
    }
    return;
  }

  res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
  res.end("Not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Sculta Studio 已启动: http://127.0.0.1:${PORT}`);
});
