import React from "react";
import { Link } from "@inertiajs/react";
import { Bell, ChevronRight } from "lucide-react";
import Card from "@/app/_components/card";

export default function AlertInventorySection({ alerts }) {
    return (
        <Card padding="p-6" className="rounded-2xl border-gray-200">
            <h2 className="text-lg font-bold text-gray-900">Alerts & Notifications</h2>
            <p className="mt-1 text-xs text-gray-500">Stock and repair counts refer to inventory records.</p>
            {alerts.length ? <ul className="mt-4 space-y-2">{alerts.map((alert) => (
                <li key={alert.label}><Link href={alert.href} className="flex min-h-11 items-center justify-between gap-3 rounded-xl p-2 text-sm text-gray-700 hover:bg-purple-50 focus:outline-none focus:ring-2 focus:ring-purple-500"><span>{alert.label}: <strong>{alert.count.toLocaleString()}</strong></span><ChevronRight className="h-4 w-4 shrink-0" /></Link></li>
            ))}</ul> : <div className="mt-4 text-sm text-gray-500"><Bell className="mb-2 h-5 w-5" /><p>No current alerts.</p><Link className="mt-2 inline-block text-purple-700 underline" href="/accounts/administrator/asset_inventory/parts_and_accessories">Review inventory</Link></div>}
        </Card>
    );
}
