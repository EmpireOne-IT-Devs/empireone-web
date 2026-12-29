import React, { useState } from "react";
import { useSelector } from "react-redux";

const STAT_ITEMS = [
    {
        key: "total",
        label: "Total",
        bgActive: "bg-blue-50 border-blue-400 ring-2 ring-blue-200",
        bgIdle: "bg-blue-50/50 border-blue-200/80 hover:border-blue-300 hover:bg-blue-50",
        text: "text-blue-700",
        countText: "text-blue-900",
        iconBg: "bg-blue-100 text-blue-600",
        barColor: "bg-blue-500",
        icon: (
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
            />
        ),
    },
    {
        key: "pending",
        label: "Pending",
        bgActive: "bg-yellow-50 border-yellow-400 ring-2 ring-yellow-200",
        bgIdle: "bg-yellow-50/50 border-yellow-200/80 hover:border-yellow-300 hover:bg-yellow-50",
        text: "text-yellow-700",
        countText: "text-yellow-900",
        iconBg: "bg-yellow-100 text-yellow-600",
        barColor: "bg-yellow-400",
        icon: (
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
            />
        ),
    },
    {
        key: "approved",
        label: "Approved",
        bgActive: "bg-green-50 border-green-400 ring-2 ring-green-200",
        bgIdle: "bg-green-50/50 border-green-200/80 hover:border-green-300 hover:bg-green-50",
        text: "text-green-700",
        countText: "text-green-900",
        iconBg: "bg-green-100 text-green-600",
        barColor: "bg-green-500",
        icon: (
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
            />
        ),
    },
    {
        key: "declined",
        label: "Declined",
        bgActive: "bg-red-50 border-red-400 ring-2 ring-red-200",
        bgIdle: "bg-red-50/50 border-red-200/80 hover:border-red-300 hover:bg-red-50",
        text: "text-red-700",
        countText: "text-red-900",
        iconBg: "bg-red-100 text-red-600",
        barColor: "bg-red-500",
        icon: (
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
            />
        ),
    },
    {
        key: "re_uploaded",
        label: "Re-Uploaded",
        bgActive: "bg-purple-50 border-purple-400 ring-2 ring-purple-200",
        bgIdle: "bg-purple-50/50 border-purple-200/80 hover:border-purple-300 hover:bg-purple-50",
        text: "text-purple-700",
        countText: "text-purple-900",
        iconBg: "bg-purple-100 text-purple-600",
        barColor: "bg-purple-500",
        icon: (
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
            />
        ),
    },
];

const SEGMENT_KEYS = ["approved", "re_uploaded", "pending", "declined"];

function ExternalArrow() {
    return (
        <svg
            aria-hidden="true"
            className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
            />
        </svg>
    );
}

