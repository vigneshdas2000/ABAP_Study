# 03 · Modularization

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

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

## Interview Q&A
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
