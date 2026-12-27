import { Progress } from "@zentrix/package-shadcn_ui/components/progress";
import { cn } from "@zentrix/package-shadcn_ui/lib/utils";
import type { WidgetComponentProps } from "../widget-registry";
import { useWidgetModelValue } from "../widget-store-context";

export function ControllerAxisWidget({ modelId, className }: WidgetComponentProps) {
    // Axis value ranges from -1 to 1
    const value = useWidgetModelValue<number>(modelId, "value") ?? 0;

    // Convert -1..1 to 0..100 for progress display
    const progressValue = ((value + 1) / 2) * 100;

    return (
        <div className={cn("flex items-center gap-2", className)} data-widget-id={modelId} data-widget-type="ControllerAxis">
            <Progress value={progressValue} className="h-2 w-16" />
            <span className="w-12 text-end text-xs text-muted-foreground tabular-nums">{value.toFixed(2)}</span>
        </div>
    );
}

export default ControllerAxisWidget;
