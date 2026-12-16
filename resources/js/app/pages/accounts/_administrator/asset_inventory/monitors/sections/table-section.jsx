import React from "react";
import AssetTable from "../../_components/asset-table";
import { formatDate, formatMoney } from "./monitor-helpers";

export default function TableSection(props) {
    return (
        <AssetTable
            {...props}
            category="monitors"
            formatDate={formatDate}
            formatMoney={formatMoney}
            noun="monitors"
            emptyTitle="No monitors yet"
            emptyDescription="Add the first monitor to start tracking your inventory."
        />
    );
}
