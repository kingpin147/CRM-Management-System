import * as React from "react"
import { cn } from "@/lib/utils"

interface SectionHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode
  className?: string
  action?: React.ReactNode
  leftAction?: React.ReactNode
}

export function SectionHeader({
  children,
  className,
  action,
  leftAction,
  ...props
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "w-full bg-slate-50 px-4 py-2.5 border-y border-slate-200 transition-all grid grid-cols-[1fr_auto_1fr] items-center gap-2 min-h-[40px]",
        className
      )}
      {...props}
    >
      {/* Left Action Container */}
      <div className="flex items-center gap-2 justify-start min-w-0">
        {leftAction}
      </div>

      {/* Centered Heading Title */}
      <div className="font-sans font-bold text-sm sm:text-base text-[#002868] tracking-wide flex items-center justify-center gap-2 text-center truncate">
        {children}
      </div>

      {/* Right Action Container */}
      <div className="flex items-center gap-2 justify-end min-w-0">
        {action}
      </div>
    </div>
  )
}
