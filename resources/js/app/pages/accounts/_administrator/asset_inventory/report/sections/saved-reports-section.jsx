import React from "react";
import { Download, Eye, RefreshCw, Trash2 } from "lucide-react";
import Badge from "@/app/_components/badge";
import Button from "@/app/_components/button";
import Table from "@/app/_components/table";
import { savedReports } from "./report-mock-data";

const actions = [
    { label: "View", icon: Eye },
    { label: "Download", icon: Download },
    { label: "Regenerate", icon: RefreshCw },
    { label: "Delete", icon: Trash2 },
];

const columns = [
    {
        header: "Report name",
        render: ({ name }) => <span className="block font-medium text-slate-900 md:min-w-28">{name}</span>,
    },
    {
        header: "Type",
        render: ({ type }) => <span className="block md:max-w-36 md:truncate" title={type}>{type}</span>,
    },
    {
        header: "Scope",
        render: ({ scope }) => <span className="block md:max-w-48 md:truncate" title={scope}>{scope}</span>,
    },
    { header: "Created by", key: "author" },
    { header: "Created", key: "created" },
    { header: "Format", key: "format" },
    {
        header: "Status",
        render: ({ status }) => (
            <Badge
                outlined
                label={status}
                variant={status === "Ready" ? "success" : "danger"}
                className={`rounded-full border !py-0 ${
                    status === "Ready"
                        ? "border-emerald-200 bg-emerald-50 !text-emerald-700"
                        : "border-red-200 bg-red-50 !text-red-700"
                }`}
            />
        ),
    },
    {
        header: "",
        render: ({ name, status }) => (
            <div className="flex gap-2">
                {actions.map(({ label, icon: Icon }) => (
                    <Button
                        key={label}
                        disabled
                        ariaLabel={`${label} ${name}`}
                        size="sm"
                        variant="light"
                        className={`!bg-transparent !p-2 !text-slate-500 ${
                            label === "Download" && status === "Failed" ? "" : "disabled:!opacity-100"
                        }`}
                    >
                        <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                    </Button>
                ))}
            </div>
        ),
    },
];

export default function SavedReportsSection() {
    return (
        <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                <h2 className="text-lg font-bold">Saved and recent reports</h2>
                <span className="shrink-0 text-sm text-slate-600">{savedReports.length} reports</span>
            </div>
            <div className="overflow-x-auto p-3 md:p-0 [&_td]:py-3 [&_td:nth-child(4)]:whitespace-nowrap [&_td:nth-child(5)]:whitespace-nowrap [&_thead]:bg-slate-50">
                <Table columns={columns} data={savedReports} />
            </div>
        </section>
    );
}
