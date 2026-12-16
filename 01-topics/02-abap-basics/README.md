# 02 · ABAP Basics

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

---

## 1. Data types
| Category | Types |
|---|---|
| Elementary fixed length | `C` (char), `N` (numeric text), `D` (date YYYYMMDD), `T` (time HHMMSS), `X` (hex), `P` (packed), `I` (integer), `F` (float), `INT8`, `DECFLOAT16/34` |
| Elementary variable length | `STRING`, `XSTRING` |
| Complex | Structures, internal tables |
| References | `REF TO data`, `REF TO class` |

```abap
TYPES: BEGIN OF ty_emp,
         empid TYPE n LENGTH 8,
         name  TYPE string,
         sal   TYPE p LENGTH 10 DECIMALS 2,
       END OF ty_emp,
       tt_emp TYPE STANDARD TABLE OF ty_emp WITH DEFAULT KEY.

DATA: ls_emp TYPE ty_emp,
      lt_emp TYPE tt_emp.
```
`TYPE` refers to a type. `LIKE` refers to an existing data object.

## 2. Internal tables
| | Standard | Sorted | Hashed |
|---|---|---|---|
| Access | Index + key | Index + key | Key only |
| Key | Non-unique only | Unique / non-unique | Unique only |
| Key read cost | O(n) (O(log n) with BINARY SEARCH after SORT) | O(log n) | O(1) |
| Best for | Appending, index access | Range reads, partial keys | Large lookups by full key |

```abap
DATA lt_mara TYPE SORTED TABLE OF mara WITH UNIQUE KEY matnr.
DATA lt_hash TYPE HASHED TABLE OF mara WITH UNIQUE KEY matnr.
```

**Secondary keys** (7.02+) let you add a fast key to a standard table:
```abap
DATA lt_vbak TYPE STANDARD TABLE OF vbak
  WITH NON-UNIQUE SORTED KEY by_kunnr COMPONENTS kunnr.
LOOP AT lt_vbak INTO DATA(ls) USING KEY by_kunnr WHERE kunnr = lv_kunnr.
ENDLOOP.
```

### Core operations
```abap
APPEND ls_emp TO lt_emp.                    " standard only (end of table)
INSERT ls_emp INTO TABLE lt_emp.            " any table type (by key)
READ TABLE lt_emp INTO ls_emp WITH KEY empid = '00000001'.
READ TABLE lt_emp INTO ls_emp WITH KEY empid = lv_id BINARY SEARCH. " after SORT
MODIFY lt_emp FROM ls_emp INDEX 1.
DELETE lt_emp WHERE sal < 1000.
SORT lt_emp BY empid.
DELETE ADJACENT DUPLICATES FROM lt_emp COMPARING empid.  " needs SORT first
COLLECT ls_emp INTO lt_emp.                 " sums numeric fields for same key
DESCRIBE TABLE lt_emp LINES DATA(lv_lines). " or lines( lt_emp )
CLEAR / REFRESH / FREE                      " FREE also releases memory
```

### Control-level processing (inside LOOP, table sorted)
`AT FIRST` · `AT NEW field` · `AT END OF field` · `AT LAST` · `SUM`
Note: inside AT…ENDAT, fields to the right of the control field show as `*`.

## 3. Work areas, field symbols, data references
```abap
" Work area: copies each row
LOOP AT lt_emp INTO ls_emp.
  ls_emp-sal = ls_emp-sal * 2.
  MODIFY lt_emp FROM ls_emp.        " needed to write back
ENDLOOP.

" Field symbol: points to the row, no copy, direct change
LOOP AT lt_emp ASSIGNING FIELD-SYMBOL(<fs_emp>).
  <fs_emp>-sal = <fs_emp>-sal * 2.  " table is updated directly
ENDLOOP.

" Data reference
DATA lr_emp TYPE REF TO ty_emp.
LOOP AT lt_emp REFERENCE INTO lr_emp.
  lr_emp->sal = lr_emp->sal * 2.
ENDLOOP.
```
Always check `IS ASSIGNED` before using a field symbol outside a loop.

## 4. Open SQL essentials
```abap
SELECT SINGLE * FROM mara INTO @DATA(ls_mara) WHERE matnr = @lv_matnr.

SELECT vbeln, erdat, kunnr
  FROM vbak
  INTO TABLE @DATA(lt_vbak)
  WHERE erdat IN @s_erdat
  UP TO 100 ROWS.

SELECT a~vbeln, b~posnr, b~matnr
  FROM vbak AS a INNER JOIN vbap AS b ON a~vbeln = b~vbeln
  INTO TABLE @DATA(lt_items)
  WHERE a~kunnr = @p_kunnr.

IF lt_vbak IS NOT INITIAL.
  SELECT vbeln, posnr, netwr FROM vbap
    INTO TABLE @DATA(lt_vbap)
    FOR ALL ENTRIES IN @lt_vbak
    WHERE vbeln = @lt_vbak-vbeln.
ENDIF.
```
DML: `INSERT`, `UPDATE`, `MODIFY` (insert or update), `DELETE`, then `COMMIT WORK` / `ROLLBACK WORK`.

