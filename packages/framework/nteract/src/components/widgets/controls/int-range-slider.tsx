import { Label } from "@zentrix/package-shadcn_ui/components/label";
import { Slider } from "@zentrix/package-shadcn_ui/components/slider";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import type { WidgetComponentProps } from "../widget-registry";
import { useWidgetModelValue, useWidgetStoreRequired } from "../widget-store-context";

export function IntRangeSlider({ modelId, className }: WidgetComponentProps) {
    const { sendUpdate } = useWidgetStoreRequired();

    // ipywidgets uses "value" as a tuple [lower, upper]
    const value = useWidgetModelValue<[number, number]>(modelId, "value") ?? [25, 75];
    const min = useWidgetModelValue<number>(modelId, "min") ?? 0;
    const max = useWidgetModelValue<number>(modelId, "max") ?? 100;
    const step = useWidgetModelValue<number>(modelId, "step") ?? 1;
    const description = useWidgetModelValue<string>(modelId, "description");
    const disabled = useWidgetModelValue<boolean>(modelId, "disabled") ?? false;
    const orientation = useWidgetModelValue<"horizontal" | "vertical">(modelId, "orientation") ?? "horizontal";
    const readout = useWidgetModelValue<boolean>(modelId, "readout") ?? true;

    const handleChange = (newValue: number | readonly number[]) => {
        if (typeof newValue === "number" || newValue[0] === undefined || newValue[1] === undefined) return;
        // Round to step and clamp to range
        const lower = Math.round(newValue[0] / step) * step;
        const upper = Math.round(newValue[1] / step) * step;
        const clampedLower = Math.min(max, Math.max(min, lower));
        const clampedUpper = Math.min(max, Math.max(min, upper));
        sendUpdate(modelId, { value: [clampedLower, clampedUpper] });
    };

    const isVertical = orientation === "vertical";

    return (
        <div
            className={cn("flex gap-3", isVertical ? "flex-col items-center" : "items-center", className)}
            data-widget-id={modelId}
            data-widget-type="IntRangeSlider">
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
                <span className="w-20 text-end text-sm text-muted-foreground tabular-nums">
                    {value[0]} – {value[1]}
                </span>
            )}
        </div>
    );
}

export default IntRangeSlider;
