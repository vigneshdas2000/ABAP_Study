# 03 · Modularization

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

Modularization means breaking a program into reusable units for readability, reuse and maintenance.

| Technique | Scope | Status |
|---|---|---|
| Macros (`DEFINE`) | Within one program | Avoid: can't be debugged |
| Includes | Source code split | For organisation only, no parameters |
| Subroutines (`FORM`) | Local (or external, via PERFORM IN PROGRAM) | Obsolete for new code |
| Function modules | Global (function group) | Still widely used, RFC, BAPIs |
| Methods | Local or global classes | **Preferred today** |

---

## 1. Subroutines
```abap
PERFORM calc_total USING lv_qty lv_price CHANGING lv_total.

FORM calc_total USING    pv_qty   TYPE i
                         pv_price TYPE p
                CHANGING cv_total TYPE p.
  cv_total = pv_qty * pv_price.
ENDFORM.
```
**Parameter passing**
| Syntax | Meaning |
|---|---|
| `USING p` | Pass by reference (changes affect the caller, even though "USING") |
| `USING VALUE(p)` | Pass by value |
| `CHANGING p` | By reference |
| `CHANGING VALUE(p)` | Pass by value **and result**: copied back only on a normal ENDFORM |
| `TABLES` | Internal tables (obsolete) |

## 2. Function modules (SE37)
- They live in a **function group** (SE80/SE37). Its main program is `SAPL<fgroup>`, and the **TOP include** holds global data shared by all FMs in the group.
- Interface: IMPORTING, EXPORTING, CHANGING, TABLES, EXCEPTIONS (classic) or RAISING class-based exceptions.
- Processing types: **Normal**, **Remote-enabled (RFC)**, **Update module** (V1/V2).

```abap
CALL FUNCTION 'Z_GET_CUSTOMER'
  EXPORTING
    iv_kunnr    = lv_kunnr
  IMPORTING
    es_customer = ls_kna1
  EXCEPTIONS
    not_found   = 1
    OTHERS      = 2.
CASE sy-subrc.
  WHEN 1. MESSAGE 'Customer not found' TYPE 'E'.
ENDCASE.
```
Inside the FM: `RAISE not_found.` (or `MESSAGE ... RAISING not_found.`).

### RFC function modules
- Parameters must be **pass by value**, and you can't use generic types or references.
- Call types: `DESTINATION 'X'` (sync), `STARTING NEW TASK` (async), `IN BACKGROUND TASK` (tRFC).
- Destinations are maintained in **SM59**.

### Update function modules
Called with `CALL FUNCTION ... IN UPDATE TASK`. They run on `COMMIT WORK` in the update work process.
- **V1**: critical, time-sensitive (e.g. document posting). **V2**: secondary (statistics).
- Errors show in **SM13**.

## 3. Includes
```abap
INCLUDE zprog_top.   " global data
INCLUDE zprog_sel.   " selection screen
INCLUDE zprog_f01.   " FORMs / local classes
```
A typical report layout: TOP / SEL / Fxx / Oxx (PBO) / Ixx (PAI).

## 4. Methods (preview — see topic 06)
```abap
CLASS lcl_calc DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS total IMPORTING iv_qty TYPE i iv_price TYPE p
                        RETURNING VALUE(rv_total) TYPE p.
ENDCLASS.
CLASS lcl_calc IMPLEMENTATION.
  METHOD total.
    rv_total = iv_qty * iv_price.
  ENDMETHOD.
ENDCLASS.

DATA(lv_total) = lcl_calc=>total( iv_qty = 5 iv_price = '10.50' ).
```

---

## Common pitfalls
- Assuming `USING` without VALUE is safe from modification. It isn't.
- Making an FM RFC-enabled with reference parameters. It won't activate.
- Calling one FM of a large function group loads the whole group into memory.

## Interview Q&A (basics)
**Q: Difference between a subroutine and a function module?**
A: A subroutine is local to a program, has no formal exception handling, and can't be called remotely. An FM is global in a function group, has a defined interface with exceptions, can be RFC-enabled, and can be tested standalone in SE37.

**Q: What is the TOP include of a function group?**
A: It holds the global declarations of the group, shared by all FMs in the group during the internal session.

**Q: Pass by value vs pass by reference?**
A: By reference passes the address, so changes reflect immediately in the caller. By value passes a copy. Value-and-result copies back only on successful completion.

**Q: What is an update function module and when is it executed?**
A: An FM with processing type "update module", called IN UPDATE TASK. It's collected and executed on COMMIT WORK by the update work process, which guarantees an all-or-nothing database LUW.

**Q: Why avoid macros?**
A: You can't debug into them step by step, and they hurt readability. Methods are preferred.

---

## Deep dive (5+ years)

### SAP LUW, update task & bundling — the topic seniors are grilled on
- A **DB LUW** ends at each implicit or explicit DB commit (every dialog step!). An **SAP LUW** spans several dialog steps and makes them all-or-nothing by **bundling**:
  - `CALL FUNCTION ... IN UPDATE TASK` registers the call (stored in VBLOG tables VBHDR/VBMOD/VBDATA). It runs in the **update work process** at `COMMIT WORK`.
  - `PERFORM ... ON COMMIT` runs in the same work process at COMMIT, before the update task starts. It's registered once even if called multiple times.
  - `CALL FUNCTION ... IN BACKGROUND TASK` (tRFC) runs after the commit.
