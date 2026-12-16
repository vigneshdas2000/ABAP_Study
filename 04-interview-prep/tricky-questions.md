# Tricky & frequently-asked questions

**1. What happens if you SELECT with FOR ALL ENTRIES on an empty internal table?**
All rows of the DB table are selected (the WHERE condition on the driver table is ignored). Always check `IS NOT INITIAL`.

**2. Can you use ORDER BY with FOR ALL ENTRIES?**
Only `ORDER BY PRIMARY KEY`. Sort the internal table afterwards instead.

**3. What's the output?**
```abap
DATA lv TYPE i VALUE 5.
DO 3 TIMES.
  lv = lv + sy-index.
ENDDO.
WRITE lv.
```
→ **11** (5+1+2+3).

**4. Difference between `CHECK`, `EXIT`, `CONTINUE` and `RETURN` inside a LOOP?**
CONTINUE skips to the next iteration. CHECK `cond` skips the iteration if cond is false. EXIT leaves the loop. RETURN leaves the whole processing block (method/form/event). Outside a loop, EXIT and CHECK leave the processing block.

**5. Why does `READ TABLE ... BINARY SEARCH` sometimes not find an existing record?**
The table isn't sorted by the same key, in the same order, as the search.

**6. Can a function module have a RETURNING parameter?**
No, only methods have RETURNING (functional methods).

**7. Can you call a method in a WHERE clause / IF condition?**
Yes, functional methods (with RETURNING) can be used in expressions: `IF lo->is_valid( ) = abap_true.`

**8. What's the difference between `COMMIT WORK` and `COMMIT WORK AND WAIT`?**
AND WAIT waits until the update task finishes (synchronous update), so you can read the posted data immediately and know whether it failed.

**9. What is an SAP LUW vs a DB LUW?**
A DB LUW is the unit between two DB commits (each dialog step triggers an implicit DB commit). An SAP LUW groups changes across dialog steps using bundling (update FMs, PERFORM ON COMMIT) that execute together at COMMIT WORK.

**10. When is an implicit DB commit triggered?**
At the end of each dialog step (screen change), by a sync/async RFC call, at a WAIT statement, MESSAGE type I/W in dialog, and CALL TRANSACTION / SUBMIT etc.

**11. What is PERFORM ... ON COMMIT?**
It registers a subroutine to run at the next COMMIT WORK, executed once even if registered multiple times.

**12. Can you create a secondary index on a standard SAP table?**
Yes, without a modification key. It's still recorded as a customer object; get Basis/DBA alignment first.

**13. Can you transport a local ($TMP) object?**
Not directly. Change its package first (SE03 / Goto → Object directory entry), then it gets assigned to a request.

**14. Difference between `MODIFY dbtab` and `UPDATE dbtab`?**
UPDATE changes only existing rows (SY-SUBRC 4 if not found). MODIFY inserts the row if missing, or updates it if present.

**15. Difference between `TYPE TABLE OF` and `TYPE RANGE OF`?**
RANGE OF creates a range table (SIGN, OPTION, LOW, HIGH) usable with `IN`, like SELECT-OPTIONS without the screen.

**16. Can you have two START-OF-SELECTION events in one report?**
Syntactically yes. They're concatenated in order. It's bad practice, though.

**17. What happens if you don't write START-OF-SELECTION?**
All statements not assigned to another event are part of START-OF-SELECTION implicitly.

**18. Why is `SELECT *` bad in S/4HANA?**
HANA is a column store, so every column requested is read separately. Fetching unused columns wastes memory and CPU.

**19. What is the difference between `abap_true` and `'X'`?**
abap_true is a constant with the value 'X' (type abap_bool). Using it improves readability. abap_false is space.

**20. What's the output?**
```abap
DATA(lv_text) = |{ 10 / 4 }|.
```
→ **3**, because `10 / 4` is calculated as type i (integer) and rounded. To keep the decimals, use a packed/decfloat operand, e.g. `CONV decfloat34( 10 ) / 4`.

**21. Can a static method access instance attributes?**
No, it has no `me`. It can only access static components (or instances passed to it).

**22. What is the difference between a structure and a work area?**
A structure is a type (DDIC or TYPES). A work area is a data object (variable) of a structure type, usually used to hold one row of an internal table.

**23. How do you exit a nested loop completely?**
Use a flag and EXIT both loops, or move the loops into a method and use RETURN.

**24. Difference between `EXIT FROM STEP-LOOP`, `LEAVE` and `STOP`?**
STOP (in reports, obsolete) jumps to END-OF-SELECTION. LEAVE LIST-PROCESSING returns to the selection screen. LEAVE PROGRAM ends the program.

**25. If a BADI is multiple-use and you need to change a value, what's the risk?**
Several implementations may change the same CHANGING parameter in unpredictable order. That's why SAP often makes such BADIs single-use, or provides filters.
