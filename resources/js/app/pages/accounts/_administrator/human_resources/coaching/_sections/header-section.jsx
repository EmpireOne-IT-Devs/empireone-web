import React from "react";

export default function HeaderSection() {

    return (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 my-3">
            <div className="flex flex-col gap-2">
                <div className="text-2xl font-black">Employee Coaching</div>
                <div className="text-gray-600">
                    Manage employee concerns, communication, and workplace engagement
                </div>
            </div>

        </div>
    );
}