import React from "react";
import { Link } from "@inertiajs/react";
import Card from "@/app/_components/card";
import { Cpu, MapPin, Monitor, Mouse } from "lucide-react";

export default function CardSection({ categories, stations }) {
    const cards = [
        { ...categories.find((item) => item.key === "monitors"), icon: Monitor },
        { ...categories.find((item) => item.key === "system_units"), icon: Cpu },
        { ...categories.find((item) => item.key === "peripherals"), icon: Mouse },
        { label: "Stations", count: stations, assigned: null, href: "/accounts/administrator/asset_inventory/system_unit", icon: MapPin },
    ];
    return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map(({ label, count, assigned, href, icon: Icon }) => (
                <Link key={label} href={href} className="rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500">
                    <Card padding="p-4" className="h-full rounded-2xl border-purple-100 transition-shadow hover:shadow-md">
                        <div className="flex justify-between gap-3">
                            <div><h2 className="text-sm font-semibold text-gray-600">{label}</h2><p className="mt-2 text-3xl font-bold text-gray-900">{count.toLocaleString()}</p></div>
                            <div className="rounded-xl bg-purple-50 p-3 text-purple-700"><Icon className="h-5 w-5" /></div>
                        </div>
                        <p className="mt-4 text-xs text-gray-500">
                            {label === "Stations" ? "Distinct non-empty station names" : assigned === null ? "Units currently in stock; issued count unavailable" : `${assigned.toLocaleString()} assigned`}
                        </p>
                    </Card>
                </Link>
            ))}
        </div>
    );
}
