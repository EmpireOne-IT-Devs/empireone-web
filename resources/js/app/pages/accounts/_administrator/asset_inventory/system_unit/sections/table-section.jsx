import React from "react";
import { FiInbox } from "react-icons/fi";
import Table from "@/app/_components/table";
import Badge from "@/app/_components/badge";
import Button from "@/app/_components/button";
import Pagination from "@/app/_components/pagination";
import AssetRowActions from "../../_components/asset-row-actions";
import { formatMoney } from "../../devices/sections/device-helpers";
import {
    SYSTEM_STATUS_VARIANTS,
    SYSTEM_TYPE_VARIANTS,
} from "./system-unit-helpers";

function displayValue(value) {
    return value || "—";
}

function EmptyState({ hasFilters, onClearFilters, onCreate }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
                <FiInbox className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-base font-semibold text-gray-900">
                {hasFilters ? "No systems match your filters" : "No system units yet"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
                {hasFilters
                    ? "Try a different search term or reset the filters to see all systems."
                    : "Add the first system unit to start tracking your computers."}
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
            {!hasFilters && onCreate && (
                <Button variant="secondary" size="sm" className="mt-5" onClick={onCreate}>
                    Add system unit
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
    onCreate,
    onView,
    onEdit,
    onDelete,
}) {
    const columns = [
        {
            header: "System Info",
            accessor: "name",
            render: (row) => (
                <div className="min-w-[180px]">
                    <span className="font-medium text-gray-900">{row.name}</span>
                    <div className="mt-0.5 font-mono text-[11px] text-gray-500">{row.id || "Untagged"}</div>
                </div>
            ),
        },
        {
            header: "Type",
            accessor: "type",
            render: (row) => (
                <Badge
                    outlined
                    label={row.type}
                    variant={SYSTEM_TYPE_VARIANTS[row.type] ?? "secondary"}
                />
            ),
        },
        {
            header: "Serial Number",
            accessor: "serialNumber",
            render: (row) => (
                <span className="font-mono text-xs text-gray-700">
                    {displayValue(row.serialNumber)}
                </span>
            ),
        },
        {
            header: "CPU",
            accessor: "cpu",
            render: (row) => <span className="text-sm text-gray-700">{displayValue(row.cpu)}</span>,
        },
        {
            header: "RAM",
            accessor: "ram",
            render: (row) => <span className="text-sm text-gray-700">{displayValue(row.ram)}</span>,
        },
        {
            header: "Storage",
            accessor: "storage",
            render: (row) => <span className="text-sm text-gray-700">{displayValue(row.storage)}</span>,
        },
        {
            header: "Operating System",
            accessor: "os",
            render: (row) => <span className="text-sm text-gray-700">{displayValue(row.os)}</span>,
        },
        {
            header: "Price",
            accessor: "price",
            render: (row) => <span className="text-sm text-gray-700">{formatMoney(row.price, currency)}</span>,
        },
        {
            header: "Status",
            accessor: "status",
            render: (row) => (
                <Badge
                    outlined
                    showDot
                    label={row.status}
                    variant={SYSTEM_STATUS_VARIANTS[row.status] ?? "secondary"}
                    className="rounded-full"
                />
            ),
        },
        {
            header: "Issued To",
            accessor: "issuedTo",
            render: (row) => <span className="text-sm text-gray-700">{row.issuedTo || "Not issued"}</span>,
        },
        {
            header: "Location",
            accessor: "location",
            render: (row) => <span className="text-sm text-gray-700">{displayValue(row.location)}</span>,
        },
        {
            header: "Account",
            accessor: "account",
            render: (row) => <span className="text-sm text-gray-700">{displayValue(row.account)}</span>,
        },
        {
            header: "Station",
            accessor: "station",
            render: (row) => <span className="text-sm text-gray-700">{row.station || "—"}</span>,
        },
        {
            header: "Actions",
            accessor: "actions",
            render: (row) => (
                <AssetRowActions
                    label={`system unit ${row.name}`}
                    onView={() => onView?.(row)}
                    onEdit={() => onEdit?.(row)}
                    onDelete={() => onDelete?.(row)}
                    editDisabled={row.lifecycleLock?.canEdit === false}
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
                    <EmptyState hasFilters={hasFilters} onClearFilters={onClearFilters} onCreate={onCreate} />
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
