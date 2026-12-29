import ReactMarkdown from "react-markdown";
import type { ReactNode } from "react";

function cells(line: string) {
  return line
    .trim()
    .replace(/^\||(?<!\\)\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());
}

// Keep fenced examples and ordinary prose in the normal Markdown renderer.
export function ChatMarkdown({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  const md = (value: string) => (
    <ReactMarkdown components={{ img: () => null }}>{value}</ReactMarkdown>
  );
  let start = 0,
    fence = "";
  for (let i = 0; i < lines.length - 1; i++) {
    const line = lines[i]!;
    const marker = line.trim().match(/^(`{3,}|~{3,})/)?.[0];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker.startsWith(fence)) fence = "";
      continue;
    }
    if (fence || !line.includes("|")) continue;
    const headers = cells(line),
      rule = cells(lines[i + 1]!);
    if (
      headers.length < 2 ||
      rule.length !== headers.length ||
      !rule.every((x) => /^:?-{1,}:?$/.test(x))
    )
      continue;
    if (start < i) blocks.push(<div key={start}>{md(lines.slice(start, i).join("\n"))}</div>);
    const rows: string[][] = [];
    let end = i + 2;
    while (lines[end]?.includes("|")) rows.push(cells(lines[end++]!));
    blocks.push(
      <div
        key={i}
        tabIndex={0}
        role="region"
        aria-label="Analysis table"
        className="my-3 max-w-full overflow-x-auto rounded-md border"
      >
        <table className="w-full text-left text-xs">
          <thead className="bg-muted">
            <tr>
              {headers.map((value, j) => (
                <th key={j} scope="col" className="min-w-28 p-2">
                  {md(value)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, k) => (
              <tr key={k} className="border-t">
                {headers.map((_, j) => (
                  <td className="p-2 align-top" key={j}>
                    {md(row[j] || "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>,
    );
    start = end;
    i = end - 1;
  }
  if (start < lines.length) blocks.push(<div key={start}>{md(lines.slice(start).join("\n"))}</div>);
  return <>{blocks}</>;
}
