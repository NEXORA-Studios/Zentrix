import { Label } from "@zentrix/package-shadcn_ui/components/label";
import { Slider } from "@zentrix/package-shadcn_ui/components/slider";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import type { WidgetComponentProps } from "../widget-registry";
import { useWidgetModelValue, useWidgetStoreRequired } from "../widget-store-context";

export function FloatRangeSlider({ modelId, className }: WidgetComponentProps) {
    const { sendUpdate } = useWidgetStoreRequired();

    // ipywidgets uses "value" as a tuple [lower, upper]
    const value = useWidgetModelValue<[number, number]>(modelId, "value") ?? [25.0, 75.0];
    const min = useWidgetModelValue<number>(modelId, "min") ?? 0;
    const max = useWidgetModelValue<number>(modelId, "max") ?? 100;
    const step = useWidgetModelValue<number>(modelId, "step") ?? 0.1;
    const description = useWidgetModelValue<string>(modelId, "description");
    const disabled = useWidgetModelValue<boolean>(modelId, "disabled") ?? false;
    const orientation = useWidgetModelValue<"horizontal" | "vertical">(modelId, "orientation") ?? "horizontal";
    const readout = useWidgetModelValue<boolean>(modelId, "readout") ?? true;
    const readoutFormat = useWidgetModelValue<string>(modelId, "readout_format") ?? ".2f";

    const handleChange = (newValue: number | readonly number[]) => {
        if (typeof newValue === "number" || newValue[0] === undefined || newValue[1] === undefined) return;
        // Clamp to range (no integer rounding for floats)
        const clampedLower = Math.min(max, Math.max(min, newValue[0]));
        const clampedUpper = Math.min(max, Math.max(min, newValue[1]));
        sendUpdate(modelId, { value: [clampedLower, clampedUpper] });
    };

    // Format value for display based on readout_format
    const formatValue = (v: number): string => {
        // Parse Python-style format spec (e.g., ".2f")
        const match = readoutFormat.match(/\.(\d+)f/);
        if (match?.[1]) {
            return v.toFixed(parseInt(match[1], 10));
        }
        return String(v);
    };

    const isVertical = orientation === "vertical";

    return (
        <div
            className={cn("flex gap-3", isVertical ? "flex-col items-center" : "items-center", className)}
            data-widget-id={modelId}
            data-widget-type="FloatRangeSlider">
            {description && <Label className="shrink-0 text-sm">{description}</Label>}
            <Slider
                value={value}
                min={min}
                max={max}
                step={step}
                disabled={disabled}
                orientation={orientation}
                onValueChange={handleChange}
                className={isVertical ? "h-32" : "min-w-24 flex-1"}
            />
            {readout && (
                <span className="w-28 text-end text-sm text-muted-foreground tabular-nums">
                    {formatValue(value[0])} – {formatValue(value[1])}
                </span>
            )}
        </div>
    );
}

export default FloatRangeSlider;
