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

let counter = 0;

/** Clear the pretend storage between tests. */
export function resetFiles(): void {
  files.clear();
  stuck.clear();
  deleted.length = 0;
  touched.length = 0;
  counter = 0;
}

/** What expo-print does: write a new PDF into the print cache and say where it is. */
export function makeReportFile(): { uri: string; numberOfPages: number } {
  const uri = `file:///cache/Print/report-${++counter}.pdf`;
  files.add(uri);
  return { uri, numberOfPages: 1 };
}

/** The part of expo-file-system's `File` that the app uses. */
class FakeFile {
  readonly uri: string;

  constructor(uri: string) {
    this.uri = uri;
    touched.push(uri);
  }

  get exists(): boolean {
    return files.has(this.uri);
  }

  delete(): void {
    if (!files.has(this.uri)) throw new Error(`delete: ${this.uri} does not exist`);
    if (stuck.has(this.uri)) throw new Error(`delete: ${this.uri} is locked`);
    files.delete(this.uri);
    deleted.push(this.uri);
  }
}

export const fileSystemMock = { File: FakeFile };
