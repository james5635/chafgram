import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-gradient-to-r from-[var(--sand)] via-[var(--foam)] to-[var(--sand)]", className)}
      {...props}
    />
  )
}

export { Skeleton }
