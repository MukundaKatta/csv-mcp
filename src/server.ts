#!/usr/bin/env node
/**
 * csv MCP server. Two tools: `parse` and `stringify`.
 *
 * RFC 4180 with a couple of pragmatic extensions: configurable delimiter
 * (default `,`), CRLF or LF line endings, double-quote escaping (`""`),
 * optional header row.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

const VERSION = '0.1.0';

export interface ParseOpts {
  delimiter?: string;
  header?: boolean;
}

export type Row = string[];
export type ObjRow = Record<string, string>;

/**
 * Parse `text` as CSV. Returns either an array of arrays (no header) or an
 * array of objects keyed by the header row. Handles double-quote escapes,
 * embedded commas, and CRLF / LF endings.
 */
export function parseCsv(text: string, opts: ParseOpts = {}): Row[] | ObjRow[] {
  const delim = opts.delimiter ?? ',';
  if (delim.length !== 1) throw new Error('delimiter must be a single character');
  const rows: Row[] = [];
  let field = '';
  let row: Row = [];
  let i = 0;
  let inQuotes = false;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (i + 1 < n && text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      i++;
      continue;
    }
    if (c === delim) {
      row.push(field);
      field = '';
      i++;
      continue;
    }
    if (c === '\r') {
      // Treat \r\n as a single line break; bare \r as line break too.
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
      if (i < n && text[i] === '\n') i++;
      continue;
    }
    if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
      continue;
    }
    field += c;
    i++;
  }
  // Flush trailing field/row (no terminal newline).
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (!opts.header) return rows;
  if (rows.length === 0) return [];
  const headers = rows[0];
  return rows.slice(1).map((r) => {
    const o: ObjRow = {};
    for (let j = 0; j < headers.length; j++) o[headers[j]] = r[j] ?? '';
    return o;
  });
}

export interface StringifyOpts {
  delimiter?: string;
  eol?: string;
  header?: string[];
}

/**
 * Stringify `rows` as CSV. `rows` may be arrays-of-arrays or arrays-of-objects.
 * If `header` is provided (or rows are objects), a header row is emitted.
 */
export function stringifyCsv(rows: (Row | ObjRow)[], opts: StringifyOpts = {}): string {
  const delim = opts.delimiter ?? ',';
  const eol = opts.eol ?? '\n';
  if (rows.length === 0) return '';

  let headers: string[] | undefined = opts.header;
  if (!headers && !Array.isArray(rows[0])) {
    headers = Object.keys(rows[0] as ObjRow);
  }

  const escape = (v: unknown): string => {
    const s = String(v ?? '');
    if (s.includes('"') || s.includes(delim) || s.includes('\n') || s.includes('\r')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const out: string[] = [];
  if (headers) out.push(headers.map(escape).join(delim));
  for (const r of rows) {
    if (Array.isArray(r)) {
      out.push(r.map(escape).join(delim));
    } else {
      const obj = r as ObjRow;
      const cols = headers ?? Object.keys(obj);
      out.push(cols.map((k) => escape(obj[k])).join(delim));
    }
  }
  return out.join(eol);
}

const server = new Server({ name: 'csv', version: VERSION }, { capabilities: { tools: {} } });

const TOOLS = [
  {
    name: 'parse',
    description:
      'Parse CSV text into rows. If `header: true`, returns an array of objects keyed by the header row; otherwise an array of arrays.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'CSV source text.' },
        delimiter: { type: 'string', default: ',', description: 'Field delimiter (single char).' },
        header: { type: 'boolean', default: false, description: 'First row is a header row.' },
      },
      required: ['text'],
    },
  },
  {
    name: 'stringify',
    description:
      'Serialize rows to CSV. Accepts arrays-of-arrays or arrays-of-objects. Quotes fields containing delimiter/quote/newline.',
    inputSchema: {
      type: 'object',
      properties: {
        rows: { type: 'array', description: 'Rows: array of arrays or array of objects.' },
        delimiter: { type: 'string', default: ',' },
        eol: { type: 'string', default: '\n' },
        header: { type: 'array', items: { type: 'string' }, description: 'Column order for object rows.' },
      },
      required: ['rows'],
    },
  },
] as const;

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;
  try {
    if (name === 'parse') {
      const a = args as unknown as { text: string; delimiter?: string; header?: boolean };
      return jsonResult({ rows: parseCsv(a.text, { delimiter: a.delimiter, header: a.header }) });
    }
    if (name === 'stringify') {
      const a = args as unknown as {
        rows: (Row | ObjRow)[];
        delimiter?: string;
        eol?: string;
        header?: string[];
      };
      return textResult(stringifyCsv(a.rows, { delimiter: a.delimiter, eol: a.eol, header: a.header }));
    }
    return errorResult('unknown tool: ' + name);
  } catch (err) {
    return errorResult('csv tool failed: ' + (err as Error).message);
  }
});

function jsonResult(value: unknown) {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] };
}
function textResult(text: string) {
  return { content: [{ type: 'text', text }] };
}
function errorResult(message: string) {
  return { isError: true, content: [{ type: 'text', text: message }] };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write(`csv MCP server v${VERSION} ready on stdio\n`);
}
