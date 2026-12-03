import React from "react";
import { Link } from "@inertiajs/react";
import { ClipboardList } from "lucide-react";
import Table from "@/app/_components/table";

const columns = [
    { header: "Date", render: (row) => new Date(row.date).toLocaleString() },
    { header: "Asset", render: (row) => <Link className="text-purple-700 hover:underline" href={row.href}>{row.asset}</Link> },
    { header: "Category", accessor: "category" },
    { header: "Activity", accessor: "event" },
    { header: "User", render: (row) => row.actor || "—" },
];

export default function TransactionHistorySection({ activity }) {
    return (
        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">Recent Recorded Activity</h2>
            <p className="mb-4 text-xs text-gray-500">Latest 10 recorded additions, item requests, approval steps and issuances; not a complete audit history.</p>
            {activity.length ? <Table columns={columns} data={activity} /> : <div className="py-8 text-center text-sm text-gray-500"><ClipboardList className="mx-auto mb-2 h-6 w-6" /><p>No recorded activity yet.</p><Link className="mt-2 inline-block text-purple-700 underline" href="/accounts/administrator/asset_inventory/devices">View inventory</Link></div>}
            <Link className="mt-4 inline-block text-sm font-semibold text-purple-700 hover:underline" href="/accounts/administrator/asset_inventory/item_request">View item requests</Link>
        </section>
    );
}