- **V1 updates** (time-critical, in one DB LUW, synchronous or asynchronous) vs **V2** (statistics, after V1 succeeds, lower priority). A V1 error rolls back the whole update and sets the update record to error (SM13). The user often only gets an express mail.
- `COMMIT WORK` (async update, the dialog continues) vs `COMMIT WORK AND WAIT` (sync, needed when you read the data immediately or chain BAPIs) vs `SET UPDATE TASK LOCAL` (the update runs in the same work process at commit, with no VB* tables, so it's faster for batch, but you lose the separation).
- **Never `COMMIT WORK` inside BAPIs, user exits or BADIs** called during a standard transaction: it breaks the SAP LUW of the standard application (partial postings). This is a classic production incident.
- Update FMs can't use `COMMIT`, `CALL SCREEN`, `SUBMIT` or messages other than A/X (they terminate the update).

### Function groups in depth
- A call to any FM loads the whole function group (`SAPL<FG>`) including its TOP data. The global data stays alive for the **internal session**, so a second call sees the state of the first. That's used deliberately (buffering in the FG, e.g. `*_SINGLE_READ` FMs) and also a source of bugs (stale buffers in loops). Look for `*_REFRESH` / `INIT` FMs in standard groups.
- Design rule: keep groups small and cohesive. A huge FG means load time and memory.
- RFC FM interface rules: pass by value, flat or deep DDIC types (no generic or references), no `TABLES` needed (use EXPORTING table types). **Unified Connectivity** (UCON, transaction UCONCOCKPIT) can block RFC-enabled FMs not on the allowlist, so new RFC FMs must be registered.

### Dynamic programming
```abap
" Dynamic call
DATA(lv_fm) = 'Z_PROCESS_' && lv_type.
CALL FUNCTION lv_fm EXPORTING iv_data = ls_data EXCEPTIONS OTHERS = 1.

" Dynamic method call with parameter table
DATA(lt_par) = VALUE abap_parmbind_tab( ( name = 'IV_ID' kind = cl_abap_objectdescr=>exporting value = REF #( lv_id ) ) ).
CALL METHOD (lv_class)=>(lv_method) PARAMETER-TABLE lt_par.

" RTTS: build a table type at runtime
DATA(lo_struct) = CAST cl_abap_structdescr( cl_abap_typedescr=>describe_by_name( 'MARA' ) ).
DATA(lo_table)  = cl_abap_tabledescr=>create( lo_struct ).
DATA lr_data TYPE REF TO data.
CREATE DATA lr_data TYPE HANDLE lo_table.
ASSIGN lr_data->* TO FIELD-SYMBOL(<lt_any>).
SELECT * FROM (lv_tabname) INTO TABLE @<lt_any> UP TO 100 ROWS.
```
Uses: generic table downloads, config-driven processing, ALV of any table. Risks: dumps at runtime (`CALL_FUNCTION_NOT_FOUND`, `CX_SY_DYN_CALL_*`), invisible in where-used lists, and SQL injection if names come from users. Validate with `CL_ABAP_DYN_PRG=>check_table_name_str`.

### Modularization design (what you'd say as a lead)
- New code uses **classes**: global for reuse and testability, local for report-specific logic. FMs only where technically required: RFC, update tasks, BAPIs, some exits.
- Wrap legacy FMs in classes (adapter) for testability and clean exception handling.
- Single responsibility, dependency injection through interfaces, and no global data in reports except selection screens.

## Senior interview Q&A
**Q: A user reports that the document was created but the follow-up Z table wasn't updated. How do you investigate?**
A: Check SM13 for failed update records (V1/V2) and their error. Check whether the Z update was done via a direct DB write in an exit after the standard commit, or by a COMMIT inside the exit, splitting the LUW. The fix is to register the Z update IN UPDATE TASK (or PERFORM ON COMMIT) so it's part of the same SAP LUW as the standard document.

**Q: Why must you never COMMIT WORK inside a user exit or BADI of a standard transaction?**
A: The standard application has bundled its updates for its own COMMIT at save. An early commit executes a partial set (or triggers the update task prematurely), which can leave inconsistent documents and breaks rollback. Use update-task FMs or PERFORM ON COMMIT instead.

**Q: COMMIT WORK vs COMMIT WORK AND WAIT vs SET UPDATE TASK LOCAL?**
A: Plain COMMIT triggers an asynchronous update and continues. AND WAIT waits for the update to finish and returns its result in SY-SUBRC. SET UPDATE TASK LOCAL processes the update in the same work process at commit, without VB tables. It's faster for mass processing, but you lose asynchronous decoupling and SM13 restart.

**Q: You call a standard FM in a loop and get wrong results from the second iteration. Why?**
A: The function group buffers data in its global TOP memory, which persists across calls in the same internal session. Call the corresponding refresh/initialise FM of the group between iterations, or use a fresh internal session (e.g. via SUBMIT or RFC DESTINATION 'NONE').

**Q: What is UCON and why does it matter when you create an RFC FM?**
A: Unified Connectivity restricts which RFC-enabled function modules can be called from outside. In systems with UCON active, a new RFC FM must be added to the allowlist (default communication assembly), otherwise external calls fail.

**Q: When is dynamic programming justified?**
A: For generic tools (generic upload/download, mass maintenance of any table, framework dispatch by configuration). Mention the cost: no static checks, no where-used, runtime dumps, security validation. Prefer polymorphism (interfaces + a factory) over dynamic names in business logic.
