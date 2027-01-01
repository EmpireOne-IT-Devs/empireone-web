import React from "react";
import { Link } from "@inertiajs/react";
import {
    AlertTriangle,
    Bell,
    CheckCircle2,
    ChevronRight,
    ClipboardList,
    FileCheck2,
    Package,
} from "lucide-react";
import Card from "@/app/_components/card";
import { assetBase } from "../../_lib/asset-helpers";

function getAlertStyle(label = "") {
    const text = label.toLowerCase();
    if (text.includes("stock")) {
        return {
            icon: Package,
            surface: "border-rose-100 bg-rose-50/70 hover:bg-rose-100/70",
            iconWrap: "bg-rose-100 text-rose-600",
            badge: "bg-rose-600 text-white",
            ring: "focus:ring-rose-500",
        };
    }
    if (text.includes("attention") || text.includes("repair")) {
        return {
            icon: AlertTriangle,
            surface: "border-amber-100 bg-amber-50/70 hover:bg-amber-100/70",
            iconWrap: "bg-amber-100 text-amber-700",
            badge: "bg-amber-500 text-white",
            ring: "focus:ring-amber-500",
        };
    }
    if (text.includes("acknowledgment") || text.includes("form")) {
        return {
            icon: FileCheck2,
            surface: "border-purple-100 bg-purple-50/70 hover:bg-purple-100/70",
            iconWrap: "bg-purple-100 text-purple-700",
            badge: "bg-purple-600 text-white",
            ring: "focus:ring-purple-500",
        };
    }
    return {
        icon: ClipboardList,
        surface: "border-blue-100 bg-blue-50/70 hover:bg-blue-100/70",
        iconWrap: "bg-blue-100 text-blue-700",
        badge: "bg-blue-600 text-white",
        ring: "focus:ring-blue-500",
    };
}

export default function AlertInventorySection({ alerts }) {
    return (
        <Card
            padding="p-5 sm:p-6"
            className="overflow-hidden rounded-2xl border border-rose-100 bg-white shadow-sm transition-all hover:shadow-md"
        >
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">
                        Alerts & Notifications
                    </h2>
                    <p className="mt-0.5 text-xs text-gray-500">
                        Stock and repair counts refer to inventory records
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <span
                        className={`flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-xs font-bold ${
                            alerts.length
                                ? "bg-rose-100 text-rose-700"
                                : "bg-emerald-100 text-emerald-700"
                        }`}
                    >
                        {alerts.length}
                    </span>
                    <div className="rounded-xl bg-rose-100 p-2.5 text-rose-600">
                        <Bell className="h-4 w-4" />
                    </div>
                </div>
            </div>

            {alerts.length ? (
                <ul className="mt-4 space-y-2.5">
                    {alerts.map((alert) => {
                        const style = getAlertStyle(alert.label);
                        const Icon = style.icon;

                        return (
                            <li key={alert.label}>
                                <Link
                                    href={alert.href}
                                    className={`group flex min-h-11 items-center justify-between gap-3 rounded-xl border p-3 transition-colors focus:outline-none focus:ring-2 ${style.surface} ${style.ring}`}
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div className={`shrink-0 rounded-xl p-2 ${style.iconWrap}`}>
                                            <Icon className="h-4 w-4" />
                                        </div>
                                        <span className="truncate text-sm font-medium text-gray-800">
                                            {alert.label}
                                        </span>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-2">
                                        <span
                                            className={`inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-xs font-bold ${style.badge}`}
                                        >
                                            {alert.count.toLocaleString()}
                                        </span>
                                        <ChevronRight className="h-4 w-4 text-gray-400 transition-transform group-hover:translate-x-0.5 group-hover:text-gray-700" />
                                    </div>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-200 bg-gradient-to-br from-emerald-50/70 to-teal-50/70 p-6 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                        <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-gray-900">
                        All Clear — No Current Alerts
                    </h3>
                    <p className="mt-1 text-xs text-gray-600">
                        Stock thresholds, repair queues, and pending approvals are healthy.
                    </p>
                    <Link
                        className="mt-3 inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-purple-700 shadow-sm ring-1 ring-purple-200 transition-colors hover:bg-purple-50 focus:outline-none focus:ring-2 focus:ring-purple-500"
                        href={`${assetBase()}/parts_and_accessories`}
                    >
                        Review inventory
                        <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                </div>
            )}
        </Card>
    );
}
