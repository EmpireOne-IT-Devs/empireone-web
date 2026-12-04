import React from "react";
import { Boxes, RefreshCw } from "lucide-react";
import Button from "@/app/_components/button";
import Select from "@/app/_components/select";

export default function HeaderSection({
    loading = false,
    onRefresh,
    updatedAt,
    locationFilter = "",
    onLocationChange,
    locations = [],
}) {
    const locationOptions = [
        { label: "All locations", value: "" },
        ...locations.map((location) => ({ label: location.name, value: String(location.id) })),
        { label: "Unassigned", value: "unassigned" },
    ];

    return (
        <div className="flex flex-col gap-4 rounded-2xl border border-purple-100 bg-gradient-to-r from-white via-purple-50/40 to-indigo-50/50 p-4 shadow-sm sm:p-5 md:flex-col lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5 sm:items-center">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white shadow-sm">
                    <Boxes className="h-6 w-6" />
                </div>
                <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
                            Inventory Dashboard
                        </h1>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Auto-sync · 30s
                        </span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-600 sm:text-sm">
                        Current inventory overview · refreshes every 30 seconds while visible
                        {updatedAt ? ` · Last synced ${new Date(updatedAt).toLocaleTimeString()}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                        Asset metrics follow the selected location; request and approval activity remains company-wide.
                    </p>
                </div>
            </div>

            <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end md:justify-end lg:w-auto lg:shrink-0">
                <div className="w-full sm:w-52">
                    <Select
                        keyboardNavigation
                        label="Location"
                        name="dashboard_location_filter"
                        options={locationOptions}
                        value={locationFilter}
                        onChange={onLocationChange}
                    />
                </div>
                <div className="flex items-center gap-2 self-end sm:self-center">
                    {loading && (
                        <span role="status" className="text-xs font-medium text-purple-700">
                            Refreshing…
                        </span>
                    )}
                    {onRefresh && (
                        <Button
                            size="sm"
                            variant="secondary"
                            outlined
                            onClick={onRefresh}
                            loading={loading}
                            ariaLabel="Refresh inventory dashboard"
                        >
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                            Refresh
                        </Button>
                    )}
                </div>
            </div>
        </div>
    );
}