## 5. Important system fields
| Field | Meaning |
|---|---|
| `SY-SUBRC` | Return code (0 = success) |
| `SY-TABIX` | Current row index in LOOP / READ |
| `SY-INDEX` | Loop counter in DO / WHILE |
| `SY-DBCNT` | Rows processed by the last DB operation |
| `SY-UNAME`, `SY-DATUM`, `SY-UZEIT` | User, date, time |
| `SY-UCOMM` | Function code (user command) |
| `SY-LANGU`, `SY-MANDT`, `SY-REPID`, `SY-TCODE` | Language, client, program, transaction |

## 6. Strings
```abap
CONCATENATE lv_a lv_b INTO lv_c SEPARATED BY space.
SPLIT lv_csv AT ',' INTO TABLE DATA(lt_parts).
CONDENSE lv_str NO-GAPS.
TRANSLATE lv_str TO UPPER CASE.
REPLACE ALL OCCURRENCES OF 'x' IN lv_str WITH 'y'.
FIND 'abc' IN lv_str MATCH OFFSET DATA(lv_off).
lv_len = strlen( lv_str ).
DATA(lv_msg) = |Order { lv_vbeln ALPHA = OUT } created on { sy-datum DATE = USER }|.
```

## 7. Messages
Types: **S** (success), **I** (info popup), **W** (warning), **E** (error, stops processing), **A** (abort), **X** (dump).
`MESSAGE e001(zmsg) WITH lv_var.` uses a message class from SE91.

---

## Common pitfalls
- `BINARY SEARCH` on an unsorted table gives wrong results silently.
- `DELETE ADJACENT DUPLICATES` without SORT removes only *adjacent* duplicates.
- Modifying a work area in a LOOP without MODIFY. The table doesn't change.
- Checking SY-SUBRC after an unrelated statement.

## Interview Q&A (basics)
**Q: APPEND vs INSERT vs COLLECT?**
A: APPEND adds to the end of a standard table. INSERT adds by key (any type) or by index. COLLECT adds a row, or sums numeric fields into an existing row with the same non-numeric key.

**Q: Why is a field symbol faster than a work area?**
A: There's no data copy. It points directly to the table row, and changes are written in place without MODIFY.

**Q: When would you choose a hashed table?**
A: For large tables read repeatedly by a full unique key, e.g. a lookup buffer of materials. Read time stays constant whatever the size.

**Q: What does SY-SUBRC = 4 mean after READ TABLE?**
A: The row wasn't found. (8 can mean not found, with the position beyond the end for BINARY SEARCH.)

**Q: CLEAR vs REFRESH vs FREE?**
A: CLEAR initialises a variable or the table body (with []). REFRESH clears table rows (obsolete). FREE clears and also releases the memory.

**Q: TYPE vs LIKE?**
A: TYPE refers to a data type (DDIC or local TYPES). LIKE refers to an existing data object.

---

## Deep dive (5+ years)

### Memory model you should be able to explain
- **Internal session** (one per called program, roll area + heap for internal tables), **external session** (a mode, up to 16 per user, `/o`), **user session** (logon).
- **ABAP memory** (`EXPORT TO MEMORY ID` / `IMPORT`, `SET/GET PARAMETER` is the SAP memory) is shared across internal sessions of one external session. **SAP memory** (SPA/GPA parameters) is shared across all modes of a user. **Shared objects** (`CL_SHM_AREA`, SHMA) are shared across users on one app server. **Shared buffer** (`EXPORT TO SHARED BUFFER`) is a cache that can be displaced.
- Internal tables: a header plus pages. **Table sharing (copy-on-write)**: `lt_b = lt_a` doesn't copy until one side is changed. That's why assignment is cheap but the first modification is expensive.
- `CLEAR` keeps the initial memory allocation, while `FREE` releases it. For huge batch programs, free large tables between packages. Analyse with the **memory inspector** (S_MEMORY_INSPECTOR) and the debugger memory analysis.

### Internal table performance — what seniors know
- Standard table `READ ... WITH KEY` (no BINARY SEARCH) is linear. On 100k rows inside a 100k loop, that's 10^10 comparisons.
- **Secondary keys**: sorted/hashed secondary keys on standard tables give fast access without changing the primary access pattern. The key is updated **lazily** (sorted) or **immediately** (hashed unique), so heavy inserts + reads in alternation can cost you.
- `LOOP AT ... WHERE` on a sorted table with the leading key fields is optimised (binary search to the first entry). On a standard table it's a full scan.
- `INSERT ... INTO TABLE` on a sorted table is O(log n) to find the spot plus the move. For bulk loads, fill a standard table, SORT once, then assign to a sorted table.
- `DELETE itab WHERE` is efficient (a single pass). `DELETE ... INDEX` inside a LOOP on the same table is fragile and slow.
- **Field symbol vs reference vs work area**: for wide rows (100+ fields) ASSIGNING is much faster. For narrow rows of a few bytes the difference is negligible, so don't overstate it in interviews.
- Avoid `APPEND LINES OF` in loops that rebuild the same big table, and `SORT` inside loops.

