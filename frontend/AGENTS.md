<!-- intent-skills:start -->
## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:
- Run `pnpm exec intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `pnpm exec intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->

## shadcn-first UI

All UI must use shadcn/ui. Before adding or changing a component or screen, load the
repository's `shadcn` AI skill (`.agents/skills/shadcn/SKILL.md`) — it provides project
context, registry search, component docs and canonical CLI usage. Search registries
(`pnpm dlx shadcn@latest search`) before writing any new UI, and add primitives with
`pnpm dlx shadcn@latest add`; compose them instead of inventing bespoke components.
A custom component is allowed only when mandatory (no shadcn or registry component fits),
with the reason recorded in the spec. The compositions of the app-level wrappers
(`BusyOverlay`, `BootSkeleton`, `AppShell`) are documented in `docs/web-ui.md` §5.
