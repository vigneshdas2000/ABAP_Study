# 11 · Performance Tuning

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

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

## Interview Q&A (basics)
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

---

## Deep dive (5+ years)

### A structured performance methodology (say this in interviews)
1. **Measure, don't guess**: reproduce with production-like data volume (or analyse in production with SQLM/ST12 traces with Basis approval).
2. **Split the time**: SAT/ST12 shows DB vs ABAP vs system (roll wait, RFC, GUI).
3. **Find the top offenders**: ST05 → *Statement summary* (sorted by total time), identical selects, record counts per execution.
4. **Fix the highest impact first** and re-measure. Document before/after numbers (an interviewer loves "from 45 min to 4 min").
5. **Prevent regressions**: ATC performance checks, SQLM + SWLT in the release cycle.

### Reading an execution plan
- On AnyDB (Oracle/DB2/MSSQL): look for full table scans on big tables, the index chosen, and estimated vs actual rows. Statistics may be outdated (update stats via DB13 or Basis). Hints (`%_HINTS ORACLE 'INDEX(...)'`) are a last resort.
- On HANA: **PlanViz** (in HANA Studio / DB tools in Eclipse) to see the column engine vs row engine, join order, materialisation, and the most expensive operator. In ST05 on HANA, the "explain" shows the plan operators.
- HANA tips: avoid `SELECT *` (column store), avoid fetching data only to aggregate in ABAP, use **CDS with aggregation**, avoid implicit type conversions in join conditions, and don't make huge `IN` lists from FAE (FAE on HANA is converted to an `IN` list or a temporary table; tune `rsdb/prefer_join_with_fda`, the FDA "fast data access" mode).

### SQL Monitor & production analysis
- **SQLM** (SQL Monitor): aggregated runtime data of all SQL statements in production (executions, total time, records, the calling program line), with low overhead, run for weeks.
- **SWLT** (SQL performance tuning worklist): combines SQLM runtime data with static ATC findings, so you fix what actually matters in production first.
- **ST03N** workload monitor: response time breakdown per transaction/report (DB time, CPU, roll wait, GUI time).
- **STAD** (statistical records): a single-execution breakdown per user/transaction.
- **SM50/SM66**: catch a long-running process in action and look at the current statement.

### Advanced fixes
- **Package processing with cursor**:
```abap
OPEN CURSOR WITH HOLD @DATA(lv_cur) FOR
  SELECT vbeln, posnr, netwr FROM vbap WHERE erdat IN @s_erdat.
DO.
  FETCH NEXT CURSOR @lv_cur INTO TABLE @DATA(lt_pkg) PACKAGE SIZE 50000.
  IF sy-subrc <> 0. EXIT. ENDIF.
  " process + write results, COMMIT WORK if needed (WITH HOLD keeps the cursor)
  FREE lt_pkg.
ENDDO.
CLOSE CURSOR @lv_cur.
```
- **Parallelisation** with aRFC (`SPBT_INITIALIZE` to get free work processes, a server group from RZ12, `WAIT FOR ASYNCHRONOUS TASKS UNTIL`), or the newer `CL_ABAP_PARALLEL`. Consider lock contention and DB load.
- **Buffering in ABAP**: a hashed table cache for repeated lookups (e.g. material texts) or shared objects for cross-session config caches.
- **Code pushdown**: replace "SELECT + LOOP + COLLECT" with SQL aggregation, CASE, COALESCE, window functions (in CDS / AMDP), or `SELECT ... GROUP BY ... HAVING`. On HANA this often gives 10–100× gains.
- **Index decisions** (AnyDB): a secondary index for selective WHERE fields (cardinality matters: an index on a 2-value status field rarely helps), the field order matching equality conditions first. Beware the insert cost and DB statistics.
- **Avoid unnecessary work**: `UP TO 1 ROWS` for existence checks (or `SELECT SINGLE @abap_true`), aggregates instead of fetching rows, and `DESCRIBE`/`lines( )` instead of loops.
- **Locks/enqueue** bottlenecks in parallel jobs: collect locks, use smaller lock granularity.

### Typical real-world findings (examples to tell)
- A custom pricing routine doing a SELECT per condition per item: moved to a pre-buffered hashed table → order creation from 12s to 1.5s.
- A month-end report doing FAE with 2 million keys on BSEG: replaced with a CDS view on ACDOCA with aggregation → from 3 hours to 6 minutes.
- An exit called per item reading the customer master each time: cached in a static hashed table in the exit class.

## Senior interview Q&A
**Q: Walk me through how you'd tune a slow production transaction you can't reproduce in QAS.**
A: Use STAD/ST03N to see the time distribution for that user/transaction, enable SQLM, or take a targeted ST12 trace in production (with approval and a trace on a specific user), then look at the top SQL statements and ABAP hotspots, compare data volumes, and check DB statistics. Apply the fix in DEV, test with a volume copy, and verify in production with the same metrics.

**Q: FOR ALL ENTRIES on HANA: is it still a problem?**
A: It works, and HANA can process it as a temporary table/IN list (FDA), but it still means two round trips and ABAP-side merging. Prefer joins, CDS views or subqueries. Never use it with empty or duplicate driver tables.

**Q: What's the difference between SAT and ST05?**
A: SAT measures ABAP runtime (method/FM/statement hit lists, call hierarchy) incl. DB time totals. ST05 traces the DB interface (individual SQL statements, buffer accesses, RFC, enqueue) with the execution plan. You use SAT for the overall picture and ST05 for SQL detail.

**Q: How do you process 50 million records in a batch job without running out of memory and within a time window?**
A: Use a cursor with PACKAGE SIZE (WITH HOLD if committing), FREE per package, persist progress, and parallelise by key ranges with aRFC/background jobs sized with Basis. Push aggregation to the DB, and avoid holding the full result set.

**Q: When would a secondary index not help?**
A: Low selectivity fields (status with few values), a WHERE clause not using the leading index fields, functions on columns, or HANA column store tables (where secondary indexes are rarely needed and add memory/insert cost).

**Q: What is SQLM and why use it before optimising?**
A: The SQL Monitor collects production SQL runtime statistics with low overhead. Combined with SWLT it shows which statements actually consume time in production, so you optimise by impact rather than by static code findings.
