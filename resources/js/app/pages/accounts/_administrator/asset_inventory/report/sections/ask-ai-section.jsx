import React, { useEffect, useRef, useState } from "react";
import { CornerDownLeft, Sparkles } from "lucide-react";
import Input from "@/app/_components/input";
import Button from "@/app/_components/button";
import { suggestions } from "./report-mock-data";

export default function AskAiSection() {
    const [prompt, setPrompt] = useState("");
    const input = useRef(null);

    useEffect(() => {
        const focusPrompt = (event) => {
            if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
            if (event.target.isContentEditable || event.target.matches("input, textarea, select")) return;
            event.preventDefault();
            input.current?.focus();
        };
        document.addEventListener("keydown", focusPrompt);
        return () => document.removeEventListener("keydown", focusPrompt);
    }, []);

    return (
        <section className="space-y-3">
            <h2 id="asset-question" className="flex items-center gap-2 font-bold">
                <Sparkles size={20} className="text-violet-500" aria-hidden="true" />
                Ask AI about your assets
            </h2>
            <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white p-1 shadow-sm focus-within:ring-2 focus-within:ring-violet-500">
                <Input
                    ref={input}
                    name="asset-prompt"
                    aria-labelledby="asset-question"
                    aria-keyshortcuts="/"
                    iconLeft={<Sparkles size={18} className="text-violet-500" aria-hidden="true" />}
                    placeholder="Ask about your assets... e.g. Monitors assigned to Station 3 with no return date"
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    className="!border-0 !pl-11 placeholder:text-slate-500 focus:!ring-0"
                />
                <kbd className="hidden rounded border border-slate-300 bg-slate-50 px-1 text-xs text-slate-500 sm:block">/</kbd>
                <Button disabled size="sm" className="shrink-0 gap-2 !rounded-lg !bg-slate-300 !py-2 !text-slate-600 disabled:!opacity-100">
                    Ask AI <CornerDownLeft size={14} aria-hidden="true" />
                </Button>
            </div>
            <div className="flex flex-wrap gap-2">
                {suggestions.map((text) => (
                    <Button
                        key={text}
                        variant="light"
                        outlined
                        size="sm"
                        className="!rounded-full bg-white !py-1.5 !font-normal hover:!border-violet-400 hover:!text-violet-700"
                        onClick={() => {
                            setPrompt(text);
                            input.current?.focus();
                        }}
                    >
                        {text}
                    </Button>
                ))}
            </div>
        </section>
    );
}
