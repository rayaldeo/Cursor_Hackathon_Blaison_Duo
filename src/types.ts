export type FileKind = "image" | "video" | "document" | "spreadsheet" | "archive" | "design";
export type ViewMode = "grid" | "list";
export type Section = "home" | "recent" | "shared" | "starred" | "trash";
export type SortKey = "modified" | "name" | "size";

export type DriftFile = {
  id: string;
  name: string;
  ext: string;
  kind: FileKind;
  mimeLabel: string;
  sizeBytes: number;
  createdAt: string;
  modifiedAt: string;
  parentId: string;
  owner: string;
  starred: boolean;
  shared: boolean;
  trashed: boolean;
  hue: number;
  tags: string[];
  content: string;
};

export type DriftFolder = {
  id: string;
  name: string;
  parentId: string | null;
};

export type ParsedQuery = {
  raw: string;
  types: string[];
  dateFrom: Date | null;
  dateTo: Date | null;
  dateLabel: string | null;
  topics: string[];
  largeOnly: boolean;
  sharedOnly: boolean;
  starredOnly: boolean;
};

export type SearchHit = {
  file: DriftFile;
  score: number;
  reasons: string[];
};
