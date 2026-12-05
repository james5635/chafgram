import { createFileRoute, Link } from '@tanstack/react-router'

export const Route = createFileRoute('/onboarding')({
  component: Onboarding,
})

/** Placeholder until the profile-setup form lands; keeps post-registration navigation real. */
function Onboarding() {
  return (
    <main className="min-h-screen bg-[var(--bg-base)] px-4 py-10">
      <section className="island-shell mx-auto max-w-md rounded-xl p-8">
        <h1 className="display-title m-0 text-3xl font-bold text-[var(--sea-ink)]">Set up your profile</h1>
        <p className="mt-3 text-sm text-[var(--sea-ink-soft)]">
          Add a photo, display name, bio and skills so your team can recognise you.
        </p>
        <Link to="/" className="mt-6 inline-block text-sm font-semibold text-[var(--lagoon-deep)] no-underline">
          Continue to the feed
        </Link>
      </section>
    </main>
  )
}
