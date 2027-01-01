import React from "react";
import Button from "@/app/_components/button";
import ReportCardSection from "./report-card-section";
import { reportGroups } from "./report-types";

const [inventory, ...otherGroups] = reportGroups;
const sections = [
    { title: inventory.name, groups: [inventory], columns: "lg:grid-cols-3" },
    { title: "Other reports", groups: otherGroups, columns: "xl:grid-cols-4" },
];

export default function ReportTypesSection({ summary, loading, error, onRetry, onGenerate }) {
    const stats = Object.fromEntries(summary.map((item) => [item.key, item]));

    return (
        <section className="space-y-4" aria-busy={loading}>
            <div>
                <h2 className="text-lg font-bold">Report types</h2>
                <p className="mt-1 text-sm text-slate-600">
                    Pick a report type, then set filters in the next step.
                </p>
            </div>
            {error && (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                    <span className="font-medium">{error}</span>
                    <Button size="sm" variant="danger" outlined onClick={onRetry} loading={loading}>Retry</Button>
                </div>
            )}
            {sections.map(({ title, groups, columns }) => (
                <section key={title}>
                    <h3 className="mb-2 text-sm font-medium text-slate-700">{title}</h3>
                    <div className={`grid gap-3 md:grid-cols-2 ${columns}`}>
                        {groups.flatMap(({ name, color, reports }) => reports.map((report) => (
                            <ReportCardSection
                                key={report.key}
                                report={report}
                                color={color}
                                category={groups.length > 1 ? name : undefined}
                                stats={stats[report.key]}
                                loading={loading}
                                onGenerate={onGenerate}
                            />
                        )))}
                    </div>
                </section>
            ))}
        </section>
    );
}
