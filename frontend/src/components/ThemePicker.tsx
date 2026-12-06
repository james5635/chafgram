import { Check } from 'lucide-react'
import { useI18n } from '../i18n'
import { useTheme } from '../hooks/useTheme'
import { DARK_VARIANTS, isThemeChoice, type ThemeChoice } from '../lib/theme'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import { Separator } from './ui/separator'
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group'

/** Representative canvas colour per option; previews are content, not theming. */
const SWATCHES: Record<ThemeChoice, string> = {
  auto: 'linear-gradient(90deg, #f4f6fb 50%, #091221 50%)',
  light: '#f4f6fb',
  dark: '#091221',
  'github-dark': '#0d1117',
  'one-dark-pro': '#282c34',
  'vscode-dark': '#1e1e1e',
  monokai: '#272822',
}

function labelKey(choice: ThemeChoice) {
  switch (choice) {
    case 'auto': return 'theme.auto' as const
    case 'light': return 'theme.light' as const
    case 'dark': return 'theme.dark' as const
    case 'github-dark': return 'theme.githubDark' as const
    case 'one-dark-pro': return 'theme.oneDarkPro' as const
    case 'vscode-dark': return 'theme.vscodeDark' as const
    case 'monokai': return 'theme.monokai' as const
  }
}

export default function ThemePicker({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useI18n()
  const { choice, select } = useTheme()

  const option = (value: ThemeChoice) => (
    <ToggleGroupItem
      key={value}
      value={value}
      className="h-auto w-full flex-none justify-start gap-3 rounded-lg px-3 py-2 text-sm font-medium aria-pressed:bg-[var(--brand-light)] aria-pressed:text-[var(--brand-dark)]"
    >
      <span
        aria-hidden="true"
        className="size-4 shrink-0 rounded-full border border-[var(--line)]"
        style={{ background: SWATCHES[value] }}
      />
      {t(labelKey(value))}
      {choice === value && <Check className="ml-auto" aria-hidden="true" />}
    </ToggleGroupItem>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t('theme.label')}</DialogTitle>
          <DialogDescription className="sr-only">{t('theme.label')}</DialogDescription>
        </DialogHeader>

        <ToggleGroup
          value={[choice]}
          onValueChange={(value) => {
            const next = Array.isArray(value) ? value[0] : value
            if (isThemeChoice(next)) select(next)
          }}
          aria-label={t('theme.label')}
          className="flex flex-col items-stretch gap-1"
          onKeyDown={(event) => {
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
            event.preventDefault()
            const items = Array.from(
              event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-slot="toggle-group-item"]'),
            )
            const index = items.indexOf(document.activeElement as HTMLButtonElement)
            const step = event.key === 'ArrowDown' ? 1 : -1
            items[(index + step + items.length) % items.length]?.focus()
          }}
        >
          {(['auto', 'light', 'dark'] as const).map(option)}
          <Separator className="my-2" />
          <p className="island-kicker m-0 mb-1 px-1">{t('theme.darkVariants')}</p>
          {DARK_VARIANTS.filter((variant) => variant !== 'dark').map(option)}
        </ToggleGroup>

        <div className="flex justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {t('theme.close')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