export default function StatsSection({ activeStatus, onFilterChange }) {
    const { documents_stats } = useSelector((store) => store.applicants);
    const { data } = useSelector((store) => store.app);

    const [internalStatus, setInternalStatus] = useState("total");
    const [hoveredKey, setHoveredKey] = useState(null);

    const currentStatus =
        activeStatus !== undefined ? activeStatus : internalStatus;

    const counts = {
        total: Number(documents_stats?.total ?? 0),
        pending: Number(documents_stats?.pending ?? 0),
        approved: Number(documents_stats?.approved ?? 0),
        declined: Number(documents_stats?.declined ?? 0),
        re_uploaded: Number(documents_stats?.re_uploaded ?? 0),
    };

    const total = counts.total;
    const getPercent = (value) =>
        total > 0 ? Math.round((value / total) * 100) : 0;

    // Raw sum guards the stacked bar against overflowing 100% if statuses overlap
    const segmentSum = SEGMENT_KEYS.reduce((acc, key) => acc + counts[key], 0);
    const barDenominator = Math.max(total, segmentSum);

    const handleSelect = (key) => {
        const next = key !== "total" && currentStatus === key ? "total" : key;
        if (activeStatus === undefined) {
            setInternalStatus(next);
        }
        onFilterChange?.(next);
    };

    const isFocusedKey = (key) => {
        if (hoveredKey && hoveredKey !== "total") return hoveredKey === key;
        if (currentStatus && currentStatus !== "total") {
            return currentStatus === key;
        }
        return true;
    };

    const docs = data?.user?.is_has_documents;
    const userId = data?.user?.id;
    const jobOfferId = docs?.job_offer?.id;
    const isJobOfferPending =
        String(docs?.job_offer?.status ?? "")
            .trim()
            .toLowerCase() === "pending";
    const finalStatus = docs?.final_status;

    const actionLinks = [
        jobOfferId && {
            key: "job_offer",
            title: "Job Offer",
            subtitle: "Review & respond",
            href: `/accounts/applicant/job_offers/${jobOfferId}`,
            classes:
                "bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-500",
            subTextClasses: "text-blue-100",
            icon: (
                <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 0 0 .75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 0 0-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0 1 12 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 0 1-.673-.38m0 0A2.18 2.18 0 0 1 3 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 0 1 3.413-.387m7.5 0V5.25A2.25 2.25 0 0 0 13.5 3h-3a2.25 2.25 0 0 0-2.25 2.25v.894m7.5 0a48.667 48.667 0 0 0-7.5 0"
                />
            ),
        },
        finalStatus &&
            userId &&
            !isJobOfferPending && {
                key: "contract",
                title: "Contract",
                subtitle: "Read terms & sign",
                href: `/accounts/my_documents/${userId}/contract`,
                classes:
                    "bg-indigo-600 text-white hover:bg-indigo-700 focus-visible:ring-indigo-500",
                subTextClasses: "text-indigo-100",
                icon: (
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10"
                    />
                ),
            },
        finalStatus &&
            userId && {
                key: "onboarding",
                title: "Onboarding Documents",
                subtitle: "Complete requirements",
                href: `/accounts/my_documents/${userId}/onboarding`,
                classes:
                    "bg-purple-600 text-white hover:bg-purple-700 focus-visible:ring-purple-500",
                subTextClasses: "text-purple-100",
                icon: (
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25Z"
                    />
                ),
            },
    ].filter(Boolean);

    const activeLabel = STAT_ITEMS.find((s) => s.key === currentStatus)?.label;

    return (
        <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
            {/* Header + Completion summary */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                    <h3 className="text-sm font-semibold text-gray-800">
                        Document Status
                    </h3>
                    {currentStatus !== "total" && (
                        <button
                            type="button"
                            onClick={() => handleSelect("total")}
                            className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700 transition hover:bg-gray-200"
                        >
                            <span>Filter: {activeLabel}</span>
                            <span aria-hidden="true">×</span>
                        </button>
                    )}
                </div>

                <span className="text-xs font-medium tabular-nums text-gray-500">
                    <span className="font-semibold text-green-700">
                        {getPercent(counts.approved)}%
                    </span>{" "}
                    approved
                </span>
            </div>

            {/* Interactive stacked progress bar */}
            <div
                className="mb-4 flex h-2.5 w-full overflow-hidden rounded-full bg-gray-100"
                role="group"
                aria-label="Document status distribution"
            >
                {SEGMENT_KEYS.map((key) => {
                    const item = STAT_ITEMS.find((s) => s.key === key);
                    const width =
                        barDenominator > 0
                            ? (counts[key] / barDenominator) * 100
                            : 0;
                    if (width === 0) return null;

                    return (
                        <button
                            key={key}
                            type="button"
                            onClick={() => handleSelect(key)}
                            onMouseEnter={() => setHoveredKey(key)}
                            onMouseLeave={() => setHoveredKey(null)}
                            title={`${item.label}: ${counts[key]} (${getPercent(counts[key])}%)`}
                            aria-label={`Filter by ${item.label}: ${counts[key]}`}
                            style={{ width: `${width}%` }}
                            className={`${item.barColor} h-full cursor-pointer transition-all duration-300 ease-out focus:outline-none ${
                                isFocusedKey(key) ? "opacity-100" : "opacity-30"
                            }`}
                        />
                    );
                })}
            </div>

            {/* Interactive stat cards */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                {STAT_ITEMS.map((item) => {
                    const value = counts[item.key];
                    const percent =
                        item.key === "total" ? 100 : getPercent(value);
                    const isActive = currentStatus === item.key;
                    const isHighlighted = hoveredKey === item.key;

                    return (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => handleSelect(item.key)}
                            onMouseEnter={() => setHoveredKey(item.key)}
                            onMouseLeave={() => setHoveredKey(null)}
                            aria-pressed={isActive}
                            className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-3 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
                                isActive || isHighlighted
                                    ? `${item.bgActive} -translate-y-0.5 shadow-md`
                                    : `${item.bgIdle} shadow-sm hover:-translate-y-0.5 hover:shadow`
                            }`}
                        >
                            <div className="flex w-full items-center justify-between gap-2">
                                <span
                                    className={`text-xs font-semibold ${item.text}`}
                                >
                                    {item.label}
                                </span>
                                <span
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105 ${item.iconBg}`}
                                >
                                    <svg
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        strokeWidth={1.75}
                                        stroke="currentColor"
                                    >
                                        {item.icon}
                                    </svg>
                                </span>
                            </div>

                            <div className="mt-2 flex items-baseline justify-between gap-2">
                                <span
                                    className={`text-2xl font-bold tabular-nums leading-none ${item.countText}`}
                                >
                                    {value}
                                </span>
                                {item.key !== "total" && (
                                    <span
                                        className={`text-xs font-medium tabular-nums opacity-80 ${item.text}`}
                                    >
                                        {percent}%
                                    </span>
                                )}
                            </div>

                            <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/80">
                                <div
                                    style={{
                                        width: `${total > 0 ? percent : 0}%`,
                                    }}
                                    className={`${item.barColor} h-full rounded-full transition-all duration-500 ease-out`}
                                />
                            </div>
                        </button>
                    );
                })}
            </div>

            {/* Action links */}
            {docs && actionLinks.length > 0 && (
                <div className="mt-4 border-t border-gray-100 pt-4">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Your Employment Documents
                        </span>
                        {finalStatus && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                {finalStatus}
                            </span>
                        )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {actionLinks.map((action) => (
                            <a
                                key={action.key}
                                href={action.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`group flex items-center justify-between gap-3 rounded-xl px-4 py-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.98] ${action.classes}`}
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
                                        <svg
                                            aria-hidden="true"
                                            className="h-5 w-5"
                                            fill="none"
                                            viewBox="0 0 24 24"
                                            strokeWidth={1.75}
                                            stroke="currentColor"
                                        >
                                            {action.icon}
                                        </svg>
                                    </span>
                                    <div className="min-w-0">
                                        <div className="truncate text-sm font-semibold leading-tight">
                                            {action.title}
                                        </div>
                                        <div
                                            className={`truncate text-xs ${action.subTextClasses}`}
                                        >
                                            {action.subtitle}
                                        </div>
                                    </div>
                                </div>
                                <ExternalArrow />
                            </a>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}
