import type { Progress } from "./study";
export type Snapshot = {
  revision: number;
  updatedAt: string | null;
  progress: Progress | null;
};
type Write = { revision: number; id: string; progress: Progress };
type Draft = {
  progress: Progress;
  editedAt: string;
  revision: number;
  sending?: Write;
};
export type SyncStatus =
  "synced" | "pending" | "uploading" | "conflict" | "reauth" | "error";

export type SyncError =
  | "network"
  | "storage"
  | "anotherTab"
  | "invalid"
  | "forbidden"
  | "tooLarge"
  | "server";
class SyncFailure extends Error {
  constructor(readonly reason: SyncError) {
    super(reason);
  }
}

export function connectProgress(
  account: string,
  initial: Snapshot,
  change: (progress: Progress | null) => void,
  status: (
    value: SyncStatus,
    conflict?: { localAt: string; cloud: Snapshot },
    failure?: SyncError,
  ) => void,
) {
  const key = "kanken.sync.v1." + account;
  const headers = {
    "x-kanken-account": account,
    "content-type": "application/json",
  };
  let raw = localStorage.getItem(key);
  let draft: Draft | null = raw ? JSON.parse(raw) : null;
  if (
    draft?.sending &&
    JSON.stringify(draft.progress) === JSON.stringify(draft.sending.progress)
  )
    draft.progress = draft.sending.progress;
  let cloud = initial;
  let conflict: Snapshot | null = null;
  let flushing: Promise<boolean> | null = null;

  function write(next: Draft | null) {
    if (localStorage.getItem(key) !== raw) throw new SyncFailure("anotherTab");
    const value = next ? JSON.stringify(next) : null;
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    draft = next;
    raw = value;
  }
  function save(progress: Progress) {
    try {
      write({
        ...draft,
        progress,
        editedAt: new Date().toISOString(),
        revision: draft?.revision ?? cloud.revision,
      });
    } catch (error) {
      status(
        "error",
        undefined,
        error instanceof SyncFailure ? error.reason : "storage",
      );
      return false;
    }
    status(
      conflict ? "conflict" : flushing ? "uploading" : "pending",
      conflict && draft
        ? { localAt: draft.editedAt, cloud: conflict }
        : undefined,
    );
    void flush();
    return true;
  }
  async function request(method: "GET" | "PUT", body?: Write) {
    const response = await fetch("/api/progress", {
      method,
      headers,
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    }).catch(() => {
      throw new SyncFailure("network");
    });
    if (response.status === 401) {
      status("reauth");
      return;
    }
    if (!response.ok && response.status !== 409) {
      const reason = (
        { 400: "invalid", 403: "forbidden", 413: "tooLarge" } as const
      )[response.status as 400 | 403 | 413];
      throw new SyncFailure(reason ?? "server");
    }
    return { snapshot: (await response.json()) as Snapshot, ok: response.ok };
  }
  async function send() {
    if (conflict) return false;
    try {
      if (draft) status("uploading");
      while (draft) {
        if (!draft.sending)
          write({
            ...draft,
            sending: {
              revision: draft.revision,
              id: crypto.randomUUID(),
              progress: draft.progress,
            },
          });
        const sending = draft!.sending!;
        const result = await request("PUT", sending);
        if (!result) return false;
        cloud = result.snapshot;
        if (!result.ok) {
          conflict = cloud;
          status("conflict", { localAt: draft!.editedAt, cloud });
          return false;
        }
        // A newer local edit can arrive during the request. Keep it and advance its base.
        write(
          draft!.progress === sending.progress
            ? null
            : {
                progress: draft!.progress,
                editedAt: draft!.editedAt,
                revision: cloud.revision,
              },
        );
      }
      status("synced");
      return true;
    } catch (error) {
      status(
        "error",
        undefined,
        error instanceof SyncFailure ? error.reason : "storage",
      );
      return false;
    }
  }
  function flush() {
    return (flushing ??= send().finally(() => {
      flushing = null;
    }));
  }
  async function refresh() {
    if (draft || conflict || flushing) return flush();
    try {
      const result = await request("GET");
      if (
        result &&
        !draft &&
        !flushing &&
        result.snapshot.revision > cloud.revision
      ) {
        cloud = result.snapshot;
        change(cloud.progress);
      }
    } catch (error) {
      status(
        "error",
        undefined,
        error instanceof SyncFailure ? error.reason : "storage",
      );
    }
  }
  function resolve(choice: "local" | "cloud") {
    if (!conflict || !draft) return;
    try {
      if (choice === "local") {
        write({
          progress: draft.progress,
          editedAt: draft.editedAt,
          revision: conflict.revision,
        });
      } else {
        write(null);
        change(conflict.progress);
      }
      conflict = null;
      void flush();
    } catch (error) {
      status(
        "error",
        undefined,
        error instanceof SyncFailure ? error.reason : "storage",
      );
    }
  }
  return {
    progress: draft?.progress ?? cloud.progress,
    save,
    flush,
    refresh,
    resolve,
  };
}
