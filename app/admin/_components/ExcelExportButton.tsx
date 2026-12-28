'use client';

import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { buttonClass } from '@/app/components/ui/Button';

export type ExcelCellValue = string | number | boolean | null | undefined;
export type ExcelRowData = Record<string, ExcelCellValue>;

export interface ExcelColumn {
    header: string;
    key: string;
    width: number;
    type?: 'text' | 'currency' | 'date' | 'number';
}

interface ExcelExportButtonProps {
    data: ExcelRowData[];
    columns: ExcelColumn[];
    filename: string;
    sheetName?: string;
    buttonLabel?: string;
    iconOnly?: boolean;
    ariaLabel?: string;
    className?: string;
}

function neutralizeFormula(value: string): string {
    return /^[\t\r\n]|^\s*[=+\-@]/.test(value) ? `'${value}` : value;
}

export function ExcelExportButton({
    data,
    columns,
    filename,
    sheetName = 'Sheet1',
    buttonLabel = 'Export',
    iconOnly = false,
    ariaLabel,
    className,
}: ExcelExportButtonProps) {
    const [isExporting, setIsExporting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleExport = async () => {
        if (data.length === 0) return;

        setIsExporting(true);
        setError(null);
        try {
            const [{ default: ExcelJS }, { saveAs }] = await Promise.all([
                import('exceljs'),
                import('file-saver'),
            ]);
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet(sheetName);

            worksheet.columns = columns.map((col) => ({
                header: col.header,
                key: col.key,
                width: col.width,
            }));

            const headerRow = worksheet.getRow(1);
            headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            headerRow.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF2B2B2B' },
            };

            data.forEach((row) => {
                const formattedRow: Record<string, string | number | Date> = {};
                columns.forEach((col) => {
                    const raw = row[col.key];
                    if (raw === null || raw === undefined) {
                        formattedRow[col.key] = '';
                    } else if (col.type === 'currency' || col.type === 'number') {
                        const num = Number(raw);
                        formattedRow[col.key] = Number.isFinite(num) ? num : neutralizeFormula(String(raw));
                    } else if (col.type === 'date') {
                        const parsed = new Date(String(raw));
                        formattedRow[col.key] = Number.isNaN(parsed.getTime())
                            ? neutralizeFormula(String(raw))
                            : parsed;
                    } else {
                        formattedRow[col.key] = neutralizeFormula(String(raw));
                    }
                });
                const addedRow = worksheet.addRow(formattedRow);
                columns.forEach((col, index) => {
                    const cell = addedRow.getCell(index + 1);
                    if (col.type === 'currency' && typeof cell.value === 'number') {
                        cell.numFmt = '"RM "#,##0.00';
                    } else if (col.type === 'date' && cell.value instanceof Date) {
                        cell.numFmt = 'yyyy-mm-dd hh:mm';
                    }
                });
            });

            worksheet.views = [{ state: 'frozen', ySplit: 1 }];

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            const dateStamp = new Date().toISOString().split('T')[0];
            saveAs(blob, `${filename}_${dateStamp}.xlsx`);
        } catch {
            setError('Export failed. Please try again.');
        } finally {
            setIsExporting(false);
        }
    };

    const resolvedClassName =
        className ??
        (iconOnly
            ? 'inline-flex items-center justify-center w-10 h-10 rounded-[10px] bg-surface border border-border-strong text-ink hover:bg-subtle disabled:opacity-45 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25'
            : buttonClass({ variant: 'secondary', size: 'md' }));

    return (
        <div className="inline-flex flex-col items-end">
            <button
                type="button"
                onClick={() => void handleExport()}
                disabled={isExporting || data.length === 0}
                aria-label={ariaLabel ?? buttonLabel}
                title={ariaLabel ?? buttonLabel}
                className={resolvedClassName}
            >
                {isExporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                    <Download className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                )}
                {!iconOnly && buttonLabel}
            </button>
            {error && <span className="text-[11px] text-red-600 mt-1">{error}</span>}
        </div>
    );
}
