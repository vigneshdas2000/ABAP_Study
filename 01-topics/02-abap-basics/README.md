# 02 · ABAP Basics

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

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

## Interview Q&A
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
