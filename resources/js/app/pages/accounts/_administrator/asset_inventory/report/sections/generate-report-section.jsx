import React, { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { LoaderCircle, SearchX } from "lucide-react";
import Button from "@/app/_components/button";
import Input from "@/app/_components/input";
import Modal from "@/app/_components/modal";
import Select from "@/app/_components/select";
import { useAssetSites } from "@/app/_hooks/use-asset-sites";
import { setAlert } from "@/app/redux/app-slice";
import { clear_asset_report_generate_error } from "@/app/redux/asset-report-slice";
import { generate_asset_report_thunk } from "@/app/redux/asset-report-thunk";
import { reportTypes } from "./report-types";

const emptyForm = { type: "", name: "", status: "", location: "", date_from: "", date_to: "", format: "csv" };
const typeOptions = reportTypes.map(({ key, title }) => ({ label: title, value: key }));
const formatOptions = [
    { label: "CSV", value: "csv" },
    { label: "Excel (.xlsx)", value: "xlsx" },
    { label: "PDF", value: "pdf" },
];

export default function GenerateReportSection({ isOpen, initialType, summary, onClose }) {
    const dispatch = useDispatch();
    const { loading, error } = useSelector((state) => state.asset_reports.generate);
    // The page remounts this section each time it opens, so the form always starts clean.
    const [form, setForm] = useState({ ...emptyForm, type: initialType });
    const inFlight = useRef(false);
    const sites = useAssetSites(isOpen);

    useEffect(() => {
        dispatch(clear_asset_report_generate_error());
    }, [dispatch]);

    const report = summary.find((item) => item.key === form.type);
    const title = reportTypes.find((item) => item.key === form.type)?.title;
    const fieldErrors = error?.errors ?? {};
    const fieldError = (field) => fieldErrors[field]?.[0];
    const noMatches = fieldError("filters");

    const statusOptions = [
        { label: "All statuses", value: "" },
        ...(report?.statuses ?? []).map((status) => ({ label: status, value: status })),
    ];
    const locationOptions = [
        { label: "All locations", value: "" },
        { label: "No location assigned", value: "unassigned" },
        ...sites.locations.map((location) => ({ label: location.name, value: String(location.id) })),
    ];

    const update = (changes) => {
        setForm((current) => ({ ...current, ...changes }));
        if (error) dispatch(clear_asset_report_generate_error());
    };

    const close = () => {
        if (!loading) onClose();
    };

    const submit = async (event) => {
        event.preventDefault();
        if (!report || inFlight.current) return;
        inFlight.current = true;

        const location = report.supportsLocation ? form.location : "";
        const filters = {
            status: form.status,
            location: location === "" || location === "unassigned" ? location : Number(location),
            date_from: form.date_from,
            date_to: form.date_to,
        };
        const result = await dispatch(generate_asset_report_thunk({
            type: form.type,
            format: form.format || "csv",
            name: form.name.trim() || undefined,
            locationName: location === "unassigned"
                ? "Unassigned"
                : sites.locations.find((site) => String(site.id) === location)?.name,
            filters: Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== "")),
        }));
        inFlight.current = false;
        if (!generate_asset_report_thunk.fulfilled.match(result)) return;

        dispatch(setAlert({
            open: true,
            type: "success",
            title: "Report generated",
            message: `${title} report downloaded as ${result.payload.filename}.`,
        }));
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={close} trapFocus width="sm:max-w-xl" title="Generate report">
            <form onSubmit={submit} noValidate className="space-y-4 p-1">
                <Select
                    label="Report type *"
                    name="report_type"
                    options={typeOptions}
                    value={form.type}
                    onChange={(type) => update({ type, status: "", location: "" })}
                    keyboardNavigation
                    error={fieldError("type")}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                    <Select
                        label="Status"
                        name="report_status"
                        options={statusOptions}
                        value={form.status}
                        onChange={(status) => update({ status })}
                        keyboardNavigation
                        disabled={!report}
                        error={fieldError("filters.status")}
                    />
                    {report?.supportsLocation && (
                        <Select
                            label="Location"
                            name="report_location"
                            options={locationOptions}
                            value={form.location}
                            onChange={(location) => update({ location })}
                            keyboardNavigation
                            error={fieldError("filters.location") || sites.error}
                        />
                    )}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                        label="Date added from"
                        name="report_date_from"
                        type="date"
                        max={form.date_to || undefined}
                        value={form.date_from}
                        onChange={(event) => update({ date_from: event.target.value })}
                        disabled={!report}
                        error={fieldError("filters.date_from")}
                    />
                    <Input
                        label="Date added to"
                        name="report_date_to"
                        type="date"
                        min={form.date_from || undefined}
                        value={form.date_to}
                        onChange={(event) => update({ date_to: event.target.value })}
                        disabled={!report}
                        error={fieldError("filters.date_to")}
                    />
                </div>
                <Select
                    label="Format"
                    name="report_format"
                    options={formatOptions}
                    value={form.format || "csv"}
                    onChange={(format) => update({ format })}
                    keyboardNavigation
                    error={fieldError("format")}
                />
                <Input
                    label="Report name (optional)"
                    name="report_name"
                    maxLength={150}
                    value={form.name}
                    onChange={(event) => update({ name: event.target.value })}
                    error={fieldError("name")}
                />
                {/* Sits below the fields so the dropdown lists above have room to open inside the dialog. */}
                <p className="text-sm text-slate-600">
                    Leave the name blank to use the report type and today's date. Excel and PDF files are built in your browser.
                </p>
                {noMatches && (
                    <div role="alert" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        <SearchX size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
                        <div>
                            <p className="font-medium">No matching records</p>
                            <p className="mt-0.5">{noMatches}</p>
                        </div>
                    </div>
                )}
                {error && Object.keys(fieldErrors).length === 0 && (
                    <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-900">
                        {error.message}
                    </div>
                )}
                <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button variant="light" outlined size="sm" className="!px-4 !py-2" onClick={close} disabled={loading}>
                        Cancel
                    </Button>
                    {/* Kept focusable while generating: a disabled control would drop focus out of the dialog. */}
                    <Button
                        type="submit"
                        variant="secondary"
                        size="sm"
                        className={`gap-2 !px-4 !py-2 ${loading ? "cursor-wait opacity-70" : ""}`}
                        disabled={!report}
                    >
                        {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
                        {loading ? "Generating…" : `Generate ${(form.format || "csv").toUpperCase()}`}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
