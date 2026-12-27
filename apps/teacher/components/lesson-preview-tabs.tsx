"use client";

import type { ReactNode } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@zentrix/package-shadcn_ui/components/tabs";

export function LessonPreviewTabs({ content, questions }: { content: ReactNode; questions: ReactNode[] }) {
    return (
        <Tabs className="min-w-0 gap-5" defaultValue="content">
            <TabsList aria-label="章节预览内容" className="min-h-11 w-full" variant="line">
                <TabsTrigger className="min-h-11 px-4" value="content">
                    正文
                </TabsTrigger>
                <TabsTrigger className="min-h-11 px-4" value="check">
                    检测{questions.length ? `（${questions.length}）` : ""}
                </TabsTrigger>
            </TabsList>
            <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="content">
                {content}
            </TabsContent>
            <TabsContent className="min-w-0 data-hidden:hidden" keepMounted value="check">
                {questions.length ? (
                    <Tabs className="min-w-0 gap-4" defaultValue="question-0">
                        <TabsList aria-label="检测题目" className="min-h-11 max-w-full flex-wrap" variant="line">
                            {questions.map((_, index) => (
                                <TabsTrigger className="min-h-11 px-3" key={index} value={`question-${index}`}>
                                    第 {index + 1} 题
                                </TabsTrigger>
                            ))}
                        </TabsList>
                        {questions.map((question, index) => (
                            <TabsContent
                                className="min-w-0 data-hidden:hidden"
                                keepMounted
                                key={index}
                                value={`question-${index}`}>
                                {question}
                            </TabsContent>
                        ))}
                    </Tabs>
                ) : (
                    <p className="text-sm text-muted-foreground">未配置题目。</p>
                )}
            </TabsContent>
        </Tabs>
    );
}
