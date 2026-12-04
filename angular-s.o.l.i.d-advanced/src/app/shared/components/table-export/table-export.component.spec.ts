import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MatButtonModule } from "@angular/material/button";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";

import { MatTableDataSource } from "@angular/material/table";
import { utils } from "xlsx";
import { TableExportComponent } from "./table-export.component";

describe("TableExportComponent", () => {
  let component: TableExportComponent;
  let fixture: ComponentFixture<TableExportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MatButtonModule, NoopAnimationsModule, TableExportComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TableExportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("renders the export button", () => {
    expect(fixture.nativeElement.querySelector("button")).toBeTruthy();
  });

  describe("download", () => {
    it("exports only the filtered rows, as Sheet1", () => {
      const ds = new MatTableDataSource<Record<string, unknown>>([
        { name: "John", age: 20 },
        { name: "Juan", age: 40 },
      ]);
      ds.filterPredicate = (row, filter) => row["name"] === filter;
      ds.filter = "Juan";
      fixture.componentRef.setInput("matTableDataSource", ds);

      const toSheet = spyOn(utils, "json_to_sheet").and.callThrough();
      const save = spyOn(component, "saveFile");

      component.download();

      expect(toSheet).toHaveBeenCalledOnceWith([{ name: "Juan", age: 40 }]);
      expect(save).toHaveBeenCalledTimes(1);
      const wb = save.calls.mostRecent().args[0];
      expect(wb.SheetNames).toEqual(["Sheet1"]);
      expect(utils.sheet_to_json(wb.Sheets["Sheet1"])).toEqual([
        { name: "Juan", age: 40 },
      ]);
    });

    it("exports every row when no filter is set", () => {
      const ds = new MatTableDataSource<Record<string, unknown>>([
        { a: 1 },
        { a: 2 },
      ]);
      fixture.componentRef.setInput("matTableDataSource", ds);
      const save = spyOn(component, "saveFile");

      component.download();

      const wb = save.calls.mostRecent().args[0];
      expect(utils.sheet_to_json(wb.Sheets["Sheet1"]).length).toBe(2);
    });
  });
});
