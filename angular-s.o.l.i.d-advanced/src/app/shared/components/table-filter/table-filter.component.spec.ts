import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ReactiveFormsModule } from "@angular/forms";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { NoopAnimationsModule } from "@angular/platform-browser/animations";

import { MatTableDataSource } from "@angular/material/table";
import { TableFilterComponent } from "./table-filter.component";
import { IItemForm } from "./table-filter.interface";

describe("TableFilterComponent", () => {
  let component: TableFilterComponent;
  let fixture: ComponentFixture<TableFilterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      // The template is a reactive form of mat-form-field / matInput /
      // mat-select. Every one of those needs its module declared here.
      imports: [
        ReactiveFormsModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        NoopAnimationsModule,
        TableFilterComponent,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TableFilterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("renders no form until it is given items", () => {
    // The form is behind @if (items.length >= 1).
    expect(fixture.nativeElement.querySelector("form")).toBeNull();
  });

  describe("with items", () => {
    const items: IItemForm[] = [
      {
        name: "search",
        columns: ["name", "email"],
        type: "input",
        placeholder: "p",
      },
      {
        name: "age",
        columns: ["age"],
        type: "select",
        placeholder: "p",
        itemValue: [{ value: "20", label: "20", type: "number" }],
      },
    ];
    let dataSource: MatTableDataSource<Record<string, unknown>>;

    beforeEach(() => {
      dataSource = new MatTableDataSource<Record<string, unknown>>([]);
      // The outer fixture already ran ngOnInit with no items, so start a new
      // one whose inputs are set before its first detectChanges.
      fixture = TestBed.createComponent(TableFilterComponent);
      component = fixture.componentInstance;
      fixture.componentRef.setInput("matTableDataSource", dataSource);
      fixture.componentRef.setInput("items", items);
      fixture.detectChanges();
    });

    it("applyFilter writes one JSON entry per form control to the data source", () => {
      component.formGroup.setValue({ search: "jo", age: "20" });
      component.applyFilter();

      expect(JSON.parse(dataSource.filter)).toEqual([
        { name: "search", value: "jo", columns: ["name", "email"] },
        { name: "age", value: "20", columns: ["age"] },
      ]);
    });

    it("does not touch the data source filterPredicate", () => {
      const original = dataSource.filterPredicate;
      component.applyFilter();
      expect(dataSource.filterPredicate).toBe(original);
    });

    it("re-applies the filter when the form changes", () => {
      component.formGroup.patchValue({ search: "pedro" });
      expect(JSON.parse(dataSource.filter)[0].value).toBe("pedro");
    });

    it("stops listening once destroyed", () => {
      component.formGroup.patchValue({ search: "a" });
      const before = dataSource.filter;
      fixture.destroy();
      component.formGroup.patchValue({ search: "b" });
      expect(dataSource.filter).toBe(before);
    });
  });
});
