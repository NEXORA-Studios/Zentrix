"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";

export function TeacherLessonEditorTabs({
    details,
    content,
    check,
    isNew,
}: {
    details: ReactNode;
    content: ReactNode;
    check?: ReactNode;
    isNew: boolean;
}) {
    const [active, setActive] = useState("details");
    return (
        <Tabs className="min-w-0 gap-5" onValueChange={(value) => setActive(String(value))} value={active}>
            <TabsList aria-label="章节编辑内容" className="min-h-11 w-full" variant="line">
                <TabsTrigger className="min-h-11 px-4" value="details">
                    章节设置
                </TabsTrigger>
                <TabsTrigger className="min-h-11 px-4" value="content">
                    正文
                </TabsTrigger>
                {!isNew ? (
                    <TabsTrigger className="min-h-11 px-4" value="check">
                        章节检测
                    </TabsTrigger>
                ) : null}
            </TabsList>
            <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="details">
                {details}
            </TabsContent>
            <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="content">
                {content}
            </TabsContent>
            {!isNew ? (
                <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="check">
                    {check}
                </TabsContent>
            ) : null}
        </Tabs>
    );
}
