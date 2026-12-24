import React from "react";
import { ArrowRight } from "lucide-react";
import Card from "@/app/_components/card";
import Button from "@/app/_components/button";

export default function ReportCardSection({ report, color }) {
    const { icon: Icon, title, description, count, lastGenerated } = report;
    return (
        <Card className="justify-between gap-5 !cursor-default !rounded-xl border-slate-200 !shadow-none hover:border-violet-200">
            <div className="flex items-start gap-4">
                <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${color}`}>
                    <Icon size={19} strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div>
                    <h4 className="font-bold">{title}</h4>
                    <p className="mt-1 text-sm text-slate-600">{description}</p>
                </div>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                    <p className="text-sm font-medium">{count} records</p>
                    <p className="text-xs text-slate-500">Last generated {lastGenerated}</p>
                </div>
                <Button disabled variant="light" size="sm" ariaLabel={`Generate ${title} report`} className="gap-1 !p-0 !text-violet-600 disabled:!opacity-100">
                    Generate <ArrowRight size={15} aria-hidden="true" />
                </Button>
            </div>
        </Card>
    );
}
