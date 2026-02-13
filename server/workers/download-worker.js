import fs from "node:fs";
import path from "node:path";
import { parentPort, workerData } from "node:worker_threads";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function headMetadata(url) {
  const response = await fetch(url, { method: "HEAD" });
  const size = Number(response.headers.get("content-length") || 0);
  const type = response.headers.get("content-type") || "application/octet-stream";
  const acceptRanges = response.headers.get("accept-ranges") === "bytes";
  return { size, type, acceptRanges };
}

async function downloadChunk(url, start, end, tempPath, retries = 3) {
  let attempt = 0;
  while (attempt <= retries) {
    try {
      const response = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } });
      if (!(response.status === 206 || response.status === 200)) {
        throw new Error(`Unexpected status ${response.status}`);
      }
      const file = fs.createWriteStream(tempPath);
      for await (const chunk of response.body) {
        file.write(chunk);
      }
      file.end();
      return;
    } catch (error) {
      attempt += 1;
      if (attempt > retries) throw error;
      await sleep(400 * attempt);
    }
  }
}

async function mergeChunks(targetPath, chunkFiles) {
  const writeStream = fs.createWriteStream(targetPath, { flags: "a" });
  for (const chunk of chunkFiles) {
    await new Promise((resolve, reject) => {
      const readStream = fs.createReadStream(chunk);
      readStream.on("error", reject);
      readStream.on("end", () => {
        fs.unlinkSync(chunk);
        resolve();
      });
      readStream.pipe(writeStream, { end: false });
    });
  }
  writeStream.end();
}

async function downloadSingleConnection(url, targetPath, progressState) {
  const existing = fs.existsSync(targetPath) ? fs.statSync(targetPath).size : 0;
  const headers = existing > 0 ? { Range: `bytes=${existing}-` } : {};
  const response = await fetch(url, { headers });

  if (![200, 206].includes(response.status)) {
    throw new Error(`Failed with status ${response.status}`);
  }

  const output = fs.createWriteStream(targetPath, { flags: existing > 0 ? "a" : "w" });

  for await (const chunk of response.body) {
    output.write(chunk);
    progressState.downloaded += chunk.length;
    parentPort.postMessage({ type: "progress", downloaded: progressState.downloaded });
  }
  output.end();
}

async function run() {
  const { job } = workerData;
  const { id, url, fileName, outputDir, connections = 4 } = job;
  fs.mkdirSync(outputDir, { recursive: true });

  parentPort.postMessage({ type: "status", status: "analyzing" });
  const metadata = await headMetadata(url);
  parentPort.postMessage({ type: "metadata", metadata });

  const targetPath = path.join(outputDir, fileName);
  const state = { downloaded: fs.existsSync(targetPath) ? fs.statSync(targetPath).size : 0 };

  if (!metadata.acceptRanges || !metadata.size || connections <= 1) {
    parentPort.postMessage({ type: "status", status: "downloading" });
    await downloadSingleConnection(url, targetPath, state);
  } else {
    const chunkSize = Math.ceil(metadata.size / connections);
    const chunks = Array.from({ length: connections }, (_, index) => {
      const start = index * chunkSize;
      const end = Math.min(metadata.size - 1, start + chunkSize - 1);
      return { start, end, path: `${targetPath}.part.${index}` };
    });

    parentPort.postMessage({ type: "status", status: "downloading" });

    await Promise.all(
      chunks.map(async (chunk) => {
        await downloadChunk(url, chunk.start, chunk.end, chunk.path);
        const size = fs.statSync(chunk.path).size;
        state.downloaded += size;
        parentPort.postMessage({ type: "progress", downloaded: state.downloaded });
      })
    );

    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    await mergeChunks(targetPath, chunks.map((c) => c.path));
  }

  parentPort.postMessage({ type: "done", path: targetPath, downloaded: state.downloaded });
}

run().catch((error) => {
  parentPort.postMessage({ type: "error", message: error.message });
});
