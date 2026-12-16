*&---------------------------------------------------------------------*
*& Report ZDEMO_SALES_REPORT_SALV
*&---------------------------------------------------------------------*
*& Demo: Sales order report with selection screen, JOIN, new syntax,
*&       local class and SALV output with hotspot to VA03.
*& Topics: 02 basics, 04 reports/ALV, 06 OOP, 11 performance, 12 syntax
*&---------------------------------------------------------------------*
REPORT zdemo_sales_report_salv.

TABLES vbak.

SELECTION-SCREEN BEGIN OF BLOCK b1 WITH FRAME TITLE TEXT-001.
  SELECT-OPTIONS: s_vbeln FOR vbak-vbeln,
                  s_erdat FOR vbak-erdat OBLIGATORY,
                  s_kunnr FOR vbak-kunnr.
  PARAMETERS      p_vkorg TYPE vbak-vkorg OBLIGATORY.
SELECTION-SCREEN END OF BLOCK b1.

CLASS lcl_report DEFINITION FINAL.
  PUBLIC SECTION.
    TYPES: BEGIN OF ty_out,
             vbeln    TYPE vbak-vbeln,
             erdat    TYPE vbak-erdat,
             kunnr    TYPE vbak-kunnr,
             name1    TYPE kna1-name1,
             posnr    TYPE vbap-posnr,
             matnr    TYPE vbap-matnr,
             netwr    TYPE vbap-netwr,
             waerk    TYPE vbak-waerk,
             category TYPE char6,
           END OF ty_out,
           tt_out TYPE STANDARD TABLE OF ty_out WITH EMPTY KEY.

    METHODS: get_data,
             display.
  PRIVATE SECTION.
    DATA mt_out TYPE tt_out.
    DATA mo_alv TYPE REF TO cl_salv_table.
    METHODS on_link_click FOR EVENT link_click OF cl_salv_events_table
      IMPORTING row column.
ENDCLASS.

CLASS lcl_report IMPLEMENTATION.

  METHOD get_data.
    " One JOIN instead of SELECT inside LOOP (performance)
    SELECT a~vbeln, a~erdat, a~kunnr, c~name1,
           b~posnr, b~matnr, b~netwr, a~waerk,
           CASE WHEN b~netwr > 10000 THEN 'HIGH' ELSE 'NORMAL' END AS category
      FROM vbak AS a
      INNER JOIN vbap AS b ON b~vbeln = a~vbeln
      LEFT OUTER JOIN kna1 AS c ON c~kunnr = a~kunnr
      WHERE a~vbeln IN @s_vbeln
        AND a~erdat IN @s_erdat
        AND a~kunnr IN @s_kunnr
        AND a~vkorg =  @p_vkorg
      ORDER BY a~vbeln, b~posnr
      INTO CORRESPONDING FIELDS OF TABLE @mt_out.

    IF mt_out IS INITIAL.
      MESSAGE 'No data found for the selection' TYPE 'S' DISPLAY LIKE 'E'.
      LEAVE LIST-PROCESSING.
    ENDIF.
  ENDMETHOD.

  METHOD display.
    TRY.
        cl_salv_table=>factory( IMPORTING r_salv_table = mo_alv
                                CHANGING  t_table      = mt_out ).
      CATCH cx_salv_msg INTO DATA(lx_msg).
        MESSAGE lx_msg TYPE 'E'.
    ENDTRY.

    mo_alv->get_functions( )->set_all( abap_true ).
    mo_alv->get_display_settings( )->set_striped_pattern( abap_true ).

    DATA(lo_cols) = mo_alv->get_columns( ).
    lo_cols->set_optimize( abap_true ).
    TRY.
        DATA(lo_col) = CAST cl_salv_column_table( lo_cols->get_column( 'VBELN' ) ).
        lo_col->set_cell_type( if_salv_c_cell_type=>hotspot ).
        lo_cols->get_column( 'CATEGORY' )->set_medium_text( 'Category' ).
      CATCH cx_salv_not_found.
    ENDTRY.

    " Totals on net value
    TRY.
        mo_alv->get_aggregations( )->add_aggregation( columnname = 'NETWR' ).
      CATCH cx_salv_not_found cx_salv_data_error cx_salv_existing.
    ENDTRY.

    SET HANDLER on_link_click FOR mo_alv->get_event( ).
    mo_alv->display( ).
  ENDMETHOD.

  METHOD on_link_click.
    READ TABLE mt_out INTO DATA(ls_out) INDEX row.
    IF sy-subrc = 0 AND column = 'VBELN'.
      SET PARAMETER ID 'AUN' FIELD ls_out-vbeln.
      CALL TRANSACTION 'VA03' AND SKIP FIRST SCREEN.
    ENDIF.
  ENDMETHOD.

ENDCLASS.

INITIALIZATION.
  s_erdat[] = VALUE #( ( sign = 'I' option = 'BT' low = sy-datum - 30 high = sy-datum ) ).

START-OF-SELECTION.
  DATA(go_report) = NEW lcl_report( ).
  go_report->get_data( ).
  go_report->display( ).
