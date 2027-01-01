import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AlertCircle, Download, FileSearch, LoaderCircle } from "lucide-react";
import Button from "@/app/_components/button";
import Drawer from "@/app/_components/drawer";
import Pagination from "@/app/_components/pagination";
import Select from "@/app/_components/select";
import Skeleton from "@/app/_components/skeleton";
import { setAlert } from "@/app/redux/app-slice";
import { clear_asset_report_preview } from "@/app/redux/asset-report-slice";
import { download_asset_report_thunk, get_asset_report_rows_thunk } from "@/app/redux/asset-report-thunk";
import { describeScope, formatDateTime } from "./report-types";

const formatOptions = [
    { label: "CSV", value: "csv" },
    { label: "Excel (.xlsx)", value: "xlsx" },
    { label: "PDF", value: "pdf" },
];

export default function ViewReportSection({ report, onClose }) {
    const dispatch = useDispatch();
    const { columns, rows, meta, loading, error } = useSelector((state) => state.asset_reports.preview);
    const action = useSelector((state) => state.asset_reports.action);
    const [page, setPage] = useState(1);
    const [downloadFormat, setDownloadFormat] = useState(report?.format || "csv");
    const request = useRef(null);
    const reportId = report?.id;
    const downloading = action?.id === reportId && action?.kind === "download";

    useEffect(() => {
        setDownloadFormat(report?.format || "csv");
    }, [report?.id, report?.format]);

    const load = (target = page) => {
        request.current?.abort();
        request.current = dispatch(get_asset_report_rows_thunk({ id: reportId, page: target }));
    };

    useEffect(() => {
        setPage(1);
        if (!reportId) dispatch(clear_asset_report_preview());
    }, [reportId]);

    useEffect(() => {
        if (reportId) load(page);
        return () => request.current?.abort();
    }, [reportId, page]);

    // The shared drawer has no keyboard dismissal, so Escape is handled here.
    useEffect(() => {
        if (!reportId) return undefined;
        const onKeyDown = (event) => event.key === "Escape" && onClose();
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [reportId, onClose]);

    const details = report && [
        ["Type", report.typeLabel],
        ["Scope", describeScope(report)],
        ["Created by", report.createdBy || "—"],
        ["Last generated", formatDateTime(report.lastGeneratedAt)],
    ];

    const download = async () => {
        const result = await dispatch(download_asset_report_thunk({ ...report, format: downloadFormat }));
        dispatch(setAlert(
            download_asset_report_thunk.fulfilled.match(result)
                ? { open: true, type: "success", title: "Report downloaded", message: `${report.name} downloaded as ${result.payload.filename}.` }
                : { open: true, type: "error", title: "Could not download the report", message: result.payload?.message },
        ));
    };

    return (
        <Drawer isOpen={Boolean(report)} onClose={onClose} title={report?.name} width="max-w-5xl">
            {report && (
                <div className="space-y-4">
                    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-end">
                        <div className="w-full sm:max-w-xs">
                            <Select
                                label="Download as"
                                name="report_download_format"
                                options={formatOptions}
                                value={downloadFormat}
                                onChange={setDownloadFormat}
                                keyboardNavigation
                                disabled={downloading}
                            />
                        </div>
                        <Button
                            size="sm"
                            className="min-h-11 gap-2"
                            onClick={download}
                            disabled={downloading}
                        >
                            {downloading
                                ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                                : <Download size={16} aria-hidden="true" />}
                            {downloading ? "Preparing…" : "Download"}
                        </Button>
                    </div>
                    <dl className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
                        {details.map(([label, value]) => (
                            <div key={label} className="min-w-0">
                                <dt className="text-sm text-slate-500">{label}</dt>
                                <dd className="truncate font-medium text-slate-900" title={value}>{value}</dd>
                            </div>
                        ))}
                    </dl>

                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-busy={loading}>
                        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
                            <h3 className="font-medium text-slate-900">Current results</h3>
                            {meta && <span className="text-sm text-slate-500">{meta.total} {meta.total === 1 ? "record" : "records"}</span>}
                        </div>

                        {error && !loading ? (
                            <div role="alert" className="flex flex-col items-center gap-3 px-4 py-10 text-center">
                                <AlertCircle size={28} className="text-red-500" aria-hidden="true" />
                                <p className="text-sm text-slate-600">{error}</p>
                                <Button size="sm" variant="light" outlined onClick={() => load()}>Try again</Button>
                            </div>
                        ) : loading && rows.length === 0 ? (
                            <div className="p-4">
                                <Skeleton variant="text" lines={6} />
                            </div>
                        ) : rows.length === 0 ? (
                            <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
                                <FileSearch size={32} className="text-slate-400" aria-hidden="true" />
                                <h4 className="font-medium text-slate-900">No matching records</h4>
                                <p className="max-w-sm text-sm text-slate-500">Nothing matches this report's filters anymore. Generate a new report with different filters.</p>
                                <Button size="sm" variant="light" outlined className="mt-2" onClick={onClose}>Back to reports</Button>
                            </div>
                        ) : (
                            <div className={`max-h-[60vh] overflow-auto ${loading ? "opacity-60" : ""}`}>
                                <table className="w-full border-collapse text-left text-sm">
                                    <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500">
                                        <tr>
                                            {columns.map((column) => (
                                                <th key={column} scope="col" className="whitespace-nowrap border-b border-slate-200 px-4 py-3 font-medium">{column}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="text-slate-700">
                                        {rows.map((cells, rowIndex) => (
                                            <tr key={rowIndex} className="border-b border-slate-100 hover:bg-slate-50">
                                                {cells.map((cell, cellIndex) => (
                                                    <td key={cellIndex} className="whitespace-nowrap px-4 py-3">{cell || "—"}</td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {meta?.last_page > 1 && !error && (
                            <div className="border-t border-slate-200 px-4 py-3">
                                <Pagination data={meta} onPageChange={setPage} />
                            </div>
                        )}
                    </section>
                </div>
            )}
        </Drawer>
    );
}
