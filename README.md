# csv-mcp

[![npm](https://img.shields.io/npm/v/@mukundakatta/csv-mcp.svg)](https://www.npmjs.com/package/@mukundakatta/csv-mcp)
[![mcp](https://img.shields.io/badge/protocol-MCP-blue.svg)](https://modelcontextprotocol.io)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

MCP server: parse and serialize CSV. RFC 4180 with pragmatic flexibility —
configurable delimiter, CRLF or LF endings, double-quote escaping, optional
header row that emits objects.

## Tools

### `parse`

```json
{ "text": "name,age\nMukunda,30\nAlex,25", "header": true }
```

→ `{ "rows": [ { "name": "Mukunda", "age": "30" }, { "name": "Alex", "age": "25" } ] }`

Without `header`, returns an array of arrays. Custom delimiter via `delimiter: ";"`.

### `stringify`

```json
{ "rows": [ { "name": "x", "age": "1" }, { "name": "y", "age": "2" } ] }
```

→

```
name,age
x,1
y,2
```

Object rows auto-emit a header. Pass `header: ["col1","col2"]` to fix column order.

## Configure

```json
{ "mcpServers": { "csv": { "command": "npx", "args": ["-y", "@mukundakatta/csv-mcp"] } } }
```

## License

MIT.
