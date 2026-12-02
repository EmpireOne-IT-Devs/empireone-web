import React, { useRef } from "react";
import { AlertTriangle } from "lucide-react";
import Confirmation from "@/app/_components/confirmation";
import Button from "@/app/_components/button";

export default function DeleteAssetDialog({ isOpen, onClose, onConfirm, busy = false, error = null, ...content }) {
    // The page clears its selection on close; keep showing the last asset while the dialog fades out.
    const shown = useRef(content);
    if (isOpen) shown.current = content;
    const { label, warning } = shown.current;

    const close = () => {
        if (!busy) onClose();
    };

    return (
        <Confirmation isOpen={isOpen} onClose={close} title={`Delete ${label ?? "asset"}?`}>
            <div className="space-y-4 pt-1">
                <p className="text-sm text-gray-600">
                    This removes the asset from the inventory lists. Its asset tag cannot be used again.
                </p>
                {warning && (
                    <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{warning}</span>
                    </p>
                )}
                {error && (
                    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                        {error}
                    </p>
                )}
                <div className="flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
                    <Button type="button" variant="light" outlined disabled={busy} onClick={close}>
                        Cancel
                    </Button>
                    <Button type="button" variant="danger" loading={busy} onClick={onConfirm}>
                        Delete
                    </Button>
                </div>
            </div>
        </Confirmation>
    );
}
