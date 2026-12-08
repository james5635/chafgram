import LeftRail from './LeftRail'
import { useSessionGuard } from '../hooks/useSessionGuard'
import { useRail } from '../hooks/useRail'

interface AppShellProps {
  children: React.ReactNode
  rightRail?: React.ReactNode
}

/** Shared shell for authenticated screens: fixed left rail + offset content. */
export default function AppShell({ children, rightRail }: AppShellProps) {
  useSessionGuard()
  const { width } = useRail()

  return (
    <>
      <LeftRail />
      <div className="flex min-h-screen pt-6" style={{ paddingLeft: width }}>
        <div className="flex-1 min-w-0">{children}</div>
        {rightRail}
      </div>
    </>
  )
}
