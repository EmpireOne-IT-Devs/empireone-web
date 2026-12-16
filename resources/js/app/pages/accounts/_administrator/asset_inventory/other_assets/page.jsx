import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Layout from "../../../layout";
import AssetInventory from "../layout";
import { setAlert } from "@/app/redux/app-slice";
import SmartImportModal from "../_components/smart-import-modal";
import { analyze_import_thunk, commit_import_thunk } from "@/app/redux/asset-import-thunk";
import {
    get_asset_other_assets_thunk,
    create_asset_other_assets_thunk,
    update_asset_other_assets_thunk,
    delete_asset_other_assets_thunk,
} from "@/app/redux/asset-other-asset-thunk";
import { clearErrors } from "@/app/redux/asset-other-asset-slice";
import { useAssetDelete, useAssetEditFromQuery } from "@/app/_hooks/use-asset-row-actions";
import AssetDetailsModal from "../_components/asset-details-modal";
import DeleteAssetDialog from "../_components/delete-asset-dialog";
import { getAssetDetailFields, optionalNumber, optionalText } from "../_lib/asset-helpers";
import HeaderSection from "./sections/header-section";
import SearchSection from "./sections/search-section";
import TableSection from "./sections/table-section";
import CreateOtherAssetSection from "./sections/create-other-asset-section";
import { useAssetSites } from "@/app/_hooks/use-asset-sites";

