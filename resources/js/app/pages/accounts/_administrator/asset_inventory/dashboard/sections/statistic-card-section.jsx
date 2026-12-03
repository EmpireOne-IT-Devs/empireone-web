import React from "react";
import { Link } from "@inertiajs/react";
import Card from "@/app/_components/card";
import { formatMoney } from "../../devices/sections/device-helpers";

export default function StatisticCardSection({ data, currency }) {
    const total = data.categories.reduce((sum, item) => sum + item.count, 0);
    return (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <Card padding="p-6" className="rounded-2xl border-gray-200">
                <h2 className="text-lg font-bold text-gray-900">Asset Distribution</h2>
                <p className="mt-1 text-xs text-gray-500">{total.toLocaleString()} current units; stock categories use quantities</p>
                <ul className="mt-4 space-y-3">
                    {data.categories.map((item) => (
                        <li key={item.key}><Link href={item.href} className="flex justify-between gap-4 text-sm text-gray-700 hover:text-purple-700"><span>{item.label}</span><span>{item.count.toLocaleString()} ({total ? Math.round(item.count / total * 100) : 0}%)</span></Link></li>
                    ))}
                </ul>
            </Card>
            <Card padding="p-6" className="rounded-2xl border-gray-200">
                <h2 className="text-lg font-bold text-gray-900">Asset Value Growth</h2>
                <p className="mt-4 text-sm text-gray-600">Unavailable: historical value snapshots are not recorded. Current prices and stock cannot reconstruct past values reliably.</p>
            </Card>
            <Card padding="p-6" className="rounded-2xl border-gray-200">
                <h2 className="text-lg font-bold text-gray-900">Recorded Values</h2>
                <dl className="mt-4 space-y-3 text-sm">
                    <div className="flex justify-between gap-3"><dt>Current stock value</dt><dd className="font-semibold">{formatMoney(data.stockValue, currency)}</dd></div>
                    <div className="flex justify-between gap-3"><dt>Assigned individual assets</dt><dd className="font-semibold">{formatMoney(data.assignedValue, currency)}</dd></div>
                    <div className="flex justify-between gap-3"><dt>Assets needing attention</dt><dd className="font-semibold">{formatMoney(data.attentionValue, currency)}</dd></div>
                    <div className="flex justify-between gap-3"><dt>Issued stock value</dt><dd>Unavailable</dd></div>
                    <div className="flex justify-between gap-3"><dt>Purchases this month</dt><dd>Unavailable</dd></div>
                    <div className="flex justify-between gap-3"><dt>Month-start change</dt><dd>Unavailable</dd></div>
                </dl>
                <p className="mt-4 text-xs text-gray-500">Values are partial and exclude missing prices and system units. Stock uses current quantity × unit price; assigned value excludes issued stock.</p>
            </Card>
        </div>
    );
}
