import React from "react";
import ReportCardSection from "./report-card-section";
import { reportGroups } from "./report-mock-data";

export default function ReportTypesSection() {
    return (
        <section className="space-y-5">
            <div>
                <h2 className="text-lg font-bold">Report types</h2>
                <p className="mt-1 text-sm text-slate-600">
                    Pick a starting point. You can combine types and set filters in the next step.
                </p>
            </div>
            {reportGroups.map(({ name, color, reports }) => (
                <section key={name}>
                    <h3 className="mb-3 text-sm font-medium text-slate-700">{name}</h3>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {reports.map((report) => (
                            <ReportCardSection key={report.title} report={report} color={color} />
                        ))}
                    </div>
                </section>
            ))}
        </section>
    );
}
