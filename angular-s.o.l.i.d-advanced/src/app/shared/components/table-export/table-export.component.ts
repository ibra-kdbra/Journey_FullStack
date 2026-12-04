import { Component, Input } from "@angular/core";
import { MatTableDataSource } from "@angular/material/table";
import { utils, WorkBook, WorkSheet, writeFileXLSX } from "xlsx";
import { TableRow } from "../table/table-row";
import { MatButton } from "@angular/material/button";

@Component({
  selector: "app-table-export",
  templateUrl: "./table-export.component.html",
  imports: [MatButton],
})
export class TableExportComponent {
  @Input()
  matTableDataSource!: MatTableDataSource<TableRow>;
  @Input() label = "Download";

  public download(): void {
    // generate worksheet
    const ws: WorkSheet = utils.json_to_sheet(
      this.matTableDataSource.filteredData,
    );
    // generate workbook and add the worksheet
    const wb: WorkBook = utils.book_new();
    utils.book_append_sheet(wb, ws, "Sheet1");
    // save to file
    this.saveFile(wb);
  }

  /** Separate from download() so the browser file write can be replaced in tests. */
  public saveFile(wb: WorkBook): void {
    writeFileXLSX(wb, `excel.xlsx`, { compression: true });
  }
}
