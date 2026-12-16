# 14 · ABAP Unit Testing & Code Quality

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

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

## Interview Q&A (basics)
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

---

## Deep dive (5+ years)

### Making legacy code testable (the real-world challenge)
- **Seams**: identify where the code touches the DB, the time (`sy-datum`), other FMs, or the UI. Extract those into methods of an interface and inject them.
- **Steps for a legacy report**: move the logic from FORMs into a local class → extract data access into a DAO interface → write characterisation tests (they capture current behaviour) → refactor safely.
- `TEST-SEAM` / `TEST-INJECTION` lets you replace a code block without refactoring. It's acceptable for quick wins in legacy code, but it ties tests to the implementation.
- **Time dependency**: wrap `sy-datum` / `cl_abap_context_info=>get_system_date( )` in a time provider interface so tests can freeze the date.

### Test double frameworks — when to use which
| Dependency | Technique |
|---|---|
| Your own global interface | `CL_ABAP_TESTDOUBLE=>create( 'ZIF_X' )` + `configure_call( )->returning( )` + `->verify_expectations( )` |
| Open SQL on DDIC tables/CDS | `CL_OSQL_TEST_ENVIRONMENT` (redirects SELECTs to test doubles) |
| CDS view logic (calculations, joins) | `CL_CDS_TEST_ENVIRONMENT=>create( i_for_entity = 'ZI_VIEW' )` and insert data for its dependent entities |
| Function modules | `CL_FUNCTION_TEST_ENVIRONMENT` (7.56+) |
| Authority checks | `CL_AUNIT_AUTHORITY_CHECK` controller (7.56+) |
| RAP BOs | `CL_BOTD_TXBUFDBL_BO_TEST_ENV` (transactional buffer doubles) / `CL_BOTD_MOCKEMLAPI_BO_TEST_ENV` (mock EML API) |
| Legacy, no seams | TEST-SEAM / TEST-INJECTION |

### Test design
- **Given-When-Then** structure and a descriptive method name (`raises_error_for_negative_qty`).
- Test the **behaviour** through the public API, not private methods (if private logic needs its own tests, it probably wants its own class).
- One logical assertion per test, independent tests (no ordering), and fast (`DURATION SHORT`).
- **Test pyramid**: many unit tests, fewer integration tests (with a real DB in a test client, `RISK LEVEL DANGEROUS`), and few end-to-end tests (eCATT/Tricentis/Worksoft for SAP GUI/Fiori).

### Quality gates & CI/CD for ABAP
- **ATC** configuration: a central check system (remote ATC), check variants (performance, security CVA, naming, S/4 readiness, cloud readiness), **exemptions** with approval workflow, and **blocking transport release** on priority 1/2 findings (in SE03/SCI transport organizer settings).
- **Code review** with a checklist (naming, error handling, authority checks, performance, no hard-coding, unit tests present).
- **abapGit** for versioning outside transports, code review in pull requests (GitHub/GitLab), and **abapLint** in CI pipelines for static checks.
- **gCTS** (git-enabled CTS), SAP's integration of transports with Git repositories, plus **Cloud ALM / ChaRM** for change management.
- Metrics: coverage (statement/branch/procedure in ADT), and the trend in ATC findings.

### Clean ABAP: points to defend in a review
- Prefer `RETURNING` and functional style; avoid output parameters mixed with returning.
- Exceptions instead of return codes for errors; don't catch `CX_ROOT` broadly without rethrowing.
- Small classes, low coupling; no `FORM` in new code; no global variables in reports except the selection screen.
- Names describe intent (no `lv_flag2`); constants in interfaces or constant classes, not magic literals.
- Comments explain *why*; code explains *what*.

## Senior interview Q&A
**Q: How do you introduce unit tests into a legacy report with FORMs and SELECTs everywhere?**
A: Start with characterisation tests around the most changed logic. Move FORM logic into a local class step by step, extract DB access behind an interface or use the OSQL test environment, inject the dependencies, and add tests for each change ("boy scout rule"). Use TEST-SEAMs where refactoring is too risky right now.

**Q: How do you unit test a CDS view's logic?**
A: With the CDS test double framework: create an environment for the view under test, insert test data for its dependencies (tables/views), select from the view, and assert on the results, e.g. calculations, CASE logic, joins and filters.

**Q: What is CL_ABAP_TESTDOUBLE and how do you verify interactions?**
A: The ABAP test double framework creates a mock of a global interface. Configure return values (`configure_call( double )->returning( value )`, then call the method with the expected parameters), and verify expected calls (`->and_expect( )->is_called_times( n )` + `cl_abap_testdouble=>verify_expectations( double )`).

**Q: How do you enforce code quality across a team of 15 developers?**
A: A central ATC with an agreed check variant that blocks transport release on critical findings, an exemption process, mandatory peer review with a checklist, unit tests for new classes with coverage targets, Clean ABAP style guidance, and regular review of ATC/SQLM findings.

**Q: Why should tests not depend on the database content of the test client?**
A: Data changes make tests flaky and non-repeatable, and they may fail in other clients or systems. Use test doubles (OSQL/CDS environments) or create and clean up your own data in setup/teardown.

**Q: What's the risk of TEST-SEAM?**
A: It couples production code to tests (test-only code in production logic), makes the code harder to read, and tests the implementation rather than the behaviour. Use it as a transitional tool.
