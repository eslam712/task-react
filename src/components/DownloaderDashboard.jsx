import { useEffect, useMemo, useState } from "react";
import { useDownloadStore } from "../store/downloadStore";

function ProgressBar({ value }) {
  return (
    <div className="h-2 w-full rounded bg-slate-700">
      <div className="h-2 rounded bg-cyan-400" style={{ width: `${value}%` }} />
    </div>
  );
}

export default function DownloaderDashboard() {
  const [input, setInput] = useState("");
  const [connections, setConnections] = useState(4);

  const {
    queue,
    history,
    metadata,
    dark,
    loading,
    toggleDark,
    fetchQueue,
    fetchHistory,
    inspectMetadata,
    enqueue,
    toggleSelected,
    exportSelected,
  } = useDownloadStore();

  useEffect(() => {
    fetchQueue();
    fetchHistory();
    const timer = setInterval(fetchQueue, 1200);
    return () => clearInterval(timer);
  }, [fetchQueue, fetchHistory]);

  const queued = useMemo(() => queue.filter((item) => item.status !== "completed").length, [queue]);

  return (
    <main className={dark ? "dark" : ""}>
      <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
        <div className="mx-auto grid max-w-7xl gap-6 p-6 lg:grid-cols-[1.3fr_1fr]">
          <section className="rounded-2xl border border-slate-700/30 bg-white p-5 shadow-xl dark:bg-slate-800">
            <div className="mb-4 flex items-center justify-between">
              <h1 className="text-2xl font-bold">Local Media Downloader</h1>
              <button className="rounded-lg bg-slate-700 px-3 py-1 text-sm text-white" onClick={toggleDark}>
                Toggle theme
              </button>
            </div>

            <p className="mb-3 text-sm text-slate-500 dark:text-slate-300">
              Paste one or many public/legal URLs (newline or comma separated). Drag and drop is also supported.
            </p>

            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onDrop={(e) => {
                e.preventDefault();
                setInput((value) => `${value}\n${e.dataTransfer.getData("text")}`.trim());
              }}
              onDragOver={(e) => e.preventDefault()}
              rows={5}
              className="mb-3 w-full rounded-xl border border-slate-600 bg-slate-950 p-3 font-mono text-sm text-cyan-200"
              placeholder="https://example.com/public-domain-video.mp4"
            />

            <div className="mb-4 flex gap-3">
              <input
                type="number"
                min="1"
                max="16"
                value={connections}
                onChange={(e) => setConnections(Number(e.target.value))}
                className="w-28 rounded border border-slate-600 bg-slate-900 px-2 py-2"
              />
              <button
                onClick={() => enqueue({ input, connections })}
                className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950"
              >
                Queue Download(s)
              </button>
              <button
                onClick={() => inspectMetadata(input.split(/\n|,/).find(Boolean) || "")}
                className="rounded-lg border border-cyan-400 px-4 py-2"
              >
                Inspect Metadata
              </button>
            </div>

            <div className="rounded-xl border border-slate-700 p-3">
              <h2 className="mb-2 font-semibold">Queue ({queued} active)</h2>
              <div className="space-y-3">
                {queue.map((item) => {
                  const percent = item.size ? Math.min(100, Math.round((item.downloaded / item.size) * 100)) : 0;
                  return (
                    <div key={item.id} className="rounded-lg border border-slate-700 p-3">
                      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                        <span className="truncate font-mono">{item.fileName}</span>
                        <span className="rounded bg-slate-700 px-2 py-0.5 text-xs">{item.status}</span>
                      </div>
                      <ProgressBar value={percent} />
                      <div className="mt-1 text-xs text-slate-400">
                        {item.downloaded} / {item.size || "unknown"} bytes ({percent}%)
                      </div>
                      {item.status === "completed" && (
                        <label className="mt-2 flex items-center gap-2 text-xs">
                          <input type="checkbox" onChange={() => toggleSelected(item.id)} /> Include in ZIP export
                        </label>
                      )}
                    </div>
                  );
                })}
                {!queue.length && <p className="text-sm text-slate-400">No downloads yet.</p>}
              </div>
            </div>
          </section>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-slate-700/30 bg-white p-5 shadow-xl dark:bg-slate-800">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-semibold">Auto Metadata</h2>
                {loading && <span className="text-xs">Loading...</span>}
              </div>
              {metadata ? (
                <ul className="space-y-1 text-sm">
                  <li>Title: {metadata.title}</li>
                  <li>Type: {metadata.type}</li>
                  <li>File Size: {metadata.size || "Unknown"}</li>
                  <li>Formats: {(metadata.formats || []).map((f) => f.label).join(", ")}</li>
                </ul>
              ) : (
                <p className="text-sm text-slate-400">Select a URL and click metadata inspect.</p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-700/30 bg-white p-5 shadow-xl dark:bg-slate-800">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-semibold">Download History</h2>
                <button className="rounded border px-2 py-1 text-xs" onClick={exportSelected}>
                  Batch ZIP Export
                </button>
              </div>
              <ul className="max-h-72 space-y-2 overflow-auto text-sm">
                {history.map((item) => (
                  <li key={`${item.id}-${item.updatedAt}`} className="rounded border border-slate-700 p-2">
                    <div className="truncate font-mono">{item.fileName}</div>
                    <div className="text-xs text-slate-400">{item.status} • {new Date(item.updatedAt).toLocaleString()}</div>
                  </li>
                ))}
                {!history.length && <li className="text-slate-400">History will appear here after completion.</li>}
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
