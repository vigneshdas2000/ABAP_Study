# 14 · ABAP Unit Testing & Code Quality

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

---

## 1. ABAP Unit basics
- Test classes are local classes with the addition `FOR TESTING`. They're never executed in production.
- Attributes: `RISK LEVEL HARMLESS | DANGEROUS | CRITICAL` and `DURATION SHORT | MEDIUM | LONG`.
- Run them with **Ctrl+Shift+F10** (SE80/SE38: Program → Execute → Unit Tests), or in ADT.

```abap
CLASS lcl_calculator DEFINITION.
  PUBLIC SECTION.
    METHODS discount IMPORTING iv_amount TYPE p RETURNING VALUE(rv) TYPE p.
ENDCLASS.
CLASS lcl_calculator IMPLEMENTATION.
  METHOD discount.
    rv = COND #( WHEN iv_amount > 1000 THEN iv_amount * '0.10' ELSE 0 ).
  ENDMETHOD.
ENDCLASS.

CLASS ltc_calculator DEFINITION FINAL FOR TESTING
  RISK LEVEL HARMLESS DURATION SHORT.
  PRIVATE SECTION.
    DATA mo_cut TYPE REF TO lcl_calculator.        " CUT = class under test
    METHODS setup.
    METHODS discount_above_limit FOR TESTING.
    METHODS no_discount_below_limit FOR TESTING.
ENDCLASS.

CLASS ltc_calculator IMPLEMENTATION.
  METHOD setup.                                     " runs before EACH test method
    mo_cut = NEW #( ).
  ENDMETHOD.
  METHOD discount_above_limit.
    cl_abap_unit_assert=>assert_equals( act = mo_cut->discount( 2000 ) exp = 200
                                        msg = '10% discount expected' ).
  ENDMETHOD.
  METHOD no_discount_below_limit.
    cl_abap_unit_assert=>assert_initial( mo_cut->discount( 500 ) ).
  ENDMETHOD.
ENDCLASS.
```

## 2. Fixture methods
| Method | When |
|---|---|
| `class_setup` (static) | Once before all tests of the class |
| `setup` | Before each test method |
| `teardown` | After each test method |
| `class_teardown` (static) | Once after all tests |

## 3. Common assertions (CL_ABAP_UNIT_ASSERT)
`assert_equals`, `assert_differs`, `assert_true`, `assert_false`, `assert_initial`, `assert_not_initial`, `assert_bound`, `assert_not_bound`, `assert_subrc`, `assert_char_cp` (pattern), `assert_table_contains`, `fail`.

## 4. Test isolation: test doubles
You shouldn't hit the real DB or other systems in a unit test.
- **Dependency injection**: pass an interface reference into the constructor, and give the test a fake implementation.
- **Test double framework** (`CL_ABAP_TESTDOUBLE`): creates mocks of global interfaces.
- **SQL test double framework** (`CL_OSQL_TEST_ENVIRONMENT`): replaces DB tables with test data for Open SQL.
- **CDS test double framework** (`CL_CDS_TEST_ENVIRONMENT`): tests CDS view logic.
- **Function module test doubles** (`CL_FUNCTION_TEST_ENVIRONMENT`, 7.56+).
- `TEST-SEAM` / `TEST-INJECTION`: replace code blocks in legacy code (a last resort).

```abap
" SQL test double example
CLASS-DATA go_env TYPE REF TO if_osql_test_environment.
METHOD class_setup.
  go_env = cl_osql_test_environment=>create( i_dependency_list = VALUE #( ( 'VBAK' ) ) ).
ENDMETHOD.
METHOD setup.
  go_env->clear_doubles( ).
  DATA lt_vbak TYPE STANDARD TABLE OF vbak WITH EMPTY KEY.
  lt_vbak = VALUE #( ( vbeln = '0000000001' netwr = 5000 ) ).
  go_env->insert_test_data( lt_vbak ).
ENDMETHOD.
METHOD class_teardown.
  go_env->destroy( ).
ENDMETHOD.
```

## 5. Code quality tools
| Tool | Purpose |
|---|---|
| **Extended program check (SLIN)** | Deeper syntax/semantic warnings |
| **Code Inspector (SCI / SCII)** | Configurable checks: performance, security, naming |
| **ATC (ABAP Test Cockpit)** | Central quality framework: runs SCI checks, unit tests, S/4 readiness; can block transport release |
| **Coverage analyzer** | Code coverage of unit tests (ADT or SCOV) |
| **Pretty Printer** | Formatting (Shift+F1) |
| **abapLint / Clean ABAP** | Style guide (SAP's open-source "Clean ABAP") |

## 6. Clean ABAP highlights
- Prefer methods to FORMs, and small methods doing one thing.
- Meaningful names. Drop Hungarian prefixes where your team agrees (modern style).
- Prefer exceptions to return codes, and `RETURNING` to `EXPORTING` for a single result.
- Use the new syntax (inline declarations, VALUE, NEW).
- No magic numbers: use constants.
- Comment *why*, not *what*.

---

## Interview Q&A
**Q: What is ABAP Unit and why use it?**
A: The built-in xUnit framework for automated tests of small code units. It catches regressions early, documents behaviour, enables safe refactoring, and ATC can enforce it before transport.

**Q: Explain setup vs class_setup.**
A: setup runs before every test method (a fresh fixture per test). class_setup runs once for the whole test class (expensive shared setup such as creating the SQL test environment).

**Q: How do you unit test a method that reads the database?**
A: Either inject a data-access interface and pass a test double, or use the OSQL test double framework so the SELECT reads from injected test data instead of the real table.

**Q: What is ATC?**
A: ABAP Test Cockpit: a central tool to run static checks (Code Inspector variants), unit tests and S/4HANA readiness checks, with exemptions and quality gates integrated into the transport release.

**Q: What does RISK LEVEL mean?**
A: It declares whether a test changes persistent data: HARMLESS (none), DANGEROUS, or CRITICAL (system settings). The client settings decide which levels may run.

**Q: What is a test seam?**
A: TEST-SEAM marks code in production logic that TEST-INJECTION can replace during unit tests. It's useful for legacy code without dependency injection, but it's considered a workaround.
