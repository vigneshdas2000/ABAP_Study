# 11 · Performance Tuning

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

**Golden rules of Open SQL**
1. Keep the result set small (WHERE, only the needed fields).
2. Minimise the data transferred (no `SELECT *`).
3. Minimise the number of DB calls (no SELECT in LOOP).
4. Use indexes (WHERE on key/index fields).
5. Use the buffer where possible.
6. In S/4HANA: **push the logic down** (CDS/AMDP).

---

## 1. Analysis tools
| Tool | Use |
|---|---|
| **ST05** | SQL trace: DB calls, duplicate selects, execution plan (Explain), identical selects |
| **SAT** (old SE30) | Runtime analysis: ABAP vs DB time split, hit list |
| **ST12** | Combined ABAP + SQL trace (single transaction analysis) |
| **SQLM / SWLT** | SQL Monitor / SQL performance tuning worklist (production) |
| **ATC / SCI / SLIN** | Static code checks (performance checks included) |
| **ST22 / SM50 / SM66** | Dumps (TIME_OUT), running work processes |
| **ST04 / DBACOCKPIT** | DB performance |

**ST05 workflow:** activate trace → run the program → deactivate → display → look for high duration, a high number of executions, and "identical selects" → Explain the statement → check index usage.

## 2. Common problems & fixes
### SELECT inside LOOP → FOR ALL ENTRIES / JOIN
```abap
" ❌ Bad: N database calls
LOOP AT lt_vbak INTO ls_vbak.
  SELECT * FROM vbap INTO TABLE lt_tmp WHERE vbeln = ls_vbak-vbeln.
ENDLOOP.

" ✅ Better: one JOIN
SELECT a~vbeln, b~posnr, b~matnr, b~netwr
  FROM vbak AS a INNER JOIN vbap AS b ON b~vbeln = a~vbeln
  WHERE a~erdat IN @s_erdat
  INTO TABLE @DATA(lt_items).

" ✅ Or FOR ALL ENTRIES (always check not initial!)
IF lt_vbak IS NOT INITIAL.
  SELECT vbeln, posnr, matnr FROM vbap
    FOR ALL ENTRIES IN @lt_vbak
    WHERE vbeln = @lt_vbak-vbeln
    INTO TABLE @DATA(lt_vbap).
ENDIF.
```
**FOR ALL ENTRIES rules:** check that the driver is not empty; remove duplicates from the driver (SORT + DELETE ADJACENT DUPLICATES); select all key fields (FAE removes duplicate result rows); no ORDER BY / aggregates; large drivers are split into packages (profile parameter `rsdb/max_blocking_factor`).

**JOIN vs FAE:** JOINs are generally faster (one statement, DB-optimised), especially on HANA. FAE is useful when the driver table comes from a non-DB source or joins get too complex.

### Nested loops → parallel cursor / sorted/hashed tables
```abap
" ❌ O(n*m)
LOOP AT lt_vbak INTO ls_vbak.
  LOOP AT lt_vbap INTO ls_vbap WHERE vbeln = ls_vbak-vbeln.
  ENDLOOP.
ENDLOOP.

" ✅ Parallel cursor (both sorted by vbeln)
SORT: lt_vbak BY vbeln, lt_vbap BY vbeln.
DATA lv_idx TYPE sy-tabix VALUE 1.
LOOP AT lt_vbak INTO ls_vbak.
  LOOP AT lt_vbap INTO ls_vbap FROM lv_idx.
    IF ls_vbap-vbeln <> ls_vbak-vbeln.
      lv_idx = sy-tabix.
      EXIT.
    ENDIF.
    " process
  ENDLOOP.
ENDLOOP.

" ✅ Or simply make lt_vbap SORTED by vbeln — LOOP ... WHERE then uses binary search
```

### Reads on large standard tables
Use `READ TABLE ... BINARY SEARCH` (after SORT), or sorted/hashed tables, or secondary keys.

### Other ABAP-side tips
- `LOOP ... ASSIGNING <fs>` instead of INTO + MODIFY.
- Use aggregates in the DB (`SUM`, `COUNT`, `GROUP BY`) instead of COLLECT on huge data.
- `SELECT ... PACKAGE SIZE n` or cursor/FETCH for very large volumes (memory).
- Avoid `SELECT DISTINCT` / `ORDER BY` without an index on large tables (on HANA it's less critical).
- `UP TO n ROWS` when you need only a few.
- Use `SELECT SINGLE` with the full key, which benefits from the buffer.
- Avoid `CHECK` / `EXIT` filtering after fetch. Filter in the WHERE clause.
- Avoid unnecessary `COMMIT WORK` in loops; commit per package.
- Parallel processing (aRFC / background jobs) for heavy batch loads.

## 3. Indexes
- A secondary index (SE11) is for frequent WHERE conditions on non-key fields.
- The WHERE clause should use the index fields **from the left**, without gaps.
- Too many indexes slow INSERT/UPDATE. On HANA (column store), secondary indexes are rarely needed.

## 4. HANA-specific mindset
- "Code-to-data": aggregations, calculations and joins in **CDS views** / **AMDP**.
- `SELECT *` is costlier on a column store (every column is read separately).
- Use the new Open SQL features (CASE, COALESCE, string functions, arithmetic) inside SELECT.
- Run the **ATC with S/4HANA readiness** + SQLM data to prioritise.

---

## Interview Q&A
**Q: A report takes 40 minutes. How do you find the cause?**
A: Run SAT to see the DB vs ABAP split. If DB time is high, use ST05 for expensive or repeated statements and check Explain for index usage. If ABAP time is high, look for nested loops, linear reads and unnecessary copying. Then fix (JOIN/FAE, sorted/hashed tables, parallel cursor, field symbols) and compare before and after.

**Q: Pitfalls of FOR ALL ENTRIES?**
A: An empty driver table returns all rows; duplicate result rows are removed silently (so select all key fields); there's no ORDER BY / aggregates; and very large driver tables generate many statements.

**Q: What is the parallel cursor technique?**
A: For nested loops on two sorted tables, you remember the index where the inner loop stopped and start the next inner loop from there. That avoids scanning from the beginning, so it's O(n+m) instead of O(n×m).

**Q: JOIN or FOR ALL ENTRIES?**
A: Usually a JOIN: one round trip, optimised by the DB, especially on HANA. FAE when the driver data isn't from the DB, or the join would be too complex or span buffered tables.

**Q: What does ST05 show you?**
A: Every DB statement executed: duration, records, number of executions, identical selects, the execution plan (index used) and the calling program line.

**Q: How do you improve the performance of a large data extraction?**
A: Restrictive WHERE on indexed fields, select only the needed fields, PACKAGE SIZE / cursor for memory, parallel processing, and on HANA push the logic into CDS/AMDP.
