import React from "react";

export default function HeaderSection() {
    return (
        <div className="px-1 pb-3 pt-1">
            <div className="text-2xl font-black text-gray-900">
                Inventory Dashboard
            </div>
            <div className="text-sm text-gray-600">
                Current inventory overview · refreshes every 30 seconds while visible
            </div>
        </div>
    );
}
