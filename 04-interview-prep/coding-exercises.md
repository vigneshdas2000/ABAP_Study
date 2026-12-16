# Coding exercises (asked in interviews / live coding)

Try each one yourself first, then compare with the solution.

---

### 1. Reverse a string without using built-in reverse
```abap
DATA: lv_in  TYPE string VALUE 'ABAP',
      lv_out TYPE string.
DATA(lv_len) = strlen( lv_in ).
DO lv_len TIMES.
  DATA(lv_pos) = lv_len - sy-index.
  lv_out = lv_out && lv_in+lv_pos(1).
ENDDO.
WRITE lv_out.   " PABA
" Built-in: reverse( lv_in )
```

### 2. Check whether a string is a palindrome
```abap
DATA(lv_word) = to_upper( condense( val = 'Madam' del = ` ` ) ).
WRITE COND string( WHEN lv_word = reverse( lv_word ) THEN 'Palindrome' ELSE 'Not palindrome' ).
```

### 3. Fibonacci series (first N numbers)
```abap
PARAMETERS p_n TYPE i DEFAULT 10.
DATA: lv_a TYPE i VALUE 0, lv_b TYPE i VALUE 1, lv_c TYPE i.
DO p_n TIMES.
  WRITE: lv_a.
  lv_c = lv_a + lv_b.
  lv_a = lv_b.
  lv_b = lv_c.
ENDDO.
```

### 4. Prime check
```abap
PARAMETERS p_num TYPE i.
DATA lv_prime TYPE abap_bool VALUE abap_true.
IF p_num < 2. lv_prime = abap_false. ENDIF.
DATA(lv_i) = 2.
WHILE lv_i * lv_i <= p_num AND lv_prime = abap_true.
  IF p_num MOD lv_i = 0. lv_prime = abap_false. ENDIF.
  lv_i += 1.
ENDWHILE.
WRITE: p_num, COND string( WHEN lv_prime = abap_true THEN 'is prime' ELSE 'is not prime' ).
```

### 5. Factorial using recursion (method)
```abap
CLASS lcl_math DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS fact IMPORTING n TYPE i RETURNING VALUE(r) TYPE int8.
ENDCLASS.
CLASS lcl_math IMPLEMENTATION.
  METHOD fact.
    r = COND #( WHEN n <= 1 THEN 1 ELSE n * fact( n - 1 ) ).
  ENDMETHOD.
ENDCLASS.
```

### 6. Count occurrences of each character
```abap
TYPES: BEGIN OF ty_cnt, ch TYPE c LENGTH 1, cnt TYPE i, END OF ty_cnt.
DATA lt_cnt TYPE SORTED TABLE OF ty_cnt WITH UNIQUE KEY ch.
DATA(lv_s) = 'BANANA'.
DO strlen( lv_s ) TIMES.
  DATA(lv_off) = sy-index - 1.
  DATA(ls) = VALUE ty_cnt( ch = lv_s+lv_off(1) cnt = 1 ).
  COLLECT ls INTO lt_cnt.      " sums cnt for the same ch
ENDDO.
" B 1, A 3, N 2
```

### 7. Find the second-highest salary from an internal table
```abap
SORT lt_emp BY salary DESCENDING.
DELETE ADJACENT DUPLICATES FROM lt_emp COMPARING salary.
READ TABLE lt_emp INTO DATA(ls_second) INDEX 2.
" SQL: SELECT MAX( salary ) FROM zemp WHERE salary < ( SELECT MAX( salary ) FROM zemp )
```

### 8. Remove duplicates from an internal table, keeping the latest record per key
```abap
SORT lt_data BY matnr ASCENDING erdat DESCENDING.
DELETE ADJACENT DUPLICATES FROM lt_data COMPARING matnr.
```

### 9. Total net value per customer (three ways)
```abap
" a) COLLECT
LOOP AT lt_vbak INTO DATA(ls_v).
  COLLECT VALUE ty_sum( kunnr = ls_v-kunnr netwr = ls_v-netwr ) INTO lt_sum.
ENDLOOP.

" b) LOOP AT GROUP + REDUCE
LOOP AT lt_vbak INTO DATA(wa) GROUP BY wa-kunnr INTO DATA(grp).
  APPEND VALUE #( kunnr = grp
                  netwr = REDUCE #( INIT s = 0 FOR m IN GROUP grp NEXT s = s + m-netwr ) ) TO lt_sum.
ENDLOOP.

" c) In the DB (best)
SELECT kunnr, SUM( netwr ) AS netwr FROM vbak GROUP BY kunnr INTO TABLE @DATA(lt_sum_db).
```

### 10. Swap two numbers without a third variable
```abap
lv_a = lv_a + lv_b.
lv_b = lv_a - lv_b.
lv_a = lv_a - lv_b.
```

### 11. Pattern: print a triangle of `*`
```abap
DO 5 TIMES.
  DATA(lv_row) = sy-index.
  NEW-LINE.
  DO lv_row TIMES.
    WRITE '*' NO-GAP.
  ENDDO.
ENDDO.
```

### 12. Convert a date to "DD-Mon-YYYY"
```abap
DATA(lt_mon) = VALUE string_table( ( `Jan` ) ( `Feb` ) ( `Mar` ) ( `Apr` ) ( `May` ) ( `Jun` )
                                   ( `Jul` ) ( `Aug` ) ( `Sep` ) ( `Oct` ) ( `Nov` ) ( `Dec` ) ).
DATA(lv_d) = sy-datum.
DATA(lv_out) = |{ lv_d+6(2) }-{ lt_mon[ CONV i( lv_d+4(2) ) ] }-{ lv_d(4) }|.
```

### 13. Split a CSV line into a structure
```abap
DATA(lv_line) = `1001,Laptop,55000`.
SPLIT lv_line AT ',' INTO DATA(lv_id) DATA(lv_name) DATA(lv_price).
```

### 14. Live-coding scenario
*"Write a report: input a customer range; show each customer's number of orders and total value; highlight customers above ₹1 lakh in red."*
Approach: selection screen → one `SELECT kunnr, COUNT(*), SUM( netwr ) ... GROUP BY kunnr` → add a color column (type `lvc_t_scol`) → SALV with `set_color_column`. Mention authorisation and empty-result handling.
