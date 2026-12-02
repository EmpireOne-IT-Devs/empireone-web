import Pagination from "@/app/_components/pagination";
import React from "react";
import { useSelector } from "react-redux";

export default function PaginationSection() {

    const { job_requisitions } = useSelector((store) => store.job_requisitions);
    return (
        <>
            <Pagination data={job_requisitions} />
        </>
    );
}