### Open SQL — senior topics
- **The DB interface** translates Open SQL to native SQL, adds the client, uses the table buffer, and splits FAE into blocks. Know the **SQL cache** (ST04 → SQL cache / HANA plan cache) and prepared statements: dynamic WHERE strings with literals instead of host variables generate a new statement each time, which pollutes the cache.
- **Strict mode** syntax (comma lists, `@` escaping) is triggered automatically by new features. It disallows some old patterns and is needed for new expressions.
- `SELECT ... FOR UPDATE` sets a **DB lock** until COMMIT, which risks deadlocks in parallel processing (`DBSQL_DEADLOCK` / `DBIF_RSQL_SQL_ERROR`). Prefer enqueue.
- **Implicit DB commits** (dialog step end, RFC, WAIT, MESSAGE I/W in dialog) break a `SELECT ... ENDSELECT` loop with an open cursor (`DBIF_RSQL_INVALID_CURSOR`). Use `OPEN CURSOR WITH HOLD` when committing in between.
- **Client handling**: `USING CLIENT` (new) vs `CLIENT SPECIFIED` (old). Cross-client reads are security-relevant.
- Joins on more than ~3–4 large tables with complex conditions: on AnyDB the optimiser may choose badly. On HANA, joins are cheap, but watch the result width.

### Exceptions & robustness
- Classic `SY-SUBRC` vs class-based exceptions: know `RESUMABLE` exceptions (`RAISE RESUMABLE EXCEPTION`, `RESUME`), `RETRY`, `CLEANUP` semantics (it runs only when the exception leaves the TRY block), and chaining (`previous`).
- `CX_SY_*` dynamic exceptions catchable in data conversion: `CX_SY_CONVERSION_NO_NUMBER`, `CX_SY_ARITHMETIC_OVERFLOW`, `CX_SY_ITAB_LINE_NOT_FOUND`, `CX_SY_OPEN_SQL_DB`.

### Data types gotchas
- Type `P` arithmetic: the **program attribute "Fixed point arithmetic"** must be on. If it's off, decimals are ignored (a legacy bug source).
- `C` vs `STRING` in comparisons: trailing blanks are ignored for C but significant for STRING. `CONCATENATE` drops trailing blanks of C fields unless `RESPECTING BLANKS`.
- Calculation type rules: the arithmetic type is determined by *all* operands (including the target). Integer division `/` rounds, while `DIV` truncates.
- Currency/quantity: amounts are stored with the currency's decimals in TCURX (e.g. JPY has 0 decimals but is stored as if 2). Always use `WRITE ... CURRENCY` / `CURRENCY_AMOUNT_SAP_TO_DISPLAY` when interfacing.
- Conversion exits (ALPHA, MATN1, CUNIT): input vs output format. A common interface bug is a material number without leading zeros. Use `|{ x ALPHA = IN }|`.

## Senior interview Q&A
**Q: A batch program dumps with TSV_TNEW_PAGE_ALLOC_FAILED after running for 2 hours. How do you approach it?**
A: It's out of memory (heap). Check in ST22 which table grew. Redesign to process in packages (`SELECT ... PACKAGE SIZE` or a cursor), FREE intermediate tables per package, avoid holding the full result plus copies (table sharing broken by modification), and write output incrementally (application log / DB / file). Use the memory inspector to compare snapshots. Increasing `abap/heap_area_nondia` is the last resort and a Basis decision.

**Q: Explain copy-on-write for internal tables.**
A: Assigning one internal table to another shares the body until one of them is modified. The actual copy happens at the first write. So passing tables by value or assigning is cheap until a change, and the cost shows up somewhere unexpected.

**Q: Why might a SELECT ... ENDSELECT loop dump after you added a function call inside it?**
A: The FM triggered an implicit DB commit (an RFC, a WAIT, a popup), which closes the open cursor, giving DBIF_RSQL_INVALID_CURSOR. Fix by selecting into a table first, or using OPEN CURSOR WITH HOLD.

**Q: When would you choose a secondary key instead of a sorted table?**
A: When the table is filled and accessed by its primary pattern (e.g. index or APPEND order) but also needs fast lookups by another field, or needs several access paths. Secondary keys add access paths without changing the primary type. Mention the update cost (lazy vs immediate).

**Q: What's the difference between ABAP memory, SAP memory and shared memory?**
A: ABAP memory is per external session (EXPORT/IMPORT MEMORY ID). SAP memory is per user across modes (SET/GET PARAMETER, used for screen field defaults). Shared memory and shared objects are cross-user per app server, used for caches like configuration that's expensive to read.

**Q: Why did amounts look 100 times off in an interface for JPY?**
A: SAP stores amounts with two decimals internally, even for currencies with no decimals (TCURX). The interface passed the internal value directly. Convert with the currency-aware FMs or WRITE ... CURRENCY.
