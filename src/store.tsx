import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from "react";
import { FILES, FOLDERS, START_FOLDER } from "./data";
import type { DriftFile, DriftFolder, Section, SortKey, ViewMode } from "./types";

type Dialog =
  | { kind: "rename"; fileId: string }
  | { kind: "move"; fileIds: string[] }
  | { kind: "new" }
  | { kind: "share"; fileId: string }
  | null;

type State = {
  files: DriftFile[];
  folders: DriftFolder[];
  section: Section;
  folderId: string;
  selectedIds: string[];
  previewId: string | null;
  view: ViewMode;
  sort: SortKey;
  searchOpen: boolean;
  searchQuery: string;
  paletteOpen: boolean;
  paletteQuery: string;
  dialog: Dialog;
  toast: string | null;
  undoIds: string[] | null;
};

type Action =
  | { type: "nav"; section: Section }
  | { type: "openFolder"; id: string }
  | { type: "select"; id: string; additive?: boolean }
  | { type: "preview"; id: string | null }
  | { type: "setView"; view: ViewMode }
  | { type: "setSort"; sort: SortKey }
  | { type: "toggleSearch"; open?: boolean }
  | { type: "setSearch"; query: string }
  | { type: "togglePalette"; open?: boolean }
  | { type: "setPalette"; query: string }
  | { type: "dialog"; dialog: Dialog }
  | { type: "toast"; message: string | null }
  | { type: "rename"; id: string; name: string }
  | { type: "move"; ids: string[]; parentId: string }
  | { type: "trash"; ids: string[] }
  | { type: "restore"; ids: string[] }
  | { type: "star"; id: string }
  | { type: "share"; id: string }
  | { type: "compress"; ids: string[] }
  | { type: "create"; name: string; isFolder: boolean }
  | { type: "undoTrash" };

