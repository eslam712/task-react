import fs from "node:fs";
import path from "node:path";
import express from "express";
import cors from "cors";
import archiver from "archiver";
import { DownloadManager } from "./download-manager.js";
import { detectSource, inferTitle } from "./plugins/direct-url.js";

const app = express();
const port = 8787;
const manager = new DownloadManager({ parallelJobs: 3 });

app.use(cors());
app.use(express.json());
app.use("/downloads", express.static(path.resolve("downloads")));

app.get("/api/health", (_, res) => res.json({ ok: true }));

app.post("/api/metadata", async (req, res) => {
  const { url } = req.body;
  const source = detectSource(url || "");

  if (!source.allowed) {
    return res.status(400).json({ error: source.reason });
  }

  try {
    const head = await fetch(url, { method: "HEAD" });
    res.json({
      title: inferTitle(url),
      thumbnail: null,
      size: Number(head.headers.get("content-length") || 0),
      type: head.headers.get("content-type") || "application/octet-stream",
      formats: [{ label: "Original", value: "original" }],
      source: source.source,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/downloads", (req, res) => {
  const { url, urls, connections, outputDir } = req.body;
  const list = urls?.length ? urls : [url];
  const filtered = list.filter(Boolean);

  if (!filtered.length) {
    return res.status(400).json({ error: "Provide one or more valid URLs." });
  }

  for (const item of filtered) {
    const source = detectSource(item);
    if (!source.allowed) return res.status(400).json({ error: source.reason, url: item });
  }

  const jobs = manager.createBatch(filtered, {
    connections: Number(connections || 4),
    outputDir: outputDir ? path.resolve(outputDir) : path.resolve("downloads"),
  });

  res.status(202).json({ jobs });
});

app.get("/api/downloads", (_, res) => {
  res.json({ jobs: manager.list() });
});

app.get("/api/history", (_, res) => {
  res.json({ items: manager.history() });
});

app.post("/api/export/zip", (req, res) => {
  const { ids = [] } = req.body;
  const jobs = manager.list().filter((job) => ids.includes(job.id) && job.path && fs.existsSync(job.path));
  if (!jobs.length) return res.status(400).json({ error: "No completed jobs selected." });

  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", "attachment; filename=downloads.zip");

  const archive = archiver("zip", { zlib: { level: 9 } });
  archive.pipe(res);

  jobs.forEach((job) => archive.file(job.path, { name: path.basename(job.path) }));
  archive.finalize();
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Downloader API listening on http://localhost:${port}`);
});
