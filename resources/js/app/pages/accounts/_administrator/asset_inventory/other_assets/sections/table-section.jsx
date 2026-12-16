import React from "react";
import AssetTable from "../../_components/asset-table";
import { formatDate, formatMoney } from "./other-asset-helpers";

export default function TableSection(props) {
    return (
        <AssetTable
            {...props}
            category="other_assets"
            formatDate={formatDate}
            formatMoney={formatMoney}
            noun="assets"
            emptyTitle="No other assets yet"
            emptyDescription="Add the first asset to start tracking miscellaneous items."
        />
    );
}