const initial: State = {
  files: FILES,
  folders: FOLDERS,
  section: "home",
  folderId: START_FOLDER,
  selectedIds: [],
  previewId: null,
  view: "grid",
  sort: "modified",
  searchOpen: false,
  searchQuery: "",
  paletteOpen: false,
  paletteQuery: "",
  dialog: null,
  toast: null,
  undoIds: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "nav":
      return {
        ...state,
        section: action.section,
        previewId: null,
        selectedIds: [],
        folderId: action.section === "home" ? state.folderId : state.folderId,
      };
    case "openFolder":
      return { ...state, folderId: action.id, section: "home", previewId: null, selectedIds: [] };
    case "select": {
      const selectedIds = action.additive
        ? state.selectedIds.includes(action.id)
          ? state.selectedIds.filter((id) => id !== action.id)
          : [...state.selectedIds, action.id]
        : [action.id];
      return { ...state, selectedIds, previewId: action.id };
    }
    case "preview":
      return { ...state, previewId: action.id, selectedIds: action.id ? [action.id] : [] };
    case "setView":
      return { ...state, view: action.view };
    case "setSort":
      return { ...state, sort: action.sort };
    case "toggleSearch":
      return {
        ...state,
        searchOpen: action.open ?? !state.searchOpen,
        paletteOpen: false,
      };
    case "setSearch":
      return { ...state, searchQuery: action.query, searchOpen: true };
    case "togglePalette":
      return {
        ...state,
        paletteOpen: action.open ?? !state.paletteOpen,
        searchOpen: false,
      };
    case "setPalette":
      return { ...state, paletteQuery: action.query };
    case "dialog":
      return { ...state, dialog: action.dialog };
    case "toast":
      return { ...state, toast: action.message, undoIds: action.message ? state.undoIds : null };
    case "rename":
      return {
        ...state,
        files: state.files.map((file) =>
          file.id === action.id
            ? {
                ...file,
                name: action.name,
                ext: action.name.includes(".") ? action.name.split(".").pop()!.toUpperCase() : file.ext,
                modifiedAt: new Date().toISOString(),
              }
            : file,
        ),
        dialog: null,
        toast: "Renamed",
      };
    case "move":
      return {
        ...state,
        files: state.files.map((file) =>
          action.ids.includes(file.id)
            ? { ...file, parentId: action.parentId, modifiedAt: new Date().toISOString() }
            : file,
        ),
        dialog: null,
        toast: action.ids.length > 1 ? `Moved ${action.ids.length} files` : "Moved",
      };
    case "trash":
      return {
        ...state,
        files: state.files.map((file) =>
          action.ids.includes(file.id) ? { ...file, trashed: true, starred: false } : file,
        ),
        previewId: null,
        selectedIds: [],
        paletteOpen: false,
        dialog: null,
        undoIds: action.ids,
        toast: action.ids.length > 1 ? `Moved ${action.ids.length} items to trash` : "Moved to trash",
      };
    case "restore":
      return {
        ...state,
        files: state.files.map((file) =>
          action.ids.includes(file.id) ? { ...file, trashed: false } : file,
        ),
        toast: "Restored",
        undoIds: null,
      };
    case "undoTrash":
      if (!state.undoIds) return state;
      return {
        ...state,
        files: state.files.map((file) =>
          state.undoIds!.includes(file.id) ? { ...file, trashed: false } : file,
        ),
        toast: "Restored",
        undoIds: null,
      };
    case "star":
      return {
        ...state,
        files: state.files.map((file) =>
          file.id === action.id ? { ...file, starred: !file.starred } : file,
        ),
      };
    case "share":
      return {
        ...state,
        files: state.files.map((file) =>
          file.id === action.id ? { ...file, shared: true } : file,
        ),
        dialog: null,
        toast: "Share link copied",
      };
    case "compress": {
      const targets = state.files.filter((file) => action.ids.includes(file.id));
      if (!targets.length) return { ...state, toast: "Select files to compress" };
      const zip: DriftFile = {
        id: `zip-${Date.now()}`,
        name: targets.length === 1 ? `${targets[0].name.replace(/\.[^.]+$/, "")}.zip` : "selection.zip",
        ext: "ZIP",
        kind: "archive",
        mimeLabel: "ZIP archive",
        sizeBytes: targets.reduce((sum, file) => sum + file.sizeBytes, 0),
        createdAt: new Date().toISOString(),
        modifiedAt: new Date().toISOString(),
        parentId: state.folderId,
        owner: "You",
        starred: false,
        shared: false,
        trashed: false,
        hue: 70,
        tags: ["compress", "archive"],
        content: `Compressed archive of ${targets.map((t) => t.name).join(", ")}`,
      };
      return { ...state, files: [zip, ...state.files], toast: `Compressed ${targets.length} file${targets.length > 1 ? "s" : ""}`, paletteOpen: false };
    }
    case "create": {
      if (action.isFolder) {
        const folder: DriftFolder = {
          id: `folder-${Date.now()}`,
          name: action.name,
          parentId: state.folderId,
        };
        return { ...state, folders: [...state.folders, folder], dialog: null, toast: "Folder created" };
      }
      const ext = action.name.includes(".") ? action.name.split(".").pop()!.toUpperCase() : "TXT";
      const file: DriftFile = {
        id: `file-${Date.now()}`,
        name: action.name,
        ext,
        kind: "document",
        mimeLabel: `${ext} file`,
        sizeBytes: 0,
        createdAt: new Date().toISOString(),
        modifiedAt: new Date().toISOString(),
        parentId: state.folderId,
        owner: "You",
        starred: false,
        shared: false,
        trashed: false,
        hue: 264,
        tags: [],
        content: "",
      };
      return { ...state, files: [file, ...state.files], dialog: null, toast: "File created" };
    }
    default:
      return state;
  }
}

const Ctx = createContext<{ state: State; dispatch: Dispatch<Action> } | null>(null);

export function ExplorerProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useExplorer() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useExplorer must be used within ExplorerProvider");
  return ctx;
}

export function folderPath(folders: DriftFolder[], id: string): DriftFolder[] {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const path: DriftFolder[] = [];
  let cur: DriftFolder | undefined = byId.get(id);
  while (cur) {
    path.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return path;
}

export function childFolders(folders: DriftFolder[], parentId: string): DriftFolder[] {
  return folders.filter((f) => f.parentId === parentId);
}

export function countItems(files: DriftFile[], folders: DriftFolder[], folderId: string): number {
  return (
    folders.filter((f) => f.parentId === folderId).length +
    files.filter((f) => f.parentId === folderId && !f.trashed).length
  );
}
