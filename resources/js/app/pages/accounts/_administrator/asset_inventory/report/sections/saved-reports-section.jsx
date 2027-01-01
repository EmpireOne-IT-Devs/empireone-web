import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AlertCircle, Download, Eye, FileText, LoaderCircle, RefreshCw, Trash2 } from "lucide-react";
import Button from "@/app/_components/button";
import Confirmation from "@/app/_components/confirmation";
import Pagination from "@/app/_components/pagination";
import Table from "@/app/_components/table";
import { setAlert } from "@/app/redux/app-slice";
import {
    delete_asset_report_thunk,
    download_asset_report_thunk,
    get_saved_asset_reports_thunk,
    regenerate_asset_report_thunk,
} from "@/app/redux/asset-report-thunk";
import { describeScope, formatDateTime } from "./report-types";
import ViewReportSection from "./view-report-section";

const rowActions = [
    { kind: "view", label: "View", icon: Eye },
    { kind: "download", label: "Download", icon: Download },
    { kind: "regenerate", label: "Regenerate", icon: RefreshCw },
    { kind: "delete", label: "Delete", icon: Trash2 },
];

export default function SavedReportsSection({ onGenerate }) {
    const dispatch = useDispatch();
    const { items, meta, loaded, loading, error, revision } = useSelector((state) => state.asset_reports.saved);
    const running = useSelector((state) => state.asset_reports.action);
    const [page, setPage] = useState(1);
    const [viewing, setViewing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const request = useRef(null);

    const load = (target = page) => {
        request.current?.abort();
        request.current = dispatch(get_saved_asset_reports_thunk(target));
    };

    useEffect(() => {
        load(page);
        return () => request.current?.abort();
    }, [page, revision]);

    // Deleting the last row on a page moves back to the previous page.
    useEffect(() => {
        if (meta && page > 1 && page > meta.last_page) setPage(meta.last_page);
    }, [meta, page]);

    const runFileAction = async (thunk, report, title, errorTitle) => {
        const result = await dispatch(thunk(report));
        dispatch(setAlert(
            thunk.fulfilled.match(result)
                ? { open: true, type: "success", title, message: `${report.name} downloaded as ${result.payload.filename}.` }
                : { open: true, type: "error", title: errorTitle, message: result.payload?.message },
        ));
    };

    const handleAction = (kind, report) => {
        if (running) return;
        if (kind === "view") setViewing(report);
        if (kind === "delete") setDeleting(report);
        if (kind === "download") runFileAction(download_asset_report_thunk, report, "Report downloaded", "Could not download the report");
        if (kind === "regenerate") runFileAction(regenerate_asset_report_thunk, report, "Report regenerated", "Could not regenerate the report");
    };

    const confirmDelete = async () => {
        const report = deleting;
        const result = await dispatch(delete_asset_report_thunk(report));
        setDeleting(null);
        dispatch(setAlert(
            delete_asset_report_thunk.fulfilled.match(result)
                ? { open: true, type: "success", title: "Report deleted", message: `${report.name} was removed.` }
                : { open: true, type: "error", title: "Could not delete the report", message: result.payload?.message },
        ));
    };

    const columns = [
        {
            header: "Report name",
            render: ({ name }) => <span className="block font-medium text-slate-900 md:min-w-28">{name}</span>,
        },
        {
            header: "Type",
            render: ({ typeLabel }) => <span className="block md:max-w-36 md:truncate" title={typeLabel}>{typeLabel}</span>,
        },
        {
            header: "Scope",
            render: (report) => {
                const scope = describeScope(report);
                return <span className="block md:max-w-56 md:truncate" title={scope}>{scope}</span>;
            },
        },
        { header: "Created by", render: ({ createdBy }) => createdBy || "—" },
        { header: "Last generated", render: ({ lastGeneratedAt }) => formatDateTime(lastGeneratedAt) },
        { header: "Format", render: ({ format }) => format?.toUpperCase() },
        {
            header: "",
            render: (report) => (
                <div className="flex gap-2">
                    {rowActions.map(({ kind, label, icon: Icon }) => {
                        const busy = running?.id === report.id && running.kind === kind;
                        return (
                            <Button
                                key={kind}
                                ariaLabel={`${label} ${report.name}`}
                                size="sm"
                                variant="light"
                                disabled={Boolean(running)}
                                onClick={() => handleAction(kind, report)}
                                className={`!bg-transparent !p-2 ${kind === "delete" ? "!text-red-600 hover:!bg-red-50" : "!text-slate-500 hover:!bg-slate-100"}`}
                            >
                                {busy ? (
                                    <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                                ) : (
                                    <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                                )}
                            </Button>
                        );
                    })}
                </div>
            ),
        },
    ];

    const total = meta?.total ?? items.length;
    const showSkeleton = loading && !loaded;

    return (
        <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white" aria-busy={loading}>
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                <h2 className="text-lg font-bold">Saved and recent reports</h2>
                {loaded && <span className="shrink-0 text-sm text-slate-600">{total} {total === 1 ? "report" : "reports"}</span>}
            </div>

            {error && !loading ? (
                <div role="alert" className="flex flex-col items-center gap-3 px-5 py-10 text-center">
                    <AlertCircle size={28} className="text-red-500" aria-hidden="true" />
                    <p className="text-sm text-slate-600">{error}</p>
                    <Button size="sm" variant="light" outlined onClick={() => load()}>Try again</Button>
                </div>
            ) : loaded && items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
                    <FileText size={32} className="text-slate-400" aria-hidden="true" />
                    <h3 className="font-medium text-slate-900">No saved reports yet</h3>
                    <p className="max-w-sm text-sm text-slate-500">Reports you generate are saved here so you can view, download or regenerate them later.</p>
                    <Button size="sm" className="mt-2" onClick={() => onGenerate?.()}>Generate report</Button>
                </div>
            ) : (
                <div className={`overflow-x-auto p-3 md:p-0 [&_td]:py-3 [&_td:nth-child(4)]:whitespace-nowrap [&_td:nth-child(5)]:whitespace-nowrap [&_thead]:bg-slate-50 ${loading && loaded ? "opacity-60" : ""}`}>
                    <Table columns={columns} data={items} isloading={showSkeleton} skeletonRows={5} />
                </div>
            )}

            {meta?.last_page > 1 && !error && (
                <div className="border-t border-slate-200 px-5 py-3">
                    <Pagination data={meta} onPageChange={setPage} />
                </div>
            )}

            <ViewReportSection report={viewing} onClose={() => setViewing(null)} />

            <Confirmation isOpen={Boolean(deleting)} onClose={() => running?.kind !== "delete" && setDeleting(null)} title="Delete saved report?">
                <div className="space-y-5">
                    <p className="text-sm text-slate-600">
                        <span className="font-medium text-slate-900">{deleting?.name}</span> will be removed permanently. The asset records it reports on are not affected.
                    </p>
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button variant="light" outlined onClick={() => setDeleting(null)} disabled={running?.kind === "delete"}>Cancel</Button>
                        <Button variant="danger" onClick={confirmDelete} disabled={running?.kind === "delete"}>
                            {running?.kind === "delete" ? "Deleting…" : "Delete report"}
                        </Button>
                    </div>
                </div>
            </Confirmation>
        </section>
    );
}
