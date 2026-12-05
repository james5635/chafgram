import { Link } from '@tanstack/react-router'

/**
 * Caption body with tappable hashtags (#tag → /search?q=…) and mentions
 * (@user → /profile/user). Pure rendering — split on the mention/hashtag
 * patterns so the rest of the text stays plain.
 */
export default function WatchCaption({ body }: { body: string }) {
  const parts = body.split(/(#[\p{L}\p{N}_]+|@[\p{L}\p{N}_]+)/gu)
  return (
    <p className="m-0 whitespace-pre-wrap break-words text-sm leading-6 text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]">
      {parts.map((part, i) => {
        if (part.startsWith('#')) {
          return (
            <Link
              key={i}
              to="/search"
              search={{ q: part }}
              className="font-semibold text-white underline decoration-white/50 underline-offset-2 [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]"
            >
              {part}
            </Link>
          )
        }
        if (part.startsWith('@')) {
          return (
            <Link
              key={i}
              to="/profile/$username"
              params={{ username: part.slice(1) }}
              className="font-semibold text-white underline decoration-white/50 underline-offset-2 [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]"
            >
              {part}
            </Link>
          )
        }
        return <span key={i}>{part}</span>
      })}
    </p>
  )
}
