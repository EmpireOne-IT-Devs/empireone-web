import React from "react";
import { FiXCircle } from "react-icons/fi";
import Modal from "@/app/_components/modal";
import Badge from "@/app/_components/badge";
import Button from "@/app/_components/button";
import {
    RETURN_CONDITION_VARIANTS,
    RETURN_REASON_VARIANTS,
    RETURN_STATUS_VARIANTS,
    formatDate,
} from "./device-return-helpers";

const CATEGORY_LABELS = {
    devices: "Device",
    monitors: "Monitor",
    system_units: "System unit",
    peripherals: "Peripheral",
    parts: "Part",
    other_assets: "Other asset",
};

function InfoRow({ label, value }) {
    return (
        <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
            <p className="text-sm text-gray-900">{value || "—"}</p>
        </div>
    );
}

export default function ViewReturnSection({ assetReturn, onClose }) {
    const isOpen = Boolean(assetReturn);
    if (!assetReturn) return null;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            trapFocus
            width="max-w-2xl"
            ariaLabel="View return details"
            title="Return details"
        >
            <div className="space-y-5 p-2">
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                    <p className="text-base font-semibold text-gray-900">
                        {assetReturn.assetTag || "Unlabeled asset"}
                    </p>
                    <p className="mt-1 text-sm text-gray-600">
                        {CATEGORY_LABELS[assetReturn.assetCategory] || assetReturn.assetCategory || "Asset"}
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <InfoRow label="Employee" value={assetReturn.employeeName} />
                    <InfoRow label="Employee Number" value={assetReturn.employeeNumber} />
                    <InfoRow label="Return Date" value={formatDate(assetReturn.createdAt)} />
                    <InfoRow label="Inspected Date" value={formatDate(assetReturn.inspectedAt)} />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="space-y-1">
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                            Reason
                        </p>
                        <Badge
                            outlined
                            label={assetReturn.reason}
                            variant={RETURN_REASON_VARIANTS[assetReturn.reason] ?? "secondary"}
                        />
                    </div>
                    <div className="space-y-1">
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                            Condition
                        </p>
                        <Badge
                            label={assetReturn.condition}
                            variant={RETURN_CONDITION_VARIANTS[assetReturn.condition] ?? "secondary"}
                        />
                    </div>
                    <div className="space-y-1">
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                            Status
                        </p>
                        <Badge
                            outlined
                            showDot
                            label={assetReturn.status}
                            variant={RETURN_STATUS_VARIANTS[assetReturn.status] ?? "secondary"}
                            className="rounded-full"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <InfoRow label="Recorded By" value={assetReturn.recordedBy} />
                    <InfoRow label="Inspected By" value={assetReturn.inspectedBy} />
                </div>

                <div className="space-y-3 rounded-xl border border-gray-200 p-4">
                    <InfoRow label="Return Notes" value={assetReturn.notes} />
                    <InfoRow label="Inspection Notes" value={assetReturn.inspectionNotes} />
                </div>

                <div className="flex justify-end border-t border-gray-100 pt-4">
                    <Button variant="secondary" outlined onClick={onClose}>
                        <FiXCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                        Close
                    </Button>
                </div>
            </div>
        </Modal>
    );
}
