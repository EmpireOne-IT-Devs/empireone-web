import React from "react";
import { Link } from "@inertiajs/react";
import { motion } from "framer-motion";
import { ArrowUpRight, Cpu, MapPin, Monitor, Mouse } from "lucide-react";
import Card from "@/app/_components/card";
import { fadeUp, staggerContainer } from "@/lib/animations";
import { assetBase } from "../../_lib/asset-helpers";

const CARD_THEMES = {
    monitors: {
        surface: "border-teal-200 bg-gradient-to-br from-teal-50 via-emerald-50/70 to-white",
        label: "text-teal-800",
        iconWrap: "bg-teal-600 text-white shadow-sm",
        pill: "border border-teal-200 bg-teal-100/80 text-teal-800",
        ring: "focus:ring-teal-500",
    },
    system_units: {
        surface: "border-blue-200 bg-gradient-to-br from-blue-50 via-indigo-50/70 to-white",
        label: "text-blue-800",
        iconWrap: "bg-blue-600 text-white shadow-sm",
        pill: "border border-blue-200 bg-blue-100/80 text-blue-800",
        ring: "focus:ring-blue-500",
    },
    peripherals: {
        surface: "border-rose-200 bg-gradient-to-br from-rose-50 via-pink-50/70 to-white",
        label: "text-rose-800",
        iconWrap: "bg-rose-600 text-white shadow-sm",
        pill: "border border-rose-200 bg-rose-100/80 text-rose-800",
        ring: "focus:ring-rose-500",
    },
    stations: {
        surface: "border-amber-200 bg-gradient-to-br from-amber-50 via-yellow-50/70 to-white",
        label: "text-amber-900",
        iconWrap: "bg-amber-500 text-white shadow-sm",
        pill: "border border-amber-200 bg-amber-100/80 text-amber-900",
        ring: "focus:ring-amber-500",
    },
};

export default function CardSection({ categories, stations }) {
    const cards = [
        { ...categories.find((item) => item.key === "monitors"), themeKey: "monitors", icon: Monitor },
        { ...categories.find((item) => item.key === "system_units"), themeKey: "system_units", icon: Cpu },
        { ...categories.find((item) => item.key === "peripherals"), themeKey: "peripherals", icon: Mouse },
        {
            key: "stations",
            themeKey: "stations",
            label: "Stations",
            count: stations,
            assigned: null,
            href: `${assetBase()}/system_unit`,
            icon: MapPin,
        },
    ];

    return (
        <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
            {cards.map(({ label, count = 0, owned, assigned, issued, legacyAssigned, href, icon: Icon, themeKey }) => {
                const theme = CARD_THEMES[themeKey] ?? CARD_THEMES.monitors;
                const displayCount = owned ?? count;
                const badgeText =
                    label === "Stations"
                        ? "Distinct station names"
                        : label === "System Units" && legacyAssigned
                          ? `${legacyAssigned.toLocaleString()} legacy assigned`
                        : issued !== undefined && issued !== null
                          ? `${issued.toLocaleString()} issued · ${displayCount.toLocaleString()} owned`
                        : assigned === null
                          ? `${displayCount.toLocaleString()} owned`
                          : `${assigned.toLocaleString()} assigned`;

                return (
                    <motion.div
                        key={label}
                        variants={fadeUp}
                        whileHover={{ y: -3 }}
                        transition={{ type: "spring", stiffness: 300, damping: 25 }}
                    >
                        <Link
                            href={href}
                            className={`group block h-full rounded-2xl focus:outline-none focus:ring-2 ${theme.ring}`}
                        >
                            <Card
                                padding="p-5"
                                className={`h-full justify-between rounded-2xl ${theme.surface} transition-shadow hover:shadow-md`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <h2 className={`text-sm font-bold ${theme.label}`}>
                                            {label}
                                        </h2>
                                        <p className="mt-2 text-3xl font-bold text-gray-900">
                                            {displayCount.toLocaleString()}
                                        </p>
                                    </div>
                                    <div className={`rounded-xl p-3 ${theme.iconWrap}`}>
                                        <Icon className="h-5 w-5" />
                                    </div>
                                </div>

                                <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                                    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${theme.pill}`}>
                                        {badgeText}
                                    </span>
                                    <ArrowUpRight className="h-4 w-4 text-gray-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-gray-700" />
                                </div>
                            </Card>
                        </Link>
                    </motion.div>
                );
            })}
        </motion.div>
    );
}
