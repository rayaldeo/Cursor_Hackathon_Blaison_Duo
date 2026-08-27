import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Icon } from "./Icon";
import { formatBytes, formatLongDate, formatRelative, formatWhen, modKey } from "./lib/format";
import { parseQuery, queryTokens, searchFiles, SUGGESTED_CHIPS } from "./lib/search";
import { STORAGE_TOTAL, STORAGE_USED } from "./data";
import {
  childFolders,
  countItems,
  ExplorerProvider,
  folderPath,
  useExplorer,
} from "./store";
import type { DriftFile, Section } from "./types";
import "./styles.css";

function badgeClass(ext: string): string {
  if (["XLSX", "CSV"].includes(ext)) return "badge-green";
  if (["MP4", "MOV"].includes(ext)) return "badge-violet";
  if (["PNG", "JPG", "ZIP"].includes(ext)) return ext === "PNG" || ext === "ZIP" ? "badge-amber" : "badge-amber";
  if (ext === "SVG") return "badge-teal";
  return "badge-indigo";
}

function thumbStyle(file: DriftFile): CSSProperties {
  if (file.kind === "image" || file.kind === "video" || file.kind === "design") {
    return {
      background: `linear-gradient(135deg, oklch(78% 0.1 ${file.hue}), oklch(62% 0.14 ${file.hue + 40}))`,
    };
  }
  return {};
}

function useMedia(query: string) {
  const [match, setMatch] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(query).matches : false,
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatch(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return match;
}

function NavItems({ compact }: { compact?: boolean }) {
  const { state, dispatch } = useExplorer();
  const items: { id: Section; icon: string; label: string }[] = [
    { id: "home", icon: "home", label: "Home" },
    { id: "recent", icon: "clock", label: "Recent" },
    { id: "shared", icon: "users", label: compact ? "Shared" : "Shared with me" },
    { id: "starred", icon: "star", label: "Starred" },
    { id: "trash", icon: "trash", label: "Trash" },
  ];
  const shown = compact ? items.filter((i) => i.id !== "starred") : items;
  return (
    <>
      {shown.map((item) => (
        <button
          key={item.id}
          className={`nav-item${state.section === item.id ? " active" : ""}`}
          onClick={() => dispatch({ type: "nav", section: item.id })}
        >
          <Icon name={item.icon} />
          <span>{item.label}</span>
        </button>
      ))}
    </>
  );
}

function visibleFiles(state: ReturnType<typeof useExplorer>["state"]): DriftFile[] {
  let files = state.files;
  if (state.section === "trash") return files.filter((f) => f.trashed);
  files = files.filter((f) => !f.trashed);
  if (state.section === "recent") {
    return [...files].sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt)).slice(0, 12);
  }
  if (state.section === "shared") return files.filter((f) => f.shared);
  if (state.section === "starred") return files.filter((f) => f.starred);
  return files.filter((f) => f.parentId === state.folderId);
}

