
import React from "react";
import { Link } from "@inertiajs/react";
import {
    Boxes,
    TrendingUp,
    Wallet,
    Package,
    UserCheck,
    AlertTriangle,
    Info,
    Inspect,
    Trash2,
} from "lucide-react";
import Card from "@/app/_components/card";
import { formatMoney } from "../../devices/sections/device-helpers";

const categoryColors = [
    {
        bar: "bg-purple-500",
        text: "text-purple-700",
        bg: "bg-purple-50",
    },
    {
        bar: "bg-blue-500",
        text: "text-blue-700",
        bg: "bg-blue-50",
    },
    {
        bar: "bg-emerald-500",
        text: "text-emerald-700",
        bg: "bg-emerald-50",
    },
    {
        bar: "bg-orange-500",
        text: "text-orange-700",
        bg: "bg-orange-50",
    },
    {
        bar: "bg-pink-500",
        text: "text-pink-700",
        bg: "bg-pink-50",
    },
    {
        bar: "bg-cyan-500",
        text: "text-cyan-700",
        bg: "bg-cyan-50",
    },
];

export default function StatisticCardSection({ data, currency }) {
    const total = data.ownedUnits ?? data.categories.reduce(
        (sum, item) => sum + (item.owned ?? item.count),
        0,
    );

    const recordedValues = [
        {
            label: "Current Stock Value",
            value: formatMoney(data.stockValue, currency),
            icon: Package,
            color: "text-blue-600",
            bg: "bg-blue-50",
        },
        {
            label: "Assigned Individual Assets",
            value: formatMoney(data.assignedValue, currency),
            icon: UserCheck,
            color: "text-emerald-600",
            bg: "bg-emerald-50",
        },
        {
            label: "Assets Needing Attention",
            value: formatMoney(data.attentionValue, currency),
            icon: AlertTriangle,
            color: "text-orange-600",
            bg: "bg-orange-50",
        },
        {
            label: "Issued Stock Value",
            value: formatMoney(data.issuedStockValue ?? 0, currency),
            icon: Boxes,
            color: "text-purple-600",
            bg: "bg-purple-50",
        },
        {
            label: "Pending Inspection",
            value: formatMoney(data.pendingInspectionValue ?? 0, currency),
            icon: Inspect,
            color: "text-pink-600",
            bg: "bg-pink-50",
        },
        {
            label: "Pending Disposal",
            value: formatMoney(data.pendingDisposalValue ?? 0, currency),
            icon: Trash2,
            color: "text-cyan-600",
            bg: "bg-cyan-50",
        },
    ];

    return (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">

            {/* Asset Distribution */}
            <Card
                padding="p-5 sm:p-6"
                className="overflow-hidden rounded-2xl border border-purple-100 bg-white shadow-sm transition-all hover:shadow-md"
            >
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">
                            Asset Distribution
                        </h2>
                        <p className="mt-1 text-xs text-gray-500">
                            Overview of registered assets
                        </p>
                    </div>

                    <div className="rounded-xl bg-purple-100 p-3">
                        <Boxes className="h-5 w-5 text-purple-700" />
                    </div>
                </div>

                <div className="mt-5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 p-4 text-white">
                    <p className="text-xs font-medium text-purple-100">
                        Total Company-Owned Units
                    </p>
                    <div className="mt-1 flex items-end justify-between">
                        <h3 className="text-3xl font-bold">
                            {total.toLocaleString()}
                        </h3>
                        <Boxes className="h-8 w-8 text-white/40" />
                    </div>
                </div>

                <div className="mt-5 space-y-4">
                    {data.categories.map((item, index) => {
                        const owned = item.owned ?? item.count;
                        const percentage = total
                            ? Math.round((owned / total) * 100)
                            : 0;

                        const color =
                            categoryColors[index % categoryColors.length];

                        return (
                            <Link
                                key={item.key}
                                href={item.href}
                                className="group block rounded-lg p-1 -m-1 focus:outline-none focus:ring-2 focus:ring-purple-500"
                            >
                                <div className="mb-2 flex items-center justify-between gap-3">
                                    <span className="text-sm font-medium text-gray-700 transition-colors group-hover:text-purple-700">
                                        {item.label}
                                    </span>

                                    <span className="text-sm font-bold text-gray-900">
                                        {owned.toLocaleString()}
                                        <span className="ml-1 text-xs font-normal text-gray-400">
                                            ({percentage}%)
                                        </span>
                                    </span>
                                </div>

                                <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                                    <div
                                        className={`h-full rounded-full transition-all duration-500 ${color.bar}`}
                                        style={{
                                            width: `${percentage}%`,
                                        }}
                                    />
                                </div>
                            </Link>
                        );
                    })}
                </div>

                <p className="mt-5 border-t border-gray-100 pt-3 text-xs text-gray-400">
                    Owned counts include issued, inspection and disposal units.
                </p>
            </Card>

            {/* Asset Value Growth */}
            <Card
                padding="p-5 sm:p-6"
                className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm transition-all hover:shadow-md"
            >
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">
                            Asset Value Growth
                        </h2>
                        <p className="mt-1 text-xs text-gray-500">
                            Historical asset valuation
                        </p>
                    </div>

                    <div className="rounded-xl bg-blue-100 p-3">
                        <TrendingUp className="h-5 w-5 text-blue-700" />
                    </div>
                </div>

                <div className="mt-5 flex min-h-[250px] flex-col items-center justify-center rounded-2xl border border-dashed border-blue-200 bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-6 text-center">
                    <div className="rounded-2xl bg-white p-4 shadow-sm">
                        <TrendingUp className="h-9 w-9 text-blue-600" />
                    </div>

                    <h3 className="mt-4 text-base font-bold text-gray-800">
                        No Historical Data Yet
                    </h3>

                    <p className="mt-2 max-w-xs text-sm leading-relaxed text-gray-500">
                        Historical value snapshots are not recorded yet.
                        Asset growth trends will become available once
                        periodic valuation tracking is implemented.
                    </p>

                    <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1.5 text-xs font-bold text-blue-700">
                        <Info className="h-3.5 w-3.5" />
                        Tracking unavailable
                    </span>
                </div>

                <div className="mt-4 rounded-xl bg-gray-50 p-3">
                    <p className="text-xs leading-relaxed text-gray-500">
                        Current prices and stock quantities cannot reliably
                        reconstruct historical asset values.
                    </p>
                </div>
            </Card>

            {/* Recorded Values */}
            <Card
                padding="p-5 sm:p-6"
                className="overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm transition-all hover:shadow-md"
            >
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900">
                            Recorded Values
                        </h2>
                        <p className="mt-1 text-xs text-gray-500">
                            Current financial overview
                        </p>
                    </div>

                    <div className="rounded-xl bg-emerald-100 p-3">
                        <Wallet className="h-5 w-5 text-emerald-700" />
                    </div>
                </div>

                <div className="mt-5 space-y-3">
                    {recordedValues.map((item, index) => {
                        const Icon = item.icon;
                        const unavailable =
                            item.value === "Unavailable";

                        return (
                            <div
                                key={item.label}
                                className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-white p-3 transition-all hover:border-gray-200 hover:bg-gray-50"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <div
                                        className={`shrink-0 rounded-lg p-2 ${item.bg}`}
                                    >
                                        <Icon
                                            className={`h-4 w-4 ${item.color}`}
                                        />
                                    </div>

                                    <span className="text-xs font-medium text-gray-600">
                                        {item.label}
                                    </span>
                                </div>

                                <span
                                    className={`shrink-0 text-right text-sm font-bold ${
                                        unavailable
                                            ? "text-gray-400"
                                            : item.color
                                    }`}
                                >
                                    {item.value}
                                </span>
                            </div>
                        );
                    })}
                </div>

                <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-3">
                    <div className="flex items-start gap-2">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <p className="text-xs leading-relaxed text-amber-800">
                            Values are partial and exclude missing prices
                            and system units. Stock uses current quantity
                            × unit price; assigned value excludes issued
                            stock.
                        </p>
                    </div>
                </div>
            </Card>
        </div>
    );
}
