import React from "react";
import { FiInbox } from "react-icons/fi";
import Table from "@/app/_components/table";
import Badge from "@/app/_components/badge";
import Button from "@/app/_components/button";
import Pagination from "@/app/_components/pagination";
import AssetRowActions from "./asset-row-actions";

const STATUS_VARIANTS = {
    Active: "success",
    Assigned: "purple",
    Available: "success",
    Defective: "danger",
    Deployed: "success",
    "For Repair": "warning",
    "In Maintenance": "warning",
    Inactive: "secondary",
    Maintenance: "warning",
    New: "info",
    Retired: "secondary",
    "Out of Service": "danger",
    Working: "success",
};

const STOCK_STATUS_VARIANTS = {
    "In Stock": "success",
    "Low Stock": "warning",
    "Out of Stock": "danger",
};

const TYPE_FIELDS = {
    devices: "deviceType",
    system_units: "deviceType",
    monitors: "monitorType",
    peripherals: "peripheralType",
    parts: "partType",
    other_assets: "category",
};

const stockStatus = (quantity, threshold) => {
    const stock = Number(quantity) || 0;
    const minimum = Number(threshold) || 0;
    if (stock === 0) return "Out of Stock";
    if (stock < minimum) return "Low Stock";
    return "In Stock";
};

function EmptyState({ hasFilters, onClearFilters, emptyTitle, emptyDescription, noun }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
                <FiInbox className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-base font-semibold text-gray-900">
                {hasFilters ? `No ${noun} match your filters` : emptyTitle}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
                {hasFilters
                    ? "Try a different search term or reset the filters to see all assets."
                    : emptyDescription}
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

export default function AssetTable({
    category,
    data = [],
    currency = "PHP",
    formatMoney,
    formatDate,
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
    emptyTitle,
    emptyDescription,
    noun,
}) {
    const columns = [
        {
            header: "Asset Tag / Serial",
            accessor: "assetTag",
            render: (row) => (
                <div>
                    <span className="font-mono text-sm font-semibold text-gray-900">
                        {row.assetTag || "Untagged"}
                    </span>
                    <div className="mt-0.5 font-mono text-[11px] text-gray-400">
                        {row.serialNumber || "—"}
                    </div>
                </div>
            ),
        },
        {
            header: "Type",
            accessor: TYPE_FIELDS[category],
            render: (row) => {
                const type = row[TYPE_FIELDS[category]];
                return type ? (
                    <Badge outlined label={type} variant="secondary" />
                ) : "—";
            },
        },
        {
            header: "Name / Model",
            accessor: "name",
            render: (row) => {
                const name = row.name || [row.brand, row.model].filter(Boolean).join(" ") || "—";
                const detail = {
                    monitors: [row.screenSize, row.resolution].filter(Boolean).join(" · "),
                    peripherals: row.description,
                    parts: row.brand,
                    other_assets: row.details,
                }[category];
                return (
                    <div className="min-w-[140px]">
                        <span className="text-sm font-medium text-gray-900">{name}</span>
                        {detail && (
                            <div className="mt-0.5 max-w-[220px] truncate text-[11px] text-gray-500" title={detail}>
                                {detail}
                            </div>
                        )}
                    </div>
                );
            },
        },
        {
            header: "Location",
            accessor: "locationName",
            render: (row) => (
                <span className="text-sm text-gray-700">{row.locationName || row.location || "—"}</span>
            ),
        },
        {
            header: "Condition",
            accessor: "condition",
            render: (row) => <span className="text-sm text-gray-700">{row.condition || "—"}</span>,
        },
        {
            header: "Status",
            accessor: "status",
            render: (row) => row.status ? (
                <Badge label={row.status} variant={STATUS_VARIANTS[row.status] ?? "secondary"} />
            ) : "—",
        },
        {
            header: "Availability / Stock",
            accessor: "availability",
            render: (row) => {
                if (row.availability) {
                    return (
                        <Badge
                            outlined
                            showDot
                            label={row.availability}
                            variant={STATUS_VARIANTS[row.availability] ?? "secondary"}
                            className="rounded-full"
                        />
                    );
                }
                if (row.quantity == null) return "—";
                const status = stockStatus(row.quantity, row.lowStockThreshold);
                return (
                    <div className="space-y-1">
                        <div className="text-sm text-gray-700">
                            <span className="font-semibold text-gray-900">{row.quantity}</span>
                            <span className="text-gray-400"> / min {row.lowStockThreshold ?? 0}</span>
                        </div>
                        <Badge
                            outlined
                            showDot
                            label={status}
                            variant={STOCK_STATUS_VARIANTS[status]}
                            className="rounded-full"
                        />
                    </div>
                );
            },
        },
        {
            header: "Price",
            accessor: "price",
            render: (row) => (
                <div>
                    <span className="text-sm text-gray-700">{formatMoney(row.price, currency)}</span>
                    {row.purchaseDate && (
                        <div className="mt-0.5 text-[11px] text-gray-400">{formatDate(row.purchaseDate)}</div>
                    )}
                </div>
            ),
        },
        {
            header: "Issued To",
            accessor: "issuedTo",
            render: (row) => {
                const recipient = (row.issuedTo || row.assignedTo || "").trim();
                return (
                    <span className="text-sm text-gray-700">
                        {recipient && recipient.toLowerCase() !== "available" ? recipient : "Not issued"}
                    </span>
                );
            },
        },
        {
            header: "Actions",
            accessor: "actions",
            render: (row) => (
                <AssetRowActions
                    label={`${noun} ${row.assetTag || row.name || "Untagged"}`}
                    onView={() => onView?.(row)}
                    onEdit={() => onEdit?.(row)}
                    editHref={editHref?.(row)}
                    editLoading={busyRowId === row.id}
                    editDisabled={row.lifecycleLock?.canEdit === false}
                    onDelete={() => onDelete?.(row)}
                    deleteDisabled={row.lifecycleLock?.canDelete === false}
                />
            ),
        },
    ];

    const showEmpty = !loading && data.length === 0;

    return (
        <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                {showEmpty ? (
                    <EmptyState
                        hasFilters={hasFilters}
                        onClearFilters={onClearFilters}
                        emptyTitle={emptyTitle}
                        emptyDescription={emptyDescription}
                        noun={noun}
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <Table columns={columns} data={data} isloading={loading} skeletonRows={5} />
                    </div>
                )}
            </div>
            {meta && meta.last_page > 1 && (
                <Pagination data={meta} onPageChange={onPageChange} />
            )}
        </div>
    );
}
