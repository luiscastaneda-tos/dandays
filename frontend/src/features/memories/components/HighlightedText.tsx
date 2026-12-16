import { splitHighlightedSegments } from '@/features/memories/search-highlight'

export function HighlightedText({ text, query }: { text: string; query: string }) {
  const segments = splitHighlightedSegments(text, query)
  return (
    <>
      {segments.map((segment, index) =>
        segment.match ? (
          <mark key={index} className="rounded bg-warning-soft px-0.5 text-ink">
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  )
}
