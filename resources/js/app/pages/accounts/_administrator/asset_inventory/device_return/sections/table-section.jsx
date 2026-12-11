import React from "react";
import { FiAlertCircle, FiEye, FiInbox, FiRotateCcw } from "react-icons/fi";
import Table from "@/app/_components/table";
import Badge from "@/app/_components/badge";
import Button from "@/app/_components/button";
import Pagination from "@/app/_components/pagination";
import {
    RETURN_CONDITION_VARIANTS,
    RETURN_REASON_VARIANTS,
    RETURN_STATUS_VARIANTS,
    formatDate,
} from "./device-return-helpers";

const CATEGORY_LABELS = {
    devices: "Device",
    monitors: "Monitor",
    system_units: "System unit",
    peripherals: "Peripheral",
    parts: "Part",
    other_assets: "Other asset",
};

function EmptyState({ hasFilters, onClearFilters, onCreateClick }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
                <FiInbox className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-semibold text-gray-900">
                {hasFilters ? "No returns match your filters" : "No asset returns yet"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
                {hasFilters
                    ? "Try a different search or clear the filters to see all returns."
                    : "Record an issued asset return to begin tracking its inspection."}
            </p>
            {hasFilters ? (
                <Button
                    variant="secondary"
                    outlined
                    size="sm"
                    className="mt-5"
                    onClick={onClearFilters}
                >
                    Clear filters
                </Button>
            ) : (
                <Button
                    variant="secondary"
                    size="sm"
                    className="mt-5"
                    onClick={onCreateClick}
                >
                    <FiRotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                    Process a return
                </Button>
            )}
        </div>
    );
}

export default function TableSection({
    data = [],
    loading = false,
    error = "",
    meta = null,
    onPageChange,
    hasFilters = false,
    onClearFilters,
    onCreateClick,
    onRetry,
    onView,
    onInspect,
}) {
    const columns = [
        {
            header: "Asset",
            accessor: "assetTag",
            render: (row) => (
                <div>
                    <p className="text-sm font-medium text-gray-900">
                        {row.assetTag || "Unlabeled asset"}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                        {CATEGORY_LABELS[row.assetCategory] || row.assetCategory}
                    </p>
                </div>
            ),
        },
        {
            header: "Returning Employee",
            accessor: "employeeName",
            render: (row) => (
                <div>
                    <p className="text-sm text-gray-700">{row.employeeName || "—"}</p>
                    {row.employeeNumber && (
                        <p className="mt-0.5 text-xs text-gray-500">{row.employeeNumber}</p>
                    )}
                </div>
            ),
        },
        {
            header: "Reason",
            accessor: "reason",
            render: (row) => (
                <Badge
                    outlined
                    label={row.reason}
                    variant={RETURN_REASON_VARIANTS[row.reason] ?? "secondary"}
                />
            ),
        },
        {
            header: "Condition",
            accessor: "condition",
            render: (row) => (
                <Badge
                    label={row.condition}
                    variant={RETURN_CONDITION_VARIANTS[row.condition] ?? "secondary"}
                />
            ),
        },
        {
            header: "Return Date",
            accessor: "createdAt",
            render: (row) => (
                <span className="text-sm text-gray-700">{formatDate(row.createdAt)}</span>
            ),
        },
        {
            header: "Status",
            accessor: "status",
            render: (row) => (
                <Badge
                    outlined
                    showDot
                    label={row.status}
                    variant={RETURN_STATUS_VARIANTS[row.status] ?? "secondary"}
                    className="rounded-full"
                />
            ),
        },
        {
            header: "Actions",
            accessor: "actions",
            render: (row) => {
                const pending = row.status === "Pending Inspection";
                return (
                    <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => (pending ? onInspect?.(row) : onView?.(row))}
                        ariaLabel={`${pending ? "Inspect" : "View"} return for ${row.assetTag || "asset"}`}
                    >
                        <FiEye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="ml-1">{pending ? "Inspect" : "View"}</span>
                    </Button>
                );
            },
        },
    ];

    const showEmpty = !loading && data.length === 0;

    return (
        <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                {error && !loading ? (
                    <div className="flex flex-col items-center px-6 py-12 text-center" role="alert">
                        <FiAlertCircle className="h-8 w-8 text-red-500" aria-hidden="true" />
                        <h3 className="mt-3 text-base font-semibold text-gray-900">
                            Unable to load returns
                        </h3>
                        <p className="mt-1 max-w-lg text-sm text-gray-600">{error}</p>
                        <Button
                            variant="secondary"
                            outlined
                            size="sm"
                            className="mt-5"
                            onClick={onRetry}
                        >
                            Try again
                        </Button>
                    </div>
                ) : showEmpty ? (
                    <EmptyState
                        hasFilters={hasFilters}
                        onClearFilters={onClearFilters}
                        onCreateClick={onCreateClick}
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <Table
                            columns={columns}
                            data={data}
                            isloading={loading}
                            skeletonRows={5}
                        />
                    </div>
                )}
            </div>

            {meta && meta.last_page > 1 && !loading && !error && (
                <Pagination data={meta} onPageChange={onPageChange} />
            )}
        </div>
    );
}
