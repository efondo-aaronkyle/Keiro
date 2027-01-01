import type { VariantProps } from "class-variance-authority"
import { cva } from "class-variance-authority"

export { default as Button } from "./Button.vue"

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-all duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 aria-invalid:ring-destructive/20 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          "border-[1.5px] border-ink bg-primary text-primary-foreground shadow-[2px_2px_0_0_var(--shadow-ink)] hover:-translate-x-[0.5px] hover:-translate-y-[0.5px] hover:brightness-[0.98] active:translate-x-[1.5px] active:translate-y-[1.5px] active:shadow-none",
        destructive:
          "border-[1.5px] border-ink bg-destructive text-white shadow-[2px_2px_0_0_var(--shadow-ink)] hover:brightness-95 active:translate-x-[1.5px] active:translate-y-[1.5px] active:shadow-none",
        outline:
          "border-[1.5px] border-ink bg-card text-foreground shadow-[1.5px_1.5px_0_0_var(--shadow-ink)] hover:bg-muted/70 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
        secondary:
          "border-[1.5px] border-ink bg-pastel-mint text-foreground shadow-[2px_2px_0_0_var(--shadow-ink)] hover:brightness-[0.97] active:translate-x-[1.5px] active:translate-y-[1.5px] active:shadow-none",
        ghost:
          "font-medium hover:bg-muted/80 hover:text-foreground",
        link: "text-foreground underline-offset-4 hover:underline",
      },
      size: {
        "default": "h-9 px-4 py-2 has-[>svg]:px-3",
        "xs": "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        "sm": "h-8 rounded-lg gap-1.5 px-3 has-[>svg]:px-2.5",
        "lg": "h-10 rounded-xl px-6 has-[>svg]:px-4",
        "icon": "size-9",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
)
export type ButtonVariants = VariantProps<typeof buttonVariants>
