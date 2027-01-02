import React from "react";
import { useSelector } from "react-redux";
import { router } from "@inertiajs/react";

export default function HeaderSection() {
    // const { data } = useSelector((store) => store.app);
    // const locations = data?.locations || [];

    // const searchParams =
    //     typeof window !== "undefined"
    //         ? new URLSearchParams(window.location.search)
    //         : null;

    // const currentLocationId =
    //     searchParams?.get("location_id") ||
    //     (locations[0]?.id ? String(locations[0].id) : "");

    // const handleLocationChange = (e) => {
    //     if (typeof window === "undefined") return;

    //     const selectedLocationId = e.target.value;
    //     const params = new URLSearchParams(window.location.search);

    //     if (selectedLocationId) {
    //         params.set("location_id", selectedLocationId);
    //     } else {
    //         params.delete("location_id");
    //     }

    //     const queryString = params.toString();
    //     const nextUrl = queryString
    //         ? `${window.location.pathname}?${queryString}`
    //         : window.location.pathname;

    //     router.get(nextUrl, {}, { preserveState: true, preserveScroll: true });
    // };

    return (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 my-3">
            <div className="flex flex-col gap-2">
                <div className="text-2xl font-black">Employee Relations</div>
                <div className="text-gray-600">
                    Manage employee concerns, communication, and workplace engagement
                </div>
            </div>

            {/* <div className="w-full sm:w-64">
                <label
                    htmlFor="location_id"
                    className="block text-xs font-medium text-gray-500 mb-1"
                >
                    Location
                </label>
                <select
                    id="location_id"
                    name="location_id"
                    value={currentLocationId}
                    onChange={handleLocationChange}
                    className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                    <option value="null">All</option>
                    {locations.map((loc) => (
                        <option key={loc.id} value={String(loc.id)}>
                            {loc.name}
                        </option>
                    ))}
                </select>
            </div> */}
        </div>
    );
}