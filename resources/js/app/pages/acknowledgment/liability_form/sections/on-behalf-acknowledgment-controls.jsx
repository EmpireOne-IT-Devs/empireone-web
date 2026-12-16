import React, { useState } from "react";
import { UserCheck } from "lucide-react";
import Button from "@/app/_components/button";
import Checkbox from "@/app/_components/checkbox";
import Confirmation from "@/app/_components/confirmation";
import TextArea from "@/app/_components/textarea";
import { getAccountabilityDocument } from "./accountability-template";

const ACTION = "acknowledge-on-behalf";
const MIN_NOTE_LENGTH = 5;

export default function OnBehalfAcknowledgmentControls({ form, run, busy, actionError, reload, onAttempt, onAcknowledged }) {
    const [open, setOpen] = useState(false);
    const [accepted, setAccepted] = useState(false);
    const [note, setNote] = useState("");
    const [attempted, setAttempted] = useState(false);

    if (!form.canAcknowledgeOnBehalf || !getAccountabilityDocument(form)) return null;

    const error = attempted ? actionError : null;
    const acceptedError = error?.errors?.accepted?.[0];
    const noteError = error?.errors?.note?.[0];
    const generalError = error && !acceptedError && !noteError ? (error.errors?.signature?.[0] ?? error.message) : null;
    const ready = accepted && note.trim().length >= MIN_NOTE_LENGTH;

    const close = () => {
        if (!busy) setOpen(false);
    };

    const submit = async (event) => {
        event.preventDefault();
        if (!ready) return;
        setAttempted(true);
        onAttempt?.();
        const succeeded = await run(ACTION, { accepted, templateVersion: form.templateVersion, note: note.trim() });
        if (succeeded) {
            setOpen(false);
            onAcknowledged?.();
        }
    };

    return (
        <>
            <Button
                type="button"
                variant="secondary"
                outlined
                disabled={Boolean(busy)}
                onClick={() => {
                    setAttempted(false);
                    setOpen(true);
                }}
                ariaLabel={`Acknowledge liability form ${form.id} on behalf of ${form.employeeName}`}
            >
                <UserCheck className="mr-2 h-4 w-4" aria-hidden="true" />
                Acknowledge on behalf
            </Button>

            <Confirmation isOpen={open} onClose={close} title={`Acknowledge ${form.id} on behalf?`}>
                <form onSubmit={submit} className="space-y-4 pt-1">
                    <p className="text-sm text-gray-600">
                        You are confirming that {form.employeeName} received asset {form.assetTag || "without an asset tag"}. Your name and your own
                        signature on file will be recorded on the form, so the employee's profile and signature are not
                        needed. This issues the asset and cannot be undone.
                    </p>
                    <Checkbox
                        name="accept-on-behalf"
                        label={`I confirm ${form.employeeName} received the listed asset.`}
                        checked={accepted}
                        onChange={(event) => setAccepted(event.target.checked)}
                        disabled={Boolean(busy)}
                        required
                        error={acceptedError}
                    />
                    <div className="space-y-1 pt-2">
                        <TextArea
                            name="on_behalf_note"
                            label="Reason for acknowledging on behalf"
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            rows={3}
                            minLength={MIN_NOTE_LENGTH}
                            maxLength={500}
                            required
                            disabled={Boolean(busy)}
                            error={noteError}
                        />
                        <p className="text-xs text-gray-500">At least {MIN_NOTE_LENGTH} characters. The note is kept on the form for audit.</p>
                    </div>
                    {generalError && (
                        <div role="alert" className="space-y-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                            <p>{generalError}</p>
                            {error.status === 409 && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    outlined
                                    onClick={() => {
                                        setOpen(false);
                                        setAttempted(false);
                                        reload();
                                    }}
                                >
                                    Reload form
                                </Button>
                            )}
                        </div>
                    )}
                    <div className="flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
                        <Button type="button" variant="light" outlined disabled={Boolean(busy)} onClick={close}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="secondary" loading={busy === ACTION} disabled={!ready || Boolean(busy)}>
                            Acknowledge on behalf
                        </Button>
                    </div>
                </form>
            </Confirmation>
        </>
    );
}