function AppShell() {
  const { state, dispatch } = useExplorer();
  const toastTimer = useRef<number | undefined>(undefined);
  const landscape = useMedia("(max-height: 560px) and (orientation: landscape)");

  useEffect(() => {
    if (!state.toast) return;
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => dispatch({ type: "toast", message: null }), 4200);
  }, [state.toast, dispatch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
      const meta = e.metaKey || e.ctrlKey;
      const ids = state.selectedIds;
      if (meta && e.key.toLowerCase() === "k") {
        e.preventDefault();
        dispatch({ type: "togglePalette", open: true });
        return;
      }
      if (e.key === "Escape") {
        dispatch({ type: "togglePalette", open: false });
        dispatch({ type: "toggleSearch", open: false });
        dispatch({ type: "dialog", dialog: null });
        dispatch({ type: "preview", id: null });
        return;
      }
      if (typing) return;
      if (meta && e.shiftKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        dispatch({ type: "compress", ids });
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (ids[0]) dispatch({ type: "dialog", dialog: { kind: "share", fileId: ids[0] } });
      }
      if (meta && e.key.toLowerCase() === "r") {
        e.preventDefault();
        if (ids[0]) dispatch({ type: "dialog", dialog: { kind: "rename", fileId: ids[0] } });
      }
      if (meta && e.key.toLowerCase() === "m") {
        e.preventDefault();
        if (ids.length) dispatch({ type: "dialog", dialog: { kind: "move", fileIds: ids } });
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (ids.length) {
          e.preventDefault();
          dispatch({ type: "trash", ids });
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch, state.selectedIds]);

  const foldersHere = childFolders(state.folders, state.folderId);
  const path = folderPath(state.folders, state.folderId);
  const files = useMemo(() => {
    const list = visibleFiles(state);
    return [...list].sort((a, b) => {
      if (state.sort === "name") return a.name.localeCompare(b.name);
      if (state.sort === "size") return b.sizeBytes - a.sizeBytes;
      return b.modifiedAt.localeCompare(a.modifiedAt);
    });
  }, [state]);
  const preview = state.files.find((f) => f.id === state.previewId) ?? null;
  const currentName = path[path.length - 1]?.name ?? "Files";

  return (
    <div className="app">
      <aside className="nav-rail">
        <div className="brand">
          <Icon name="folder" />
          <span>Drift</span>
        </div>
        <button className="btn-new" onClick={() => dispatch({ type: "dialog", dialog: { kind: "new" } })}>
          <Icon name="plus" className="icon" />
          <span>New</span>
        </button>
        <div style={{ display: "flex", flexDirection: "column", gap: 2, width: "100%", alignItems: "center" }}>
          <NavItems compact={landscape} />
        </div>
        <div className="storage">
          <div className="storage-label">
            {STORAGE_USED} GB of {STORAGE_TOTAL} GB used
          </div>
          <div className="storage-bar">
            <div />
          </div>
          <a href="#upgrade">Upgrade storage</a>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="mobile-title">{currentName}</div>
          <nav className="crumbs">
            {path.map((folder, i) => (
              <span key={folder.id} style={{ display: "contents" }}>
                {i > 0 && <Icon name="chevron" />}
                <button
                  className={i === path.length - 1 ? "current" : ""}
                  onClick={() => dispatch({ type: "openFolder", id: folder.id })}
                >
                  {folder.name}
                </button>
              </span>
            ))}
          </nav>
          <div className="top-actions">
            <label className="search-pill">
              <Icon name="search" />
              <input
                placeholder="Search your files..."
                value={state.searchQuery}
                onChange={(e) => dispatch({ type: "setSearch", query: e.target.value })}
                onFocus={() => dispatch({ type: "toggleSearch", open: true })}
              />
              <Icon name="sparkle" className="icon sparkle" />
            </label>
            <button className="icon-btn search-launch" onClick={() => dispatch({ type: "toggleSearch", open: true })} aria-label="Search">
              <Icon name="search" />
            </button>
            <button
              className={`icon-btn${state.view === "grid" ? " selected" : ""}`}
              onClick={() => dispatch({ type: "setView", view: "grid" })}
              aria-label="Grid view"
            >
              <Icon name="grid" />
            </button>
            <button
              className={`icon-btn${state.view === "list" ? " selected" : ""}`}
              onClick={() => dispatch({ type: "setView", view: "list" })}
              aria-label="List view"
            >
              <Icon name="list" />
            </button>
            <button
              className="icon-btn"
              onClick={() =>
                dispatch({
                  type: "setSort",
                  sort: state.sort === "modified" ? "name" : state.sort === "name" ? "size" : "modified",
                })
              }
              aria-label="Sort"
            >
              <Icon name="sliders" />
            </button>
            <div className="divider" />
            <div className="avatar">
              <Icon name="user" />
            </div>
          </div>
        </header>

        <div className="content">
          {state.section === "home" && foldersHere.length > 0 && (
            <section>
              <div className="section-head">Folders</div>
              <div className="folder-row">
                {foldersHere.map((folder) => (
                  <button
                    key={folder.id}
                    className="folder-card"
                    onClick={() => dispatch({ type: "openFolder", id: folder.id })}
                  >
                    <Icon name="folder" />
                    <div>
                      <div className="name">{folder.name}</div>
                      <div className="meta">{countItems(state.files, state.folders, folder.id)} items</div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section>
            <div className="files-head">
              <div className="section-head" style={{ margin: 0 }}>
                Files
              </div>
              <button
                className="sort-btn"
                onClick={() =>
                  dispatch({
                    type: "setSort",
                    sort: state.sort === "modified" ? "name" : state.sort === "name" ? "size" : "modified",
                  })
                }
              >
                {state.sort === "modified" ? "Last modified" : state.sort === "name" ? "Name" : "Size"}
                <Icon name="chevron-down" />
              </button>
            </div>

            {files.length === 0 && <div className="empty">Nothing here yet.</div>}

            {state.view === "grid" && (
              <div className={`file-grid${preview ? " with-preview" : ""}`}>
                {files.map((file, i) => (
                  <button
                    key={file.id}
                    className={`file-card${state.selectedIds.includes(file.id) ? " selected" : ""}`}
                    style={{ animationDelay: `${i * 40}ms` }}
                    onClick={(e) => dispatch({ type: "select", id: file.id, additive: e.metaKey || e.ctrlKey })}
                    onDoubleClick={() => dispatch({ type: "togglePalette", open: true })}
                  >
                    <div className={`thumb${file.kind === "document" || file.kind === "spreadsheet" || file.kind === "archive" ? " neutral" : ""}`} style={thumbStyle(file)}>
                      {file.kind === "video" && <Icon name="play" className="icon" style={{ width: 34, height: 34 } as never} />}
                      {(file.kind === "document" || file.kind === "spreadsheet" || file.kind === "archive") && (
                        <Icon name="doc" className="icon" style={{ width: 32, height: 32, color: "oklch(55% 0.01 264)" } as never} />
                      )}
                      <span className={`ext-badge ${badgeClass(file.ext)}`}>{file.ext}</span>
                    </div>
                    <div className="file-meta">
                      <div className="name">{file.name}</div>
                      <div className="sub">
                        {formatBytes(file.sizeBytes)} · {formatRelative(file.modifiedAt)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className={`file-list${state.view === "list" ? "" : " mobile-only"}`}>
              {files.map((file) => (
                <div key={file.id} style={{ display: "flex", alignItems: "center" }}>
                  <button
                    className={`file-row${state.selectedIds.includes(file.id) ? " selected" : ""}`}
                    onClick={(e) => dispatch({ type: "select", id: file.id, additive: e.metaKey || e.ctrlKey })}
                  >
                    <div className={`thumb-sm${file.kind === "document" || file.kind === "spreadsheet" || file.kind === "archive" ? " thumb" : ""}`} style={thumbStyle(file)}>
                      {file.kind === "video" && <Icon name="play" />}
                      {(file.kind === "document" || file.kind === "spreadsheet" || file.kind === "archive") && <Icon name="doc" />}
                      <span className={`ext-badge ${badgeClass(file.ext)}`}>{file.ext}</span>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="name" style={{ fontSize: 14, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {file.name}
                      </div>
                      <div className="sub" style={{ fontSize: 11, color: "var(--on-variant)" }}>
                        {formatBytes(file.sizeBytes)} · {formatRelative(file.modifiedAt)}
                      </div>
                    </div>
                  </button>
                  <button
                    className="icon-btn"
                    aria-label="Quick actions"
                    onClick={() => {
                      dispatch({ type: "select", id: file.id });
                      dispatch({ type: "togglePalette", open: true });
                    }}
                  >
                    <Icon name="more" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {preview && <PreviewPanel file={preview} />}
      {preview && <PreviewSheet file={preview} />}

      <button className="fab" aria-label="New" onClick={() => dispatch({ type: "dialog", dialog: { kind: "new" } })}>
        <Icon name="plus" />
      </button>
      <nav className="bottom-nav">
        {(
          [
            ["home", "home", "Home"],
            ["recent", "clock", "Recent"],
            ["shared", "users", "Shared"],
            ["trash", "trash", "Trash"],
          ] as const
        ).map(([id, icon, label]) => (
          <button
            key={id}
            className={`nav-dest${state.section === id ? " active" : ""}`}
            onClick={() => dispatch({ type: "nav", section: id })}
          >
            <span className="nav-pill">
              <Icon name={icon} />
            </span>
            {label}
          </button>
        ))}
      </nav>

      {state.searchOpen && <SmartSearch />}
      {state.paletteOpen && <QuickActions />}
      {state.dialog && <Dialogs />}
      {state.toast && (
        <div className="toast">
          <span>{state.toast}</span>
          {state.undoIds && (
            <button className="toast-undo" onClick={() => dispatch({ type: "undoTrash" })}>
              Undo
            </button>
          )}
        </div>
      )}
      {state.selectedIds.length > 0 && !state.paletteOpen && !state.searchOpen && (
        <div className="selection-bar">
          <span>{state.selectedIds.length} selected</span>
          <button onClick={() => dispatch({ type: "compress", ids: state.selectedIds })}>Compress</button>
          <button
            onClick={() =>
              state.selectedIds[0] &&
              dispatch({ type: "dialog", dialog: { kind: "share", fileId: state.selectedIds[0] } })
            }
          >
            Share
          </button>
          <button onClick={() => dispatch({ type: "dialog", dialog: { kind: "move", fileIds: state.selectedIds } })}>
            Move
          </button>
          {state.section === "trash" ? (
            <button onClick={() => dispatch({ type: "restore", ids: state.selectedIds })}>Restore</button>
          ) : (
            <button onClick={() => dispatch({ type: "trash", ids: state.selectedIds })}>Delete</button>
          )}
        </div>
      )}
    </div>
  );
}

function PreviewActions({ file }: { file: DriftFile }) {
  const { dispatch } = useExplorer();
  return (
    <div className="action-bar">
      <button className="action-btn" onClick={() => dispatch({ type: "dialog", dialog: { kind: "share", fileId: file.id } })}>
        <Icon name="share" />
        Share
      </button>
      <button
        className="action-btn"
        onClick={() => {
          const blob = new Blob([file.content], { type: "text/plain" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = file.name;
          a.click();
          URL.revokeObjectURL(url);
          dispatch({ type: "toast", message: "Saved" });
        }}
      >
        <Icon name="download" />
        Save
      </button>
      <button className="action-btn" onClick={() => dispatch({ type: "dialog", dialog: { kind: "rename", fileId: file.id } })}>
        <Icon name="pencil" />
        Rename
      </button>
      <button className="action-btn" onClick={() => dispatch({ type: "dialog", dialog: { kind: "move", fileIds: [file.id] } })}>
        <Icon name="move" />
        Move
      </button>
      <button className="action-btn" onClick={() => dispatch({ type: "trash", ids: [file.id] })}>
        <Icon name="trash" />
        Delete
      </button>
    </div>
  );
}

function PreviewMeta({ file }: { file: DriftFile }) {
  const { state } = useExplorer();
  const folder = state.folders.find((f) => f.id === file.parentId);
  return (
    <div>
      <div className="detail-row">
        <span>Type</span>
        <span>{file.mimeLabel}</span>
      </div>
      <div className="detail-row">
        <span>Location</span>
        <span>{folder?.name ?? "My Files"}</span>
      </div>
      <div className="detail-row">
        <span>Modified</span>
        <span>{formatWhen(file.modifiedAt)}</span>
      </div>
      <div className="detail-row">
        <span>Created</span>
        <span>{formatLongDate(file.createdAt)}</span>
      </div>
      <div className="detail-row">
        <span>Owner</span>
        <span>{file.owner}</span>
      </div>
    </div>
  );
}

function PreviewPanel({ file }: { file: DriftFile }) {
  const { dispatch } = useExplorer();
  return (
    <aside className="preview">
      <div className="preview-head">
        File details
        <button className="icon-btn" onClick={() => dispatch({ type: "preview", id: null })} aria-label="Close">
          <Icon name="x" />
        </button>
      </div>
      <div className="preview-art" style={{ height: 180, borderRadius: 20, ...thumbStyle(file) }} />
      <div>
        <div className="preview-title">{file.name}</div>
        <div className="preview-sub">
          {formatBytes(file.sizeBytes)} · Edited {formatRelative(file.modifiedAt)}
        </div>
      </div>
      <PreviewActions file={file} />
      <PreviewMeta file={file} />
    </aside>
  );
}

function PreviewSheet({ file }: { file: DriftFile }) {
  const { dispatch } = useExplorer();
  return (
    <div className="sheet preview-sheet">
      <div className="handle" />
      <div className="preview-head">
        File details
        <button className="icon-btn" onClick={() => dispatch({ type: "preview", id: null })} aria-label="Close">
          <Icon name="x" />
        </button>
      </div>
      <div className="preview-art" style={{ height: 120, borderRadius: 20, margin: "12px 0", ...thumbStyle(file) }} />
      <div className="preview-title">{file.name}</div>
      <div className="preview-sub">
        {formatBytes(file.sizeBytes)} · {formatRelative(file.modifiedAt)}
      </div>
      <PreviewActions file={file} />
      <PreviewMeta file={file} />
    </div>
  );
}

function SmartSearch() {
  const { state, dispatch } = useExplorer();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  const query = state.searchQuery;
  const parsed = parseQuery(query);
  const tokens = queryTokens(parsed);
  const hits = searchFiles(state.files, query);

  return (
    <>
      <div className="scrim" onClick={() => dispatch({ type: "toggleSearch", open: false })} />
      <div className="overlay-card" role="dialog" aria-label="Smart search">
        <div className="smart-input">
          <Icon name="sparkle" className="icon sparkle" />
          <input
            ref={inputRef}
            value={query}
            placeholder="PDFs I edited last week about taxes"
            onChange={(e) => dispatch({ type: "setSearch", query: e.target.value })}
          />
          <button className="icon-btn" onClick={() => dispatch({ type: "toggleSearch", open: false })} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="smart-kicker">
          <Icon name="sparkle" className="icon sparkle" style={{ width: 16, height: 16 } as never} />
          <strong>Smart Search</strong>
          — understands dates, topics and file types, not just filenames
        </div>
        {tokens.length > 0 && (
          <div className="chip-row">
            {tokens.map((token) => (
              <span key={`${token.kind}-${token.label}`} className={`chip understood ${token.kind}`}>
                {token.label}
              </span>
            ))}
          </div>
        )}
        <div className="chip-row">
          {SUGGESTED_CHIPS.map((chip) => (
            <button key={chip} className={`chip${query === chip ? " active" : ""}`} onClick={() => dispatch({ type: "setSearch", query: chip })}>
              {chip}
            </button>
          ))}
        </div>
        <div>
          <div className="section-head">BEST MATCHES</div>
          {hits.length === 0 && <div className="empty">No files matched that query.</div>}
          {hits.map((hit) => (
            <button
              key={hit.file.id}
              className="result-row"
              onClick={() => {
                dispatch({ type: "toggleSearch", open: false });
                dispatch({ type: "select", id: hit.file.id });
                dispatch({ type: "openFolder", id: hit.file.parentId });
              }}
            >
              <div className={`result-icon ${badgeClass(hit.file.ext)}`}>
                <Icon name="doc" />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="name" style={{ fontWeight: 700, fontSize: 14 }}>
                  {hit.file.name}
                </div>
                <div className="reason">{hit.reasons.join(" · ")}</div>
              </div>
              <div style={{ fontSize: 12, color: "var(--on-variant)" }}>{formatRelative(hit.file.modifiedAt)}</div>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

type PaletteItem = { id: string; kind: "action" | "file"; label: string; icon: string; hint?: string; run: () => void };

function QuickActions() {
  const { state, dispatch } = useExplorer();
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const q = state.paletteQuery.toLowerCase();
  const ids = state.selectedIds.length ? state.selectedIds : state.previewId ? [state.previewId] : [];

  const items = useMemo(() => {
    const actions: PaletteItem[] = [
      {
        id: "compress",
        kind: "action",
        label: "Compress selected files",
        icon: "zip",
        hint: `${modKey()}⇧C`,
        run: () => dispatch({ type: "compress", ids }),
      },
      {
        id: "share",
        kind: "action",
        label: "Share via link",
        icon: "share",
        hint: `${modKey()}⇧S`,
        run: () => ids[0] && dispatch({ type: "dialog", dialog: { kind: "share", fileId: ids[0] } }),
      },
      {
        id: "rename",
        kind: "action",
        label: "Rename",
        icon: "pencil",
        hint: `${modKey()}R`,
        run: () => ids[0] && dispatch({ type: "dialog", dialog: { kind: "rename", fileId: ids[0] } }),
      },
      {
        id: "move",
        kind: "action",
        label: "Move",
        icon: "move",
        hint: `${modKey()}M`,
        run: () => ids.length && dispatch({ type: "dialog", dialog: { kind: "move", fileIds: ids } }),
      },
      {
        id: "delete",
        kind: "action",
        label: "Delete",
        icon: "trash",
        hint: "Del",
        run: () => ids.length && dispatch({ type: "trash", ids }),
      },
    ].filter((a) => a.label.toLowerCase().includes(q) || a.id.includes(q));

    const files = state.files
      .filter((f) => !f.trashed && (f.name.toLowerCase().includes(q) || f.tags.some((t) => t.includes(q))))
      .slice(0, 5)
      .map((f) => ({
        id: f.id,
        kind: "file" as const,
        label: f.name,
        icon: f.ext === "ZIP" ? "zip" : "doc",
        hint: formatRelative(f.modifiedAt),
        run: () => {
          dispatch({ type: "togglePalette", open: false });
          dispatch({ type: "select", id: f.id });
        },
      }));

    return [...actions, ...files];
  }, [dispatch, ids, q, state.files]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setActive(0);
  }, [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((i) => Math.min(items.length - 1, i + 1));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
      }
      if (e.key === "Enter") {
        e.preventDefault();
        items[active]?.run();
        dispatch({ type: "togglePalette", open: false });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, dispatch, items]);

  const actions = items.filter((i) => i.kind === "action");
  const files = items.filter((i) => i.kind === "file");

  return (
    <>
      <div className="scrim" onClick={() => dispatch({ type: "togglePalette", open: false })} />
      <div className="overlay-card palette" role="dialog" aria-label="Quick actions">
        <div className="palette-search">
          <Icon name="search" />
          <input
            ref={inputRef}
            value={state.paletteQuery}
            placeholder="compress, share, rename…"
            onChange={(e) => dispatch({ type: "setPalette", query: e.target.value })}
          />
          <span className="kbd">esc</span>
        </div>
        <div style={{ padding: "6px 0 14px" }}>
          {actions.length > 0 && <div className="section-label">Actions</div>}
          {actions.map((item) => {
            const index = items.indexOf(item);
            return (
              <button
                key={item.id}
                className={`cmd-row${index === active ? " active" : ""}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => {
                  item.run();
                  dispatch({ type: "togglePalette", open: false });
                }}
              >
                <Icon name={item.icon} />
                <span style={{ flex: 1, fontSize: 14, fontWeight: 500 }}>{item.label}</span>
                {item.hint && <span className="kbd">{item.hint}</span>}
              </button>
            );
          })}
          {files.length > 0 && (
            <div className="section-label">
              Files matching "{state.paletteQuery || "…"}"
            </div>
          )}
          {files.map((item) => {
            const index = items.indexOf(item);
            return (
              <button
                key={item.id}
                className={`cmd-row${index === active ? " active" : ""}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => item.run()}
              >
                <Icon name={item.icon} />
                <span style={{ flex: 1, fontSize: 14, fontWeight: 500 }}>{item.label}</span>
                <span style={{ fontSize: 12, color: "var(--on-variant)" }}>{item.hint}</span>
              </button>
            );
          })}
        </div>
        <div className="palette-foot">
          <span>
            <span className="kbd">↑↓</span> navigate
          </span>
          <span>
            <span className="kbd">↵</span> select
          </span>
          <span>
            <span className="kbd">esc</span> close
          </span>
        </div>
      </div>
    </>
  );
}

function Dialogs() {
  const { state, dispatch } = useExplorer();
  const dialog = state.dialog;
  const [name, setName] = useState("");
  const [folder, setFolder] = useState(state.folderId);
  const [isFolder, setIsFolder] = useState(false);

  useEffect(() => {
    if (dialog?.kind === "rename") {
      const file = state.files.find((f) => f.id === dialog.fileId);
      setName(file?.name ?? "");
    }
    if (dialog?.kind === "new") {
      setName("");
      setIsFolder(false);
    }
    if (dialog?.kind === "move") setFolder(state.folderId);
  }, [dialog, state.files, state.folderId]);

  if (!dialog) return null;

  return (
    <>
      <div className="scrim" onClick={() => dispatch({ type: "dialog", dialog: null })} />
      <div className="dialog">
        {dialog.kind === "rename" && (
          <>
            <h2>Rename</h2>
            <input value={name} onChange={(e) => setName(e.target.value)} />
            <div className="dialog-actions">
              <button className="ghost" onClick={() => dispatch({ type: "dialog", dialog: null })}>
                Cancel
              </button>
              <button className="primary" onClick={() => dispatch({ type: "rename", id: dialog.fileId, name })}>
                Save
              </button>
            </div>
          </>
        )}
        {dialog.kind === "move" && (
          <>
            <h2>Move to</h2>
            <select value={folder} onChange={(e) => setFolder(e.target.value)}>
              {state.folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <div className="dialog-actions">
              <button className="ghost" onClick={() => dispatch({ type: "dialog", dialog: null })}>
                Cancel
              </button>
              <button className="primary" onClick={() => dispatch({ type: "move", ids: dialog.fileIds, parentId: folder })}>
                Move
              </button>
            </div>
          </>
        )}
        {dialog.kind === "share" && (
          <>
            <h2>Share via link</h2>
            <p style={{ color: "var(--on-variant)", fontSize: 14 }}>
              Anyone with the link can view this file. Sharing also marks it under Shared with me.
            </p>
            <input readOnly value={`https://drift.app/s/${dialog.fileId}`} />
            <div className="dialog-actions">
              <button className="ghost" onClick={() => dispatch({ type: "dialog", dialog: null })}>
                Cancel
              </button>
              <button
                className="primary"
                onClick={async () => {
                  await navigator.clipboard?.writeText(`https://drift.app/s/${dialog.fileId}`).catch(() => undefined);
                  dispatch({ type: "share", id: dialog.fileId });
                }}
              >
                Copy link
              </button>
            </div>
          </>
        )}
        {dialog.kind === "new" && (
          <>
            <h2>New</h2>
            <label style={{ fontSize: 13, fontWeight: 700 }}>
              <input type="checkbox" checked={isFolder} onChange={(e) => setIsFolder(e.target.checked)} /> Folder
            </label>
            <input value={name} placeholder={isFolder ? "Folder name" : "notes.txt"} onChange={(e) => setName(e.target.value)} />
            <div className="dialog-actions">
              <button className="ghost" onClick={() => dispatch({ type: "dialog", dialog: null })}>
                Cancel
              </button>
              <button
                className="primary"
                onClick={() => name.trim() && dispatch({ type: "create", name: name.trim(), isFolder })}
              >
                Create
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}

export default function App() {
  return (
    <ExplorerProvider>
      <AppShell />
    </ExplorerProvider>
  );
}
