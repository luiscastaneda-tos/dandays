import NextLink from 'next/link'
import { ChevronRightIcon } from '@/components/atoms/icons'

export type BreadcrumbItem = {
  label: string
  href?: string
}

type BreadcrumbsProps = {
  items: readonly BreadcrumbItem[]
  ariaLabel: string
}

export function Breadcrumbs({ items, ariaLabel }: BreadcrumbsProps) {
  if (items.length === 0) {
    return null
  }

  return (
    <nav aria-label={ariaLabel} className="min-w-0">
      <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-sm text-muted">
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          return (
            <li
              key={`${item.label}-${String(index)}`}
              className="flex min-w-0 items-center gap-1.5"
            >
              {index > 0 ? (
                <ChevronRightIcon size={14} className="flex-none text-muted/70" />
              ) : null}
              {!isLast && item.href !== undefined ? (
                <NextLink
                  href={item.href}
                  className="truncate rounded-sm transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {item.label}
                </NextLink>
              ) : (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="truncate font-medium text-ink"
                >
                  {item.label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
