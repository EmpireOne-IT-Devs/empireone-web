import React from "react";
import { Link } from "@inertiajs/react";
import { Clock, Info, Wallet } from "lucide-react";
import Card from "@/app/_components/card";
import { formatMoney } from "../../devices/sections/device-helpers";

const CATEGORY_DOTS = {
    monitors: "bg-teal-500",
    system_units: "bg-blue-500",
    peripherals: "bg-rose-500",
    devices: "bg-indigo-500",
    parts: "bg-amber-500",
    other_assets: "bg-purple-500",
};

export default function TotalAssetCardSection({ data, currency }) {
    return (
        <Card
            padding="p-5 sm:p-6"
            className="overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm transition-all hover:shadow-md"
        >
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-bold text-gray-900">
                        Current Recorded Asset Value
                    </h2>
                    <p className="mt-0.5 text-xs text-gray-500">
                        Aggregated valuation by category
                    </p>
                </div>
                <div className="rounded-xl bg-emerald-100 p-3 text-emerald-700">
                    <Wallet className="h-5 w-5" />
                </div>
            </div>

            <div className="mt-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 p-4 text-white shadow-sm">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-emerald-100">
                        Total Recorded Value ({currency})
                    </span>
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-medium text-white">
                        Partial
                    </span>
                </div>
                <p className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
                    {formatMoney(data.value, currency)}
                </p>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50/80 p-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p className="text-xs leading-relaxed text-amber-900">
                    Includes company-owned stock and issued, inspection and disposal units.{" "}
                    <span className="font-bold">
                        {data.missingPrices.toLocaleString()}
                    </span>{" "}
                    of {data.ownedUnits?.toLocaleString() ?? "all"} owned units have no recorded price, including system units.
                </p>
            </div>

            <ul className="mt-4 divide-y divide-gray-100">
                {data.categories.map((item) => {
                    const dotColor = CATEGORY_DOTS[item.key] ?? "bg-purple-500";
                    const unavailable = item.value === null;

                    return (
                        <li key={item.key} className="py-2.5 first:pt-0 last:pb-0">
                            <Link
                                href={item.href}
                                className="flex items-center justify-between gap-3 rounded-lg px-1 py-0.5 text-xs transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-purple-500"
                            >
                                <span className="flex items-center gap-2 font-medium text-gray-700">
                                    <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
                                    {item.label}
                                </span>
                                <span
                                    className={`font-bold ${
                                        unavailable ? "text-gray-400" : "text-gray-900"
                                    }`}
                                >
                                    {unavailable
                                        ? "Unavailable"
                                        : formatMoney(item.value, currency)}
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ul>

            <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-emerald-600" />
                    Updated {new Date(data.updatedAt).toLocaleString()}
                </span>
                <span className="font-medium text-emerald-700">
                    {currency === "PHP" ? "PHP (₱)" : "USD ($)"}
                </span>
            </div>
        </Card>
    );
}
