import path from "node:path";
import { Worker } from "node:worker_threads";
import { v4 as uuid } from "uuid";
import sanitize from "sanitize-filename";
import { appendHistory, readHistory } from "./storage/history-store.js";
import { inferTitle } from "./plugins/direct-url.js";

const workerPath = path.resolve("server/workers/download-worker.js");

export class DownloadManager {
  constructor({ parallelJobs = 3 } = {}) {
    this.parallelJobs = parallelJobs;
    this.jobs = new Map();
    this.queue = [];
    this.running = new Set();
  }

  createJob({ url, connections = 4, outputDir = path.resolve("downloads") }) {
    const id = uuid();
    const inferred = inferTitle(url);
    const safeName = sanitize(inferred) || `${id}.bin`;
    const fileName = safeName.includes(".") ? safeName : `${safeName}.bin`;

    const job = {
      id,
      url,
      fileName,
      outputDir,
      connections,
      status: "queued",
      downloaded: 0,
      size: 0,
      type: "",
      error: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.jobs.set(id, job);
    this.queue.push(id);
    this.tick();
    return job;
  }

  createBatch(urls, options) {
    return urls.filter(Boolean).map((url) => this.createJob({ ...options, url: url.trim() }));
  }

  list() {
    return [...this.jobs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  history() {
    return readHistory();
  }

  tick() {
    while (this.running.size < this.parallelJobs && this.queue.length) {
      const jobId = this.queue.shift();
      this.start(jobId);
    }
  }

  start(jobId) {
    const job = this.jobs.get(jobId);
    if (!job || this.running.has(jobId)) return;

    this.running.add(jobId);
    job.status = "starting";
    job.updatedAt = new Date().toISOString();

    const worker = new Worker(workerPath, { workerData: { job } });

    worker.on("message", (message) => {
      const current = this.jobs.get(jobId);
      if (!current) return;

      if (message.type === "status") current.status = message.status;
      if (message.type === "metadata") {
        current.size = message.metadata.size;
        current.type = message.metadata.type;
      }
      if (message.type === "progress") current.downloaded = message.downloaded;
      if (message.type === "done") {
        current.status = "completed";
        current.downloaded = message.downloaded;
        current.path = message.path;
        current.updatedAt = new Date().toISOString();
        appendHistory({ ...current });
        this.running.delete(jobId);
        this.tick();
      }
      if (message.type === "error") {
        current.status = "failed";
        current.error = message.message;
        current.updatedAt = new Date().toISOString();
        appendHistory({ ...current });
        this.running.delete(jobId);
        this.tick();
      }
    });

    worker.on("error", (error) => {
      job.status = "failed";
      job.error = error.message;
      this.running.delete(jobId);
      this.tick();
    });
  }
}
