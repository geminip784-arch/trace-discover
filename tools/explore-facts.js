// tools/explore-facts.js — reads the approved facts of Explore, docs/explore-facts-<country>.md,
// for the tests and the contact sheets. Never shipped.

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS = fileURLToPath(new URL('../docs', import.meta.url));
const heading = (part) => part.split('\n')[0].replace(/\s*\(.*$/, '').trim();

// A document's text -> { id: 'pk', regions: [{ name, landmarks: [{ id, name, lines: [{ id, text }] }] }] }.
// What stands after "Kept for later" or "Rejected claims" is not in the app, so it is not read.
export function parseFacts(text) {
  const regions = text.split(/^(?:\*\*Kept for later|## Rejected claims)/m)[0].split(/^## /m).slice(1).map((part) => ({
    name: heading(part),
    landmarks: part.split(/^### /m).slice(1).map((l) => {
      const lines = [...l.matchAll(/^\| ([a-z]{2}-[a-z0-9]+-\d) \| (.*?) \| /gm)].map((m) => ({ id: m[1], text: m[2] }));
      return { id: lines[0]?.id.replace(/-\d$/, ''), name: heading(l), lines };
    }),
  }));
  return { id: regions[0]?.landmarks[0]?.id?.slice(0, 2), regions };
}

// Every country's document, by file name.
export const factsDocs = (dir = DOCS) => readdirSync(dir).filter((f) => /^explore-facts-.*\.md$/.test(f)).sort()
  .map((f) => ({ file: f, ...parseFacts(readFileSync(path.join(dir, f), 'utf8')) }));
