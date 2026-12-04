import React from "react";
import { FiInbox } from "react-icons/fi";
import Table from "@/app/_components/table";
import Badge from "@/app/_components/badge";
import Button from "@/app/_components/button";
import Pagination from "@/app/_components/pagination";
import AssetRowActions from "../../_components/asset-row-actions";
import {
    AVAILABILITY_VARIANTS,
    DEVICE_STATUS_VARIANTS,
    DEVICE_TYPE_VARIANTS,
    INVENTORY_CATEGORIES,
    formatDate,
    formatMoney,
} from "./device-helpers";

function EmptyState({ hasFilters, onClearFilters }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
                <FiInbox className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-base font-semibold text-gray-900">
                {hasFilters ? "No assets match your filters" : "No assets recorded yet"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
                {hasFilters
                    ? "Try a different search term or reset the filters to see all assets."
                    : "Use Add Device or Import Excel to start tracking inventory."}
            </p>
            {hasFilters && (
                <Button
                    variant="secondary"
                    outlined
                    size="sm"
                    className="mt-5"
                    onClick={onClearFilters}
                >
                    Clear filters
                </Button>
            )}
        </div>
    );
}

export default function TableSection({
    data = [],
    currency = "PHP",
    loading = false,
    meta = null,
    onPageChange,
    hasFilters = false,
    onClearFilters,
    onView,
    onEdit,
    onDelete,
    editHref,
    busyRowId = null,
}) {
    const columns = [
        {
            header: "Asset Tag / Serial",
            accessor: "assetTag",
            render: (row) => (
                <div>
                    <span className="font-mono text-sm font-semibold text-gray-900">
                        {row.assetTag}
                    </span>
                    <div className="mt-0.5 font-mono text-[11px] text-gray-400">
                        {row.serialNumber ?? "—"}
                    </div>
                </div>
            ),
        },
        {
            header: "Category",
            accessor: "category",
            render: (row) => (
                <div>
                    <Badge outlined label={INVENTORY_CATEGORIES[row.category]}
                        variant={DEVICE_TYPE_VARIANTS[row.deviceType] ?? "secondary"} />
                    {row.deviceType && <div className="mt-1 text-xs text-gray-500">{row.deviceType}</div>}
                </div>
            ),
        },
        {
            header: "Location",
            accessor: "locationName",
            render: (row) => (
                <span className="text-sm text-gray-700">{row.locationName ?? "—"}</span>
            ),
        },
        {
            header: "Name / Model",
            accessor: "name",
            render: (row) => (
                <span className="text-sm font-medium text-gray-900">
                    {row.name ?? ([row.brand, row.model].filter(Boolean).join(" ") || "—")}
                </span>
            ),
        },
        {
            header: "Condition",
            accessor: "condition",
            render: (row) => (
                <span className="text-sm text-gray-700">{row.condition ?? "—"}</span>
            ),
        },
        {
            header: "Status",
            accessor: "status",
            render: (row) => (
                <Badge
                    label={row.status}
                    variant={DEVICE_STATUS_VARIANTS[row.status] ?? "secondary"}
                />
            ),
        },
        {
            header: "Availability / Stock",
            accessor: "availability",
            render: (row) => row.availability ? (
                <Badge
                    outlined
                    showDot
                    label={row.availability}
                    variant={AVAILABILITY_VARIANTS[row.availability] ?? "secondary"}
                    className="rounded-full"
                />
            ) : row.quantity !== null ? `${row.quantity} in stock` : "—",
        },
        {
            header: "Price",
            accessor: "price",
            render: (row) => (
                <div>
                    <span className="text-sm text-gray-700">
                        {formatMoney(row.price, currency)}
                    </span>
                    {row.purchaseDate && (
                        <div className="mt-0.5 text-[11px] text-gray-400">
                            {formatDate(row.purchaseDate)}
                        </div>
                    )}
                </div>
            ),
        },
        {
            header: "Issued To",
            accessor: "issuedTo",
            render: (row) => (
                <span className="text-sm text-gray-700">{row.issuedTo ?? "Not Issued"}</span>
            ),
        },
        {
            header: "Received By",
            accessor: "receivedBy",
            render: (row) => <span className="text-sm text-gray-700">{row.receivedBy ?? "—"}</span>,
        },
        {
            header: "Actions",
            accessor: "actions",
            render: (row) => (
                <AssetRowActions
                    label={`asset ${row.assetTag}`}
                    onView={() => onView?.(row)}
                    onEdit={() => onEdit?.(row)}
                    // Rows from other categories are edited on their own page.
                    editHref={editHref?.(row)}
                    editLoading={busyRowId === row.id}
                    onDelete={() => onDelete?.(row)}
                />
            ),
        },
    ];

    const showEmpty = !loading && data.length === 0;

    return (
        <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                {showEmpty ? (
                    <EmptyState hasFilters={hasFilters} onClearFilters={onClearFilters} />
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

            {meta && meta.last_page > 1 && (
                <Pagination data={meta} onPageChange={onPageChange} />
            )}
        </div>
    );
}
