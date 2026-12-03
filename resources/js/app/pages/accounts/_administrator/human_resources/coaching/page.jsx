import React, { useEffect, useState } from "react";
import Layout from "../../../layout";
import TableSection from "./_sections/table-section";
import store from "@/app/store/store";
import { get_reach_thunk } from "@/app/redux/employee-relation-thunk";
import PaginationSection from "./_sections/pagination-section";
import HeaderSection from "./_sections/header-section";

export default function Page() {
    const [isloading, setIsloading] = useState(true);
    useEffect(() => {
        async function get_data(params) {
            try {
                setIsloading(true);
                await store.dispatch(get_reach_thunk());
                setIsloading(false);
            } catch (error) {
                setIsloading(false);
            }
        }
        get_data();
    }, [window.location.search]);
    return (
        <Layout>
            <HeaderSection />
            <div className="flex flex-col gap-3">
                <TableSection isloading={isloading} />
                <PaginationSection />
            </div>
        </Layout>
    );
}
