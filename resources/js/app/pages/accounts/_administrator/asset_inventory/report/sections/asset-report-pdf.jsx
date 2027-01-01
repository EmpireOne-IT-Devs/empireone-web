import React from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { describeScope, formatDateTime } from "./report-types";

const styles = StyleSheet.create({
    page: {
        paddingTop: 38,
        paddingHorizontal: 24,
        paddingBottom: 36,
        fontFamily: "Helvetica",
        fontSize: 7,
        color: "#1e293b",
    },
    title: { fontSize: 16, fontWeight: 700, marginBottom: 5 },
    meta: { fontSize: 8, color: "#64748b", marginBottom: 3 },
    tableHeader: {
        flexDirection: "row",
        marginTop: 12,
        backgroundColor: "#f1f5f9",
        borderBottomWidth: 1,
        borderBottomColor: "#cbd5e1",
    },
    row: {
        flexDirection: "row",
        borderBottomWidth: 0.5,
        borderBottomColor: "#e2e8f0",
    },
    headerCell: { padding: 4, fontSize: 6, fontWeight: 700 },
    cell: { padding: 4, fontSize: 6 },
    footer: {
        position: "absolute",
        bottom: 16,
        left: 24,
        right: 24,
        textAlign: "right",
        fontSize: 7,
        color: "#64748b",
    },
});

export default function AssetReportPDF({ columns, data, report }) {
    const cellWidth = `${100 / Math.max(columns.length, 1)}%`;

    return (
        <Document title={report.name || report.typeLabel || "Asset report"}>
            <Page size="A4" orientation="landscape" style={styles.page} wrap>
                <Text style={styles.title}>{report.name || report.typeLabel || "Asset report"}</Text>
                <Text style={styles.meta}>{report.typeLabel || "Asset report"} · {describeScope(report)}</Text>
                <Text style={styles.meta}>Generated {formatDateTime(report.lastGeneratedAt || report.createdAt)}</Text>
                <View style={styles.tableHeader} fixed>
                    {columns.map((column) => (
                        <Text key={column} style={[styles.headerCell, { width: cellWidth }]}>{column}</Text>
                    ))}
                </View>
                {data.map(({ cells }, rowIndex) => (
                    <View key={rowIndex} style={styles.row} wrap={false}>
                        {columns.map((column, columnIndex) => (
                            <Text key={column} style={[styles.cell, { width: cellWidth }]}>
                                {String(cells[columnIndex] ?? "")}
                            </Text>
                        ))}
                    </View>
                ))}
                <Text
                    style={styles.footer}
                    fixed
                    render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
                />
            </Page>
        </Document>
    );
}
