import React, { useMemo } from 'react';
import katex from 'katex';

function renderLatex(tex, displayMode) {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return null;
  }
}

function parseInlineSegments(text, keyPrefix) {
  // Matches: $$...$$, \[...\], $...$, \(...\), `...`, **...**
  const pattern = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\\])+(?<!\s)\$|`[^`\n]+`|\*\*[^*\n]+\*\*)/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <React.Fragment key={`${keyPrefix}-t-${idx++}`}>
          {text.slice(lastIndex, match.index)}
        </React.Fragment>
      );
    }

    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      const html = renderLatex(token.slice(2, -2), true);
      parts.push(
        html ? (
          <span
            key={`${keyPrefix}-dm-${idx++}`}
            className="block my-2 overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <code key={`${keyPrefix}-dm-${idx++}`} className="font-mono text-sm">
            {token}
          </code>
        )
      );
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      const html = renderLatex(token.slice(2, -2), true);
      parts.push(
        html ? (
          <span
            key={`${keyPrefix}-dm-${idx++}`}
            className="block my-2 overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <code key={`${keyPrefix}-dm-${idx++}`} className="font-mono text-sm">
            {token}
          </code>
        )
      );
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      const html = renderLatex(token.slice(2, -2), false);
      parts.push(
        html ? (
          <span key={`${keyPrefix}-im-${idx++}`} dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <code key={`${keyPrefix}-im-${idx++}`} className="font-mono text-sm">
            {token}
          </code>
        )
      );
    } else if (token.startsWith('$') && token.endsWith('$')) {
      const html = renderLatex(token.slice(1, -1), false);
      parts.push(
        html ? (
          <span key={`${keyPrefix}-im-${idx++}`} dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <span key={`${keyPrefix}-im-${idx++}`}>{token}</span>
        )
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[0.9em] text-slate-900"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(
      <React.Fragment key={`${keyPrefix}-end`}>
        {text.slice(lastIndex)}
      </React.Fragment>
    );
  }

  return parts;
}

function isTableSeparatorLine(line) {
  return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line);
}

function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function parseBlocks(raw) {
  if (!raw || typeof raw !== 'string') return [];
  const normalized = raw.replace(/\r\n/g, '\n');
  const blocks = [];

  // First split fenced code blocks
  const codeFenceRegex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  const pushTextBlocks = (segment) => {
    const lines = segment.split('\n');
    let i = 0;
    let para = [];

    const flushPara = () => {
      const joined = para.join('\n').trim();
      if (joined) blocks.push({ type: 'text', content: joined });
      para = [];
    };

    while (i < lines.length) {
      const line = lines[i];

      // Markdown table detection
      if (
        line.includes('|') &&
        i + 1 < lines.length &&
        isTableSeparatorLine(lines[i + 1])
      ) {
        flushPara();
        const headers = splitTableRow(line);
        const rows = [];
        i += 2;
        while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
          rows.push(splitTableRow(lines[i]));
          i += 1;
        }
        blocks.push({ type: 'table', headers, rows });
        continue;
      }

      // Blank line separates paragraphs
      if (line.trim() === '') {
        flushPara();
        i += 1;
        continue;
      }

      para.push(line);
      i += 1;
    }
    flushPara();
  };

  while ((match = codeFenceRegex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      pushTextBlocks(normalized.slice(lastIndex, match.index));
    }
    blocks.push({ type: 'code', lang: match[1] || '', content: match[2].replace(/\n$/, '') });
    lastIndex = codeFenceRegex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    pushTextBlocks(normalized.slice(lastIndex));
  }

  return blocks;
}

export default function MathContent({ content, inline = false, className = '' }) {
  const blocks = useMemo(() => (inline ? null : parseBlocks(content)), [content, inline]);

  if (!content) return null;

  if (inline) {
    return (
      <span className={`whitespace-pre-wrap break-words ${className}`}>
        {parseInlineSegments(content, 'opt')}
      </span>
    );
  }

  return (
    <div className={`space-y-3 leading-relaxed text-[#1f2937] ${className}`}>
      {blocks.map((block, i) => {
        if (block.type === 'code') {
          return (
            <div key={`code-${i}`} className="rounded border border-slate-300 bg-slate-50 overflow-hidden">
              {block.lang && (
                <div className="px-3 py-1 bg-slate-200/70 border-b border-slate-300 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  {block.lang}
                </div>
              )}
              <pre className="p-3 overflow-x-auto font-mono text-[13px] leading-5 text-slate-900">
                <code>{block.content}</code>
              </pre>
            </div>
          );
        }

        if (block.type === 'table') {
          return (
            <div key={`tbl-${i}`} className="overflow-x-auto my-2">
              <table className="min-w-[260px] border-collapse border border-slate-400 text-sm bg-white">
                <thead className="bg-slate-100">
                  <tr>
                    {block.headers.map((h, ci) => (
                      <th
                        key={`th-${ci}`}
                        className="border border-slate-400 px-3 py-1.5 text-left font-semibold text-slate-800"
                      >
                        {parseInlineSegments(h, `tbl-${i}-h-${ci}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, ri) => (
                    <tr key={`tr-${ri}`} className={ri % 2 === 1 ? 'bg-slate-50/70' : ''}>
                      {block.headers.map((_, ci) => (
                        <td key={`td-${ri}-${ci}`} className="border border-slate-400 px-3 py-1.5 align-top">
                          {parseInlineSegments(row[ci] ?? '', `tbl-${i}-r-${ri}-c-${ci}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return (
          <p key={`p-${i}`} className="whitespace-pre-wrap break-words">
            {parseInlineSegments(block.content, `p-${i}`)}
          </p>
        );
      })}
    </div>
  );
}
