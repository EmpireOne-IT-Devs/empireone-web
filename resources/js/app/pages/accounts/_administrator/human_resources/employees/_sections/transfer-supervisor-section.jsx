import React from "react";

export default function TransferSupervisorSection({ rows, selectedIds }) {
    const handleBulkAction = () => {
        const selectedEmployees = rows.filter((row) =>
            selectedIds.includes(row.id),
        );
        console.log("Selected Employee IDs:", selectedIds);
        console.log("Selected Employees:", selectedEmployees);
        // Replace with your modal / API / bulk action logic
    };
    return (
        <>
            <button
                type="button"
                onClick={handleBulkAction}
                className="rounded-md bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors cursor-pointer"
            >
                Bulk Transfer - (Supervisor)
            </button>
        </>
    );
}
