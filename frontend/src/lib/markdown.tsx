// A small Markdown renderer for the legal documents in docs/legal: headings,
// paragraphs, lists, tables, bold, italics, code and links. The documents are
// written by us and rendered as React elements (never as raw HTML).
import { Fragment, type ReactNode } from "react";

/** Links between the legal documents ("kyc.en.md") open the matching in-app section. */
export const DOC_ROUTES: Record<string, string> = { terms: "terminos", privacy: "privacidad", security: "seguridad", kyc: "kyc" };

export type Heading = { id: string; text: string };

export const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const stripInline = (s: string) => s.replace(/\*\*|__|`/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

export function href(target: string): { href: string; external: boolean } {
  const doc = /^([a-z]+)\.(en|es)\.md$/.exec(target);
  if (doc && DOC_ROUTES[doc[1]!]) return { href: `#/legal?${DOC_ROUTES[doc[1]!]}`, external: false };
  return { href: target, external: /^https?:/.test(target) };
}

export function inline(text: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|(?<![\w])_([^_]+)_(?![\w])/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${n++}`;
    if (m[1] !== undefined) out.push(<strong key={k} className="font-bold text-ink">{inline(m[1], k)}</strong>);
    else if (m[2] !== undefined) out.push(<code key={k} className="rounded-md bg-fog px-1.5 py-0.5 font-mono text-[0.86em]">{m[2]}</code>);
    else if (m[3] !== undefined) {
      const l = href(m[4]!);
      out.push(
        <a key={k} href={l.href} className="link font-semibold" {...(l.external ? { target: "_blank", rel: "noreferrer" } : {})}>
          {m[3]}
        </a>,
      );
    } else if (m[5] !== undefined) out.push(<em key={k}>{m[5]}</em>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

type Block =
  | { t: "h1" | "h2" | "h3"; text: string }
  | { t: "p"; text: string }
  | { t: "ul" | "ol"; items: string[] }
  | { t: "table"; head: string[]; rows: string[][] };

const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

export function parse(md: string): Block[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) {
      i++;
      continue;
    }
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) {
      blocks.push({ t: (["h1", "h2", "h3"] as const)[h[1]!.length - 1]!, text: h[2]! });
      i++;
      continue;
    }
    if (line.trim().startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|")) {
        if (!/^\s*\|[\s|:-]+\|\s*$/.test(lines[i]!)) rows.push(cells(lines[i]!));
        i++;
      }
      blocks.push({ t: "table", head: rows[0] ?? [], rows: rows.slice(1) });
      continue;
    }
    const list = /^\s*(-|\d+\.)\s+/.exec(line);
    if (list) {
      const ordered = list[1] !== "-";
      const items: string[] = [];
      while (i < lines.length && /^\s*(-|\d+\.)\s+/.test(lines[i]!)) {
        let item = lines[i]!.replace(/^\s*(-|\d+\.)\s+/, "");
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]!) && !/^\s*(-|\d+\.)\s+/.test(lines[i]!)) item += " " + lines[i++]!.trim();
        items.push(item);
      }
      blocks.push({ t: ordered ? "ol" : "ul", items });
      continue;
    }
    let text = line.trim();
    i++;
    while (i < lines.length && lines[i]!.trim() && !/^(#{1,3}\s|\s*\||\s*(-|\d+\.)\s)/.test(lines[i]!)) text += " " + lines[i++]!.trim();
    blocks.push({ t: "p", text });
  }
  return blocks;
}

export const headings = (md: string): Heading[] =>
  parse(md)
    .filter((b): b is { t: "h2"; text: string } => b.t === "h2")
    .map((b) => ({ id: slug(stripInline(b.text)), text: stripInline(b.text) }));

export function Markdown({ source, skipTitle = false }: { source: string; skipTitle?: boolean }) {
  return (
    <>
      {parse(source).map((b, i) => {
        const k = `b${i}`;
        switch (b.t) {
          case "h1":
            return skipTitle ? null : <h1 key={k} className="font-display text-3xl font-bold tracking-tight">{inline(b.text, k)}</h1>;
          case "h2":
            return (
              <h2 key={k} id={slug(stripInline(b.text))} className="mt-9 scroll-mt-24 font-display text-[21px] font-bold tracking-tight first:mt-0">
                {inline(b.text, k)}
              </h2>
            );
          case "h3":
            return <h3 key={k} className="mt-6 font-bold">{inline(b.text, k)}</h3>;
          case "p":
            return <p key={k} className="mt-3 text-[15px] leading-relaxed text-ink/80">{inline(b.text, k)}</p>;
          case "ul":
          case "ol": {
            const L = b.t;
            return (
              <L key={k} className={`mt-3 space-y-2 pl-5 text-[15px] leading-relaxed text-ink/80 ${L === "ol" ? "list-decimal" : "list-disc marker:text-neon-2"}`}>
                {b.items.map((it, j) => <li key={j}>{inline(it, `${k}-${j}`)}</li>)}
              </L>
            );
          }
          case "table":
            return (
              <div key={k} className="mt-4 overflow-x-auto rounded-2xl border border-mist">
                <table className="w-full min-w-[560px] text-left text-[14px]">
                  <thead className="bg-fog text-[12px] uppercase tracking-wider text-slate">
                    <tr>{b.head.map((c, j) => <th key={j} className="px-4 py-3 font-bold">{inline(c, `${k}-h${j}`)}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-mist">
                    {b.rows.map((r, j) => (
                      <tr key={j} className="align-top">
                        {r.map((c, q) => <td key={q} className="px-4 py-3 text-ink/80">{inline(c, `${k}-${j}-${q}`)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default:
            return <Fragment key={k} />;
        }
      })}
    </>
  );
}
