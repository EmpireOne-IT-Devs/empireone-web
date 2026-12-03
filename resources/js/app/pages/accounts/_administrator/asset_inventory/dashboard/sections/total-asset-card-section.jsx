import React from "react";
import Card from "@/app/_components/card";
import { formatMoney } from "../../devices/sections/device-helpers";

export default function TotalAssetCardSection({ data, currency }) {
    return (
        <Card padding="p-6" className="rounded-2xl border-gray-200">
            <h2 className="text-sm font-bold text-gray-900">Current Recorded Asset Value</h2>
            <p className="mt-2 text-3xl font-bold text-purple-700">{formatMoney(data.value, currency)}</p>
            <p className="mt-3 text-xs text-gray-600">Partial value: excludes issued stock and {data.missingPrices.toLocaleString()} current units without a recorded price, including system units.</p>
            <ul className="mt-4 space-y-1 text-xs text-gray-600">
                {data.categories.map((item) => <li key={item.key} className="flex justify-between gap-2"><span>{item.label}</span><span>{item.value === null ? "Unavailable" : formatMoney(item.value, currency)}</span></li>)}
            </ul>
            <p className="mt-4 text-xs text-gray-500">Updated {new Date(data.updatedAt).toLocaleString()}</p>
        </Card>
    );
}
