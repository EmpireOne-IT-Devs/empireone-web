import React from "react";
import { ArrowRight } from "lucide-react";
import Card from "@/app/_components/card";
import Button from "@/app/_components/button";
import Skeleton from "@/app/_components/skeleton";

const formatDate = (value) =>
    new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default function ReportCardSection({ report, color, category, stats, loading, onGenerate }) {
    const { key, icon: Icon, title, description } = report;
    return (
        <Card padding="p-3" className="justify-between gap-2 !cursor-default !rounded-xl border-slate-200 !shadow-none hover:border-violet-200">
            <div className="flex items-start gap-3">
                <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${color}`}>
                    <Icon size={19} strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div>
                    {category && <p className="text-xs font-medium text-slate-500">{category}</p>}
                    <h4 className="font-bold">{title}</h4>
                    <p className="text-sm text-slate-600">{description}</p>
                </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                {stats ? (
                    <div>
                        <p className="text-sm font-medium">
                            {stats.count.toLocaleString("en-US")} {stats.count === 1 ? "record" : "records"}
                        </p>
                        <p className="text-xs text-slate-500">
                            {stats.lastGeneratedAt ? `Last generated ${formatDate(stats.lastGeneratedAt)}` : "Never generated"}
                        </p>
                    </div>
                ) : loading ? (
                    <div role="status" aria-label={`Loading ${title} records`} className="w-32">
                        <Skeleton lines={2} />
                    </div>
                ) : (
                    <p className="text-sm text-slate-500">Record count unavailable</p>
                )}
                <Button
                    disabled={!stats || stats.count === 0}
                    variant="light"
                    size="sm"
                    ariaLabel={`Generate ${title} report`}
                    className="min-h-11 gap-1 !px-2 !text-violet-600"
                    onClick={() => onGenerate(key)}
                >
                    Generate <ArrowRight size={15} aria-hidden="true" />
                </Button>
            </div>
        </Card>
    );
}
