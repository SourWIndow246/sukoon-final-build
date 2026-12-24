/** @jest-environment node */
// One thing has one name. Each screen keeps its own words, so this reads every say(lang, English, Hindi,
// Hinglish) in the app: the same English must be the same Hindi and Hinglish wherever it stands, and a
// whole sentence that is the same in Hindi must be the same in English.

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const ROOT = join(__dirname, '../..');

/** The same English on purpose for two things that Hindi says differently. */
const TWO_THINGS = [
  'Parent of {}', // one line about somebody's children, and one about whose parent a new person will be
  'Remove {}', // a person, and a word in a list
  '{} {}', // a name or a number, with nothing of ours in it
];

type Line = { at: string; words: [string, string, string] };

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    return entry.isDirectory() ? sources(path) : /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** The text of a plain string, with {} where something is put in. Null for anything else. */
function textOf(node: ts.Expression): string | null {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (!ts.isTemplateExpression(node)) return null;
  return node.head.text + node.templateSpans.map((span) => `{}${span.literal.text}`).join('');
}

function linesIn(path: string): Line[] {
  const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: Line[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && /^(say|pick)$/.test(node.expression.getText(file)) && node.arguments.length === 4) {
      const words = node.arguments.slice(1).map(textOf);
      const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
      if (words.every((text) => text !== null)) found.push({ at: `${relative(ROOT, path)}:${line}`, words: words as Line['words'] });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

const lines = [...sources(join(ROOT, 'src')), ...sources(join(ROOT, 'app'))].flatMap(linesIn);

/** The lines that share one language's words and differ in another. */
function differing(language: 0 | 1, only: (text: string) => boolean): string[] {
  const groups = new Map<string, Line[]>();
  for (const line of lines) groups.set(line.words[language], [...(groups.get(line.words[language]) ?? []), line]);
  return [...groups]
    .filter(([text, group]) => only(text) && new Set(group.map(({ words }) => words.join('|'))).size > 1)
    .map(([, group]) => group.map(({ at, words }) => `${at} ${words.join(' | ')}`).join('\n'));
}

it('finds the words of the app', () => {
  expect(lines.length).toBeGreaterThan(500);
});

it('the same English is the same Hindi and Hinglish on every screen', () => {
  expect(differing(0, (text) => !TWO_THINGS.includes(text))).toEqual([]);
});

it('the same Hindi sentence is the same English sentence on every screen', () => {
  expect(differing(1, (text) => /[।?]$/.test(text))).toEqual([]);
});
