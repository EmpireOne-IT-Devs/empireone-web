import React from "react";
import { Link } from "@inertiajs/react";
import { Eye, Loader2, Pencil, Trash2 } from "lucide-react";
import Button from "@/app/_components/button";

// Matches the small outlined purple Button, for the case where Edit opens another page.
const EDIT_LINK =
    "inline-flex items-center justify-center rounded-md border border-purple-600 px-3 py-1 text-sm font-medium text-purple-800 transition-colors hover:bg-purple-50";

export default function AssetRowActions({
    label,
    onView,
    onEdit,
    editHref,
    editLoading = false,
    onDelete,
    disabled = false,
    editDisabled = false,
    deleteDisabled = false,
}) {
    return (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Button size="sm" variant="light" outlined disabled={disabled} onClick={onView} ariaLabel={`View ${label}`}>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            {editHref && !editDisabled ? (
                <Link href={editHref} className={EDIT_LINK} aria-label={`Edit ${label}`}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
            ) : (
                <Button
                    size="sm"
                    variant="secondary"
                    outlined
                    disabled={disabled || editDisabled || editLoading}
                    onClick={onEdit}
                    ariaLabel={editLoading ? `Opening ${label}` : `Edit ${label}`}
                >
                    {editLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                </Button>
            )}
            <Button size="sm" variant="danger" outlined disabled={disabled || deleteDisabled} onClick={onDelete} ariaLabel={`Delete ${label}`}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
        </div>
    );
}
