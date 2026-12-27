"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * 后台通用开关：胶囊轨道 + 白色圆形滑块（开启时使用主题主色）。
 * 内部仍是原生 checkbox（role="switch"），放在 label 里时点击整行即可切换，
 * 也保留键盘操作、禁用态与读屏语义。
 */
export function Switch({
    checked = false,
    onCheckedChange,
    disabled,
    className,
    ...props
}: Omit<React.ComponentProps<"input">, "type" | "checked" | "onChange" | "role"> & {
    checked?: boolean;
    onCheckedChange?: (checked: boolean) => void;
}) {
    return (
        <span
            className={cn(
                "relative inline-flex h-6 w-11 shrink-0 items-center",
                disabled && "opacity-60",
                className
            )}
        >
            <input
                type="checkbox"
                role="switch"
                checked={checked}
                disabled={disabled}
                onChange={(event) => onCheckedChange?.(event.target.checked)}
                className="peer sr-only"
                {...props}
            />
            <span
                aria-hidden
                className="absolute inset-0 rounded-full bg-input transition-colors peer-checked:bg-primary peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50"
            />
            <span
                aria-hidden
                className="pointer-events-none absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5"
            />
        </span>
    );
}
