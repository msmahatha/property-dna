import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const styles = cva("inline-flex items-center justify-center gap-2 rounded-md font-medium transition-[background-color,transform] active:scale-[0.97] [&_svg]:transition-transform [&_svg]:duration-300 hover:[&_svg]:translate-x-0.5 disabled:opacity-50 text-center", {
  variants: {
    variant: {
      primary: "bg-green text-white hover:bg-green-dark", secondary: "border border-navy bg-white text-navy hover:bg-wash", ghost: "text-navy hover:bg-wash",
      onNavy: "bg-white text-navy hover:bg-wash", mint: "bg-mint text-navy hover:bg-[#86E4BF]", outline: "border border-white/50 text-white hover:bg-white/14", danger: "bg-critical text-white hover:bg-[#a51f1f]",
    },
    size: { md: "min-h-11 px-5 py-2 text-[0.95rem]", lg: "min-h-14 px-8 py-3 text-[1.05rem]", sm: "min-h-9 px-4 py-1.5 text-sm" },
  },
  defaultVariants: { variant: "primary", size: "md" },
});
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof styles> { asChild?: boolean; ref?: React.Ref<HTMLButtonElement> }
export function Button({ className, variant, size, asChild, ...p }: ButtonProps) {
  const C = asChild ? Slot : "button";
  return <C className={cn(styles({ variant, size }), className)} {...p} />;
}
