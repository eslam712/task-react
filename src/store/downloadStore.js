import { create } from "zustand";

const API = "http://localhost:8787/api";

export const useDownloadStore = create((set, get) => ({
  queue: [],
  history: [],
  selected: new Set(),
  loading: false,
  metadata: null,
  dark: true,

  toggleDark: () => set((state) => ({ dark: !state.dark })),

  fetchQueue: async () => {
    const response = await fetch(`${API}/downloads`);
    const data = await response.json();
    set({ queue: data.jobs || [] });
  },

  fetchHistory: async () => {
    const response = await fetch(`${API}/history`);
    const data = await response.json();
    set({ history: data.items || [] });
  },

  inspectMetadata: async (url) => {
    set({ loading: true, metadata: null });
    const response = await fetch(`${API}/metadata`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const data = await response.json();
    set({ metadata: data, loading: false });
    return data;
  },

  enqueue: async ({ input, connections = 4 }) => {
    const urls = input
      .split(/\n|,/)
      .map((value) => value.trim())
      .filter(Boolean);

    if (!urls.length) return;

    await fetch(`${API}/downloads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ urls, connections }),
    });

    await get().fetchQueue();
  },

  toggleSelected: (id) =>
    set((state) => {
      const next = new Set(state.selected);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { selected: next };
    }),

  exportSelected: async () => {
    const ids = [...get().selected];
    if (!ids.length) return;

    const response = await fetch(`${API}/export/zip`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    });

    const blob = await response.blob();
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "downloads.zip";
    link.click();
    URL.revokeObjectURL(link.href);
  },
}));
