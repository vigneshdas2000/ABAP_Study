# Analysis: ZDEMO_SALES_REPORT_SALV

**File:** [02-code/demos/zdemo_sales_report_salv.abap](../02-code/demos/zdemo_sales_report_salv.abap)
**Type:** Executable report (OO style, local class)

## What it does (business view)
It lists sales order items for a sales organisation and date range, with the customer name, net value and a HIGH/NORMAL value category. Clicking an order number opens it in VA03, and net values are totalled.

## How it works (technical flow)
1. **Selection screen**: SELECT-OPTIONS for order, date (mandatory) and customer, plus a mandatory sales org parameter.
2. **INITIALIZATION** defaults the date range to the last 30 days using a `VALUE #( )` range row.
3. **START-OF-SELECTION** creates `lcl_report` with `NEW`, then calls `get_data` and `display`.
4. `get_data` runs **one SELECT with an INNER JOIN** (VBAK–VBAP) and a **LEFT OUTER JOIN** (KNA1), with a **CASE expression** computing the category in the DB.
5. With no data, a status message is shown `DISPLAY LIKE 'E'` and `LEAVE LIST-PROCESSING` returns to the selection screen.
6. `display` builds the **SALV** output, with optimised columns, a striped pattern, a hotspot on VBELN, a custom column header and a total on NETWR.
7. `on_link_click` handles the SALV `LINK_CLICK` event: SET PARAMETER ID 'AUN', then CALL TRANSACTION VA03 AND SKIP FIRST SCREEN.

## Concepts & techniques used
| Concept | Where in code | Topic note |
|---|---|---|
| SELECT-OPTIONS / range tables | Selection screen, `IN @s_...` | [04 Reports](../01-topics/04-reports/) |
| Report events | INITIALIZATION, START-OF-SELECTION | [04 Reports](../01-topics/04-reports/) |
| Local class, visibility sections, FINAL | `lcl_report` | [06 OOP](../01-topics/06-oops-abap/) |
| Event handler method | `on_link_click FOR EVENT link_click` | [06 OOP](../01-topics/06-oops-abap/) |
| JOINs instead of SELECT in LOOP | `get_data` | [11 Performance](../01-topics/11-performance/) |
| New Open SQL (comma list, @, CASE, inline) | `get_data` | [12 Modern ABAP](../01-topics/12-s4hana-modern/) |
| VALUE, NEW, CAST, inline DATA( ) | INITIALIZATION / display | [12 Modern ABAP](../01-topics/12-s4hana-modern/) |
| SALV factory, columns, aggregations, hotspot | `display` | [04 Reports](../01-topics/04-reports/) |
| Class-based exceptions | `TRY ... CATCH cx_salv_msg` | [06 OOP](../01-topics/06-oops-abap/) |
| SET PARAMETER ID + CALL TRANSACTION | `on_link_click` | [05 Dialog](../01-topics/05-dialog-programming/) |

## Code quality review
**Good:**
- One DB round trip, with the category computed in the DB (code pushdown).
- OO structure with private data and the event handler kept private.
- Empty results handled gracefully.

**Could be improved:**
- There's no **AUTHORITY-CHECK** on sales org (object V_VBAK_VKO). Interviewers like it when you mention this.
- `INTO CORRESPONDING FIELDS` is slightly slower than an exact field list in the right order.
- There's no `UP TO` / maximum-hits parameter, so a wide date range could return huge data.
- Text symbol TEXT-001 must be maintained (Goto → Text elements).
- The magic number 10000 should be a constant or a selection parameter.

## Likely interview questions on this code
1. Why did you use a JOIN instead of FOR ALL ENTRIES? *(One round trip, DB-optimised. FAE needs an empty-table check and removes duplicates.)*
2. Why a LEFT OUTER JOIN on KNA1? *(So orders still appear even if the customer master is missing.)*
3. Why SALV over CL_GUI_ALV_GRID? *(No screen or field catalog needed, and no editing was required.)*
4. How does the hotspot open VA03? *(The LINK_CLICK event, SET PARAMETER ID 'AUN', and AND SKIP FIRST SCREEN.)*
5. What happens on a SELECT-OPTION left blank? *(An empty range table means no restriction.)*
6. How would you make the net value editable? *(Switch to CL_GUI_ALV_GRID with fieldcat-edit, register the edit event, and check_changed_data.)*
7. How would you add authorisation? *(AUTHORITY-CHECK OBJECT 'V_VBAK_VKO' ID 'VKORG' FIELD p_vkorg ID 'ACTVT' FIELD '03'.)*

## 60-second interview explanation
"I built a sales item report for a sales org and date range. The data comes from a single SQL statement joining VBAK, VBAP and KNA1, with the value category computed in the database to avoid ABAP-side loops. The report is written OO-style with a local class, and the output is a SALV grid with totals and a hotspot on the order number that opens VA03 through an event handler. Next, I'd add an authorisation check on sales org and a maximum-hits parameter."
