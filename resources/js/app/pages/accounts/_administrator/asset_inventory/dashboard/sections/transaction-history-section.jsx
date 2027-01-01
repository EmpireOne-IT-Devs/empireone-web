import React from "react";
import { Link } from "@inertiajs/react";
import { ArrowUpRight, ClipboardList } from "lucide-react";
import Badge from "@/app/_components/badge";
import Card from "@/app/_components/card";
import Table from "@/app/_components/table";
import { assetBase } from "../../_lib/asset-helpers";

const CATEGORY_VARIANTS = {
    Monitors: "success",
    "System Units": "primary",
    Peripherals: "purple",
    Devices: "info",
    "Parts & Accessories": "warning",
    "Other Assets": "secondary",
    "Item request": "purple",
};

function getEventVariant(event = "") {
    const text = event.toLowerCase();
    if (text.includes("approved") || text.includes("issued")) return "success";
    if (text.includes("rejected")) return "danger";
    if (text.includes("submitted")) return "warning";
    return "primary";
}

const columns = [
    {
        header: "Date",
        render: (row) => (
            <span className="text-xs font-medium text-gray-600">
                {new Date(row.date).toLocaleString()}
            </span>
        ),
    },
    {
        header: "Asset",
        render: (row) => (
            <Link
                className="inline-flex items-center gap-1 rounded font-mono text-xs font-bold text-purple-700 hover:text-purple-900 hover:underline focus:outline-none focus:ring-2 focus:ring-purple-500"
                href={row.href}
            >
                {row.asset}
                <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
        ),
    },
    {
        header: "Category",
        accessor: "category",
        render: (row) => (
            <Badge
                outlined
                label={row.category}
                variant={CATEGORY_VARIANTS[row.category] ?? "secondary"}
            />
        ),
    },
    {
        header: "Activity",
        accessor: "event",
        render: (row) => (
            <Badge
                showDot
                outlined
                label={row.event}
                variant={getEventVariant(row.event)}
            />
        ),
    },
    {
        header: "User",
        render: (row) =>
            row.actor ? (
                <span className="inline-flex items-center gap-2 text-xs font-medium text-gray-800">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-purple-100 text-[11px] font-bold text-purple-700">
                        {row.actor.trim().charAt(0).toUpperCase()}
                    </span>
                    {row.actor}
                </span>
            ) : (
                <span className="text-xs text-gray-400">—</span>
            ),
    },
];

export default function TransactionHistorySection({ activity }) {
    return (
        <Card
            padding="p-5 sm:p-6"
            className="overflow-hidden rounded-2xl border border-indigo-100 bg-white shadow-sm transition-all hover:shadow-md"
        >
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-indigo-100 p-3 text-indigo-700">
                        <ClipboardList className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">
                            Recent Recorded Activity
                        </h2>
                        <p className="mt-0.5 text-xs text-gray-500">
                            Latest 10 recorded additions, item requests, approval steps and issuances; not a complete audit history
                        </p>
                    </div>
                </div>

                <Link
                    className="inline-flex items-center gap-1 self-start rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2 text-xs font-bold text-purple-700 transition-colors hover:bg-purple-100 focus:outline-none focus:ring-2 focus:ring-purple-500 sm:self-center"
                    href={`${assetBase()}/item_request`}
                >
                    View item requests
                    <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
            </div>

            {activity.length ? (
                <div className="overflow-x-auto">
                    <Table columns={columns} data={activity} />
                </div>
            ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-purple-50/60 py-10 px-4 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
                        <ClipboardList className="h-6 w-6" />
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-gray-900">
                        No Recorded Activity Yet
                    </h3>
                    <p className="mt-1 max-w-xs text-xs text-gray-500">
                        New inventory additions, item requests, approvals, and issuances will appear here.
                    </p>
                    <Link
                        className="mt-4 inline-flex items-center gap-1 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        href={`${assetBase()}/devices`}
                    >
                        View inventory
                        <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                </div>
            )}
        </Card>
    );
}
