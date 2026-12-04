import {
  AfterViewInit,
  Component,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  ViewChild,
} from "@angular/core";
import {
  MatTableDataSource,
  MatTable,
  MatColumnDef,
  MatHeaderCellDef,
  MatHeaderCell,
  MatCellDef,
  MatCell,
  MatHeaderRowDef,
  MatHeaderRow,
  MatRowDef,
  MatRow,
} from "@angular/material/table";
import { MatSort, MatSortHeader } from "@angular/material/sort";
import { MatPaginator } from "@angular/material/paginator";
import { RowPredicate, TableRow } from "./table-row";
import { TitleCasePipe } from "@angular/common";

@Component({
  selector: "app-table",
  templateUrl: "./table.component.html",
  imports: [
    MatTable,
    MatSort,
    MatColumnDef,
    MatHeaderCellDef,
    MatHeaderCell,
    MatSortHeader,
    MatCellDef,
    MatCell,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRowDef,
    MatRow,
    MatPaginator,
    TitleCasePipe,
  ],
})
export class TableComponent implements OnInit, OnChanges, AfterViewInit {
  @ViewChild(MatSort) sort!: MatSort;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @Input() displayedColumns: string[] = [];
  @Input() data: TableRow[] = [];
  @Input() isSort = false;
  @Input() isPaginator = false;
  @Input() pageSizeOptions: number[] = [5, 10, 25, 100];
  /**
   * How a row is matched against the data source filter. Owned by the table
   * (not set from outside on its data source), so a filter component only has
   * to write the filter string.
   */
  @Input() filterPredicate?: RowPredicate;
  public dataSource: MatTableDataSource<TableRow>;
  constructor() {
    this.dataSource = new MatTableDataSource<TableRow>();
    this.dataSource.data = [];
  }

  ngOnInit(): void {
    this.dataSource.data = this.data;
    this.applyFilterPredicate();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["data"] && !changes["data"].firstChange) {
      this.load(this.data);
    }
    if (changes["filterPredicate"] && !changes["filterPredicate"].firstChange) {
      this.applyFilterPredicate();
    }
  }

  ngAfterViewInit(): void {
    this.dataSource.sort = this.sort;
    this.dataSource.paginator = this.paginator;
  }

  public load(data: TableRow[]): void {
    this.dataSource.data = data;
  }

  private applyFilterPredicate(): void {
    if (this.filterPredicate) {
      this.dataSource.filterPredicate = this.filterPredicate;
    }
  }
}
