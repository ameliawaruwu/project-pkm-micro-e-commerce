import React from 'react';

/** Merender teks jawaban asisten AI: paragraf, poin "- ", judul "#", **tebal**, dan `kode`. */
export const AgentRichText: React.FC<{ text: string }> = ({ text }) => {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : part.startsWith('`') && part.endsWith('`') && part.length > 1 ? (
        <code key={i} className="px-1 rounded bg-gray-100 text-[11px]">{part.slice(1, -1)}</code>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );
  return (
    <div className="space-y-1">
      {text.split('\n').map((line, i) => {
        const t = line.trim();
        if (!t) return <div key={i} className="h-1" />;
        if (/^[-*•]\s+/.test(t)) return <p key={i} className="pl-3 relative before:content-['•'] before:absolute before:left-0">{inline(t.replace(/^[-*•]\s+/, ''))}</p>;
        if (/^#{1,4}\s+/.test(t)) return <p key={i} className="font-semibold">{inline(t.replace(/^#{1,4}\s+/, ''))}</p>;
        return <p key={i}>{inline(t)}</p>;
      })}
    </div>
  );
};
