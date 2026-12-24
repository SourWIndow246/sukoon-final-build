// A pretend phone storage for the report PDFs, standing in for expo-file-system. A test file
// connects it with
//   jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
// and the test then reads and changes the same state through the exports below. This file imports
// nothing from the app, so that mock factory cannot loop back into itself.

/** Files that exist right now, by URI. Includes files that Sukoon did not make. */
export const files = new Set<string>();
/** URIs that exist but cannot be deleted (a locked or read-only file). */
export const stuck = new Set<string>();
/** Every URI the app deleted, in order. */
export const deleted: string[] = [];
/** Every URI the app asked about, in order, whether or not it existed. */
export const touched: string[] = [];
/** What is in a file, as the app wrote it (base64 or text), for files the app reads or writes. */
export const contents = new Map<string, string>();
/** When a file was last written, in milliseconds, for files whose age matters. */
export const modified = new Map<string, number>();
/** URIs that cannot be written (a full disk). */
export const unwritable = new Set<string>();

let counter = 0;

/** Clear the pretend storage between tests. */
export function resetFiles(): void {
  files.clear();
  stuck.clear();
  deleted.length = 0;
  touched.length = 0;
  directories.clear();
  contents.clear();
  modified.clear();
  unwritable.clear();
  copied.length = 0;
  uncopyable.clear();
  unlistable.clear();
  counter = 0;
}

/** What expo-print does: write a new PDF into the print cache and say where it is. */
export function makeReportFile(): { uri: string; numberOfPages: number } {
  const uri = `file:///cache/Print/report-${++counter}.pdf`;
  files.add(uri);
  return { uri, numberOfPages: 1 };
}

/** Directories that were created, by URI. */
export const directories = new Set<string>();
/** Every copy the app made, as [from, to], in order. */
export const copied: Array<[string, string]> = [];
/** Source URIs that cannot be copied (the picker's cache file is gone, the disk is full). */
export const uncopyable = new Set<string>();
/** Directories whose contents cannot be listed. */
export const unlistable = new Set<string>();

/** Parts joined the way expo-file-system joins them: with one slash between. */
function joinUri(parts: (string | { uri: string })[]): string {
  return parts
    .map((part) => (typeof part === 'string' ? part : part.uri))
    .map((part, index) => (index === 0 ? part.replace(/\/+$/, '') : part.replace(/^\/+|\/+$/g, '')))
    .join('/');
}

/** The part of expo-file-system's `File` that the app uses. */
class FakeFile {
  readonly uri: string;

  constructor(...parts: (string | { uri: string })[]) {
    this.uri = joinUri(parts);
    touched.push(this.uri);
  }

  get exists(): boolean {
    return files.has(this.uri);
  }

  /** Milliseconds since 1970, or null when it is not known or there is no such file. */
  get modificationTime(): number | null {
    return files.has(this.uri) ? (modified.get(this.uri) ?? null) : null;
  }

  /** The last part of the URI, as expo-file-system gives it. */
  get name(): string {
    return this.uri.slice(this.uri.lastIndexOf('/') + 1);
  }

  async copy(destination: FakeFile): Promise<void> {
    if (!files.has(this.uri) || uncopyable.has(this.uri)) throw new Error(`copy: cannot read ${this.uri}`);
    files.add(destination.uri);
    if (contents.has(this.uri)) contents.set(destination.uri, contents.get(this.uri) as string);
    copied.push([this.uri, destination.uri]);
  }

  async text(): Promise<string> {
    if (!files.has(this.uri)) throw new Error(`text: ${this.uri} does not exist`);
    return contents.get(this.uri) ?? '';
  }

  async base64(): Promise<string> {
    if (!files.has(this.uri)) throw new Error(`base64: ${this.uri} does not exist`);
    return contents.get(this.uri) ?? '';
  }

  async write(content: string): Promise<void> {
    if (unwritable.has(this.uri)) throw new Error(`write: cannot write ${this.uri}`);
    files.add(this.uri);
    contents.set(this.uri, content);
  }

  delete(): void {
    if (!files.has(this.uri)) throw new Error(`delete: ${this.uri} does not exist`);
    if (stuck.has(this.uri)) throw new Error(`delete: ${this.uri} is locked`);
    files.delete(this.uri);
    contents.delete(this.uri);
    deleted.push(this.uri);
  }
}

/** The part of expo-file-system's `Directory` that the app uses. */
class FakeDirectory {
  readonly uri: string;

  constructor(...parts: (string | { uri: string })[]) {
    this.uri = joinUri(parts);
  }

  create(): void {
    directories.add(this.uri);
  }

  /** There when it was created, or when a file is inside it. */
  get exists(): boolean {
    const prefix = `${this.uri}/`;
    return directories.has(this.uri) || [...files].some((uri) => uri.startsWith(prefix));
  }

  /** Delete it and everything inside. A locked file inside stops it, as on a phone. */
  delete(): void {
    const prefix = `${this.uri}/`;
    const inside = [...files].filter((uri) => uri.startsWith(prefix));
    const locked = inside.find((uri) => stuck.has(uri));
    if (locked) throw new Error(`delete: ${locked} is locked`);
    for (const uri of inside) {
      files.delete(uri);
      contents.delete(uri);
      deleted.push(uri);
    }
    for (const uri of [...directories]) if (uri === this.uri || uri.startsWith(prefix)) directories.delete(uri);
  }

  /** What is directly inside: the files and the directories one level down, as expo-file-system lists them. */
  list(): Array<FakeFile | FakeDirectory> {
    if (unlistable.has(this.uri)) throw new Error(`list: cannot read ${this.uri}`);
    const prefix = `${this.uri}/`;
    const direct = (uri: string) => uri.startsWith(prefix) && !uri.slice(prefix.length).includes('/');
    // A directory shows when it was created, or when a file somewhere inside it exists.
    const implied = [...files]
      .filter((uri) => uri.startsWith(prefix) && uri.slice(prefix.length).includes('/'))
      .map((uri) => prefix + uri.slice(prefix.length).split('/')[0]);
    return [
      ...[...files].filter(direct).map((uri) => new FakeFile(uri)),
      ...[...new Set([...directories].filter(direct).concat(implied))].map((uri) => new FakeDirectory(uri)),
    ];
  }
}

export const fileSystemMock = {
  File: FakeFile,
  Directory: FakeDirectory,
  Paths: { document: new FakeDirectory('file:///data/document'), cache: new FakeDirectory('file:///cache') },
};
