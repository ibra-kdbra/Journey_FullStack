import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideAnimations } from '@angular/platform-browser/animations';

import { AppComponent } from './app.component';
import { TableComponent } from './shared/components/table/table.component';

describe('AppComponent', () => {
  beforeEach(async () => {
    // AppComponent is standalone and imports the table, filter and export
    // components itself; only the animations provider main.ts supplies is added.
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideAnimations()]
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('uses only reserved example.com sample addresses', () => {
    const app = TestBed.createComponent(AppComponent).componentInstance;
    expect(app.dataSource.length).toBe(9);
    for (const row of app.dataSource) {
      expect(String(row['email'])).toMatch(/^[a-z]+@example\.com$/);
    }
  });

  it(`should have as title 'app'`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance.title).toEqual('app');
  });

  it('renders the page heading', () => {
    // The generated spec asserted `.content span` contained
    // "app app is running!" - scaffold text this template never had.
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('header span')?.textContent).toContain(
      'Principles SOLID And Advanced Angular'
    );
  });

  it('shows the runtime row in every table', fakeAsync(() => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const tables = fixture.debugElement.queryAll(By.directive(TableComponent));
    expect(tables.length).toBe(7);

    tick(1000);
    fixture.detectChanges();

    for (const t of tables) {
      const rows = (t.componentInstance as TableComponent).dataSource.data;
      expect(rows.some(r => r['name'] === 'Gonzalo')).toBeTrue();
    }
  }));
});

describe('AppComponent.predicate', () => {
  const app = new AppComponent();
  const john = { name: 'John', age: 20, email: 'john@example.com', status: 'active' };
  const juan = { name: 'Juan', age: 40, email: 'juan@example.com', status: 'disabled' };
  const search = (value: string) => ({ name: 'search', value, columns: ['name', 'email'] });
  const age = (value: string) => ({ name: 'age', value, columns: ['age'] });
  const status = (value: string) => ({ name: 'status', value, columns: ['status'] });
  const run = (row: Record<string, unknown>, ...filters: object[]) =>
    app.predicate(row, JSON.stringify(filters));

  it('matches every row when every filter is empty', () => {
    expect(run(john, search(''), age(''), status(''))).toBeTrue();
    expect(run(juan, search(''), age(''), status(''))).toBeTrue();
  });

  it('matches every row when there are no filters at all', () => {
    expect(run(john)).toBeTrue();
  });

  it('search is a case-insensitive substring match on any of its columns', () => {
    expect(run(john, search('JOH'))).toBeTrue();
    expect(run(john, search('example.com'))).toBeTrue();
    expect(run(john, search('zzz'))).toBeFalse();
  });

  it('select filters need an exact (case-insensitive) match, coercing numbers', () => {
    expect(run(john, age('20'))).toBeTrue();
    expect(run(john, age('2'))).toBeFalse();
    expect(run(john, status('ACTIVE'))).toBeTrue();
    expect(run(john, status('act'))).toBeFalse();
  });

  it('combines filters with AND', () => {
    expect(run(john, search('jo'), age('20'), status('active'))).toBeTrue();
    expect(run(john, search('jo'), age('40'), status('active'))).toBeFalse();
    expect(run(juan, search('jo'), age('40'))).toBeFalse();
  });
});