export default function Page() {
    const dispatch = useDispatch();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isImportOpen, setIsImportOpen] = useState(false);
    const siteLookup = useAssetSites(isCreateOpen || isImportOpen);
    const [searchQuery, setSearchQuery] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [locationFilter, setLocationFilter] = useState("");
    const [currency, setCurrency] = useState("PHP");
    const [page, setPage] = useState(1);
    const [reloadKey, setReloadKey] = useState(0);
    const [editRecord, setEditRecord] = useState(null);
    const [viewRow, setViewRow] = useState(null);
    const [formError, setFormError] = useState(null);
    const { items, meta, loading, saving, errors } = useSelector((state) => state.asset_other_assets);

    // Debounced server-side fetch on any filter/page change.
    // The other-assets API only supports search/status/condition — category and location remain client-side UI state.
    useEffect(() => {
        const timer = setTimeout(() => {
            dispatch(
                get_asset_other_assets_thunk({
                    page,
                    per_page: 10,
                    search: searchQuery.trim() || undefined,
                    status: statusFilter || undefined,
                }),
            );
        }, 300);
        return () => clearTimeout(timer);
    }, [dispatch, page, searchQuery, categoryFilter, statusFilter, locationFilter, reloadKey]);

    const withPageReset = (setter) => (value) => {
        setter(value);
        setPage(1);
    };

    const hasFilters = Boolean(
        searchQuery.trim() || categoryFilter || statusFilter || locationFilter,
    );

    const clearFilters = () => {
        setSearchQuery("");
        setCategoryFilter("");
        setStatusFilter("");
        setLocationFilter("");
        setPage(1);
    };

    const handleAnalyze = async (rows) => {
        const result = await dispatch(analyze_import_thunk(rows));
        if (analyze_import_thunk.fulfilled.match(result)) return result.payload;
        throw result.payload;
    };

    const handleImport = async (modules, siteId) => {
        const result = await dispatch(commit_import_thunk({ modules, siteId }));
        if (commit_import_thunk.fulfilled.match(result)) return result.payload;
        throw result.payload;
    };

    const handleImportDone = (summary) => {
        const total = Object.values(summary ?? {}).reduce((sum, m) => sum + (m.imported ?? 0), 0);
        dispatch(setAlert({ open: true, type: "success", title: "Import complete", message: ` ${total} assets imported. ` }));
    };
    const closeForm = () => {
        setIsCreateOpen(false);
        setFormError(null);
        dispatch(clearErrors());
    };

    const openCreate = () => {
        setEditRecord(null);
        setIsCreateOpen(true);
    };

    const openEdit = (record) => {
        setEditRecord(record);
        setIsCreateOpen(true);
    };

    // A refusal that is not about one field (for example an asset awaiting acknowledgment) is shown in the form.
    const reportFailure = (result) =>
        setFormError(Object.keys(result.payload?.errors ?? {}).length ? null : (result.payload?.message ?? "Unable to save."));

    useAssetEditFromQuery("other_assets", openEdit);

    // A new asset starts with the form's supplied asset tag, if any.
    const toPayload = (values) => ({
        asset_tag: optionalText(values.assetTag),
        serial_number: optionalText(values.serialNumber),
        name: values.name.trim(),
        category: values.category,
        details: optionalText(values.details),
        status: values.status,
        condition: optionalText(values.condition),
        nature: optionalText(values.nature),
        price: optionalNumber(values.purchasePrice),
        purchase_date: optionalText(values.purchaseDate),
        account: optionalText(values.account),
        notes: optionalText(values.notes),
        assigned_to: optionalText(values.assignedTo),
        ...(values.siteId ? { siteId: Number(values.siteId) } : {}),
    });

    const handleCreateSubmit = async (values) => {
        setFormError(null);
        const result = await dispatch(create_asset_other_assets_thunk(toPayload(values)));
        if (!create_asset_other_assets_thunk.fulfilled.match(result)) {
            reportFailure(result);
            return;
        }
        closeForm();
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Asset added",
                message: `${values.name} was added to the inventory.`,
            }),
        );
        dispatch(get_asset_other_assets_thunk({ page: 1, per_page: 10 }));
        setPage(1);
    };

    const handleEditSubmit = async (values) => {
        setFormError(null);
        const result = await dispatch(
            update_asset_other_assets_thunk({ uuid: editRecord.id, data: toPayload(values) }),
        );
        if (!update_asset_other_assets_thunk.fulfilled.match(result)) {
            reportFailure(result);
            return;
        }
        closeForm();
        setReloadKey((value) => value + 1);
        dispatch(
            setAlert({
                open: true,
                type: "success",
                title: "Asset updated",
                message: `${values.name} was updated.`,
            }),
        );
    };

    const remover = useAssetDelete({
        remove: async (row) => {
            const result = await dispatch(delete_asset_other_assets_thunk(row.id));
            return delete_asset_other_assets_thunk.fulfilled.match(result)
                ? null
                : (result.payload?.message ?? "Unable to delete the asset.");
        },
        onDeleted: (row) => {
            // Deleting the only row on a later page would leave an empty page.
            if (items.length === 1 && page > 1) setPage(page - 1);
            else setReloadKey((value) => value + 1);
            dispatch(
                setAlert({
                    open: true,
                    type: "success",
                    title: "Asset deleted",
                    message: `${row.name} (${row.assetTag || "Untagged"}) was removed from the inventory.`,
                }),
            );
        },
    });

    return (
        <Layout>
            <AssetInventory>
                <div className="space-y-4">
                    <HeaderSection onCreateClick={openCreate} onImportClick={() => setIsImportOpen(true)} />

                    <SearchSection
                        searchQuery={searchQuery}
                        setSearchQuery={withPageReset(setSearchQuery)}
                        categoryFilter={categoryFilter}
                        setCategoryFilter={withPageReset(setCategoryFilter)}
                        statusFilter={statusFilter}
                        setStatusFilter={withPageReset(setStatusFilter)}
                        locationFilter={locationFilter}
                        setLocationFilter={withPageReset(setLocationFilter)}
                        resultCount={meta?.total ?? 0}
                    />

                    <TableSection
                        data={items}
                        currency={currency}
                        loading={loading}
                        meta={meta}
                        onPageChange={setPage}
                        hasFilters={hasFilters}
                        onClearFilters={clearFilters}
                        onView={setViewRow}
                        onEdit={openEdit}
                        onDelete={remover.open}
                    />

                    <CreateOtherAssetSection
                        siteLookup={siteLookup}
                        isOpen={isCreateOpen}
                        onClose={closeForm}
                        onSubmit={editRecord ? handleEditSubmit : handleCreateSubmit}
                        submitting={saving}
                        apiErrors={errors}
                        saveError={formError}
                        record={editRecord}
                    />
                    <AssetDetailsModal
                        isOpen={Boolean(viewRow)}
                        onClose={() => setViewRow(null)}
                        title={viewRow?.name ?? "Asset"}
                        subtitle={viewRow ? `Other asset · ${viewRow.assetTag || "Untagged"}` : null}
                        fields={getAssetDetailFields("other_assets", viewRow)}
                    />
                    <DeleteAssetDialog
                        isOpen={Boolean(remover.target)}
                        onClose={remover.close}
                        onConfirm={remover.confirm}
                        label={remover.target ? `${remover.target.name} (${remover.target.assetTag || "Untagged"})` : null}
                        warning={
                            remover.target?.status === "Assigned"
                                ? "This asset is marked as assigned. Deleting it does not record a return."
                                : null
                        }
                        busy={remover.busy}
                        error={remover.error}
                    />
                    <SmartImportModal siteLookup={siteLookup} isOpen={isImportOpen} onClose={() => setIsImportOpen(false)} onAnalyze={handleAnalyze} onImport={handleImport} onDone={handleImportDone} />
                </div>
            </AssetInventory>
        </Layout>
    );
}