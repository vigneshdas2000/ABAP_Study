*&---------------------------------------------------------------------*
*& Report ZDEMO_BAPI_PO_UPLOAD
*&---------------------------------------------------------------------*
*& Demo: Upload purchase orders from a tab-delimited file and create
*&       them with BAPI_PO_CREATE1. Commit/rollback per PO, log in ALV.
*& Topics: 08 data migration (file upload, BAPI, X-structures),
*&         04 ALV (SALV log), 02 internal tables
*&---------------------------------------------------------------------*
REPORT zdemo_bapi_po_upload.

TYPES: BEGIN OF ty_file,
         ref_no   TYPE char10,          " groups lines into one PO
         lifnr    TYPE lifnr,
         ekorg    TYPE ekorg,
         ekgrp    TYPE ekgrp,
         bukrs    TYPE bukrs,
         matnr    TYPE matnr,
         werks    TYPE werks_d,
         menge    TYPE char17,
         netpr    TYPE char17,
       END OF ty_file,
       BEGIN OF ty_log,
         ref_no  TYPE char10,
         ebeln   TYPE ebeln,
         status  TYPE char1,
         message TYPE bapi_msg,
       END OF ty_log.

DATA: gt_file TYPE STANDARD TABLE OF ty_file,
      gt_log  TYPE STANDARD TABLE OF ty_log.

PARAMETERS: p_file TYPE string LOWER CASE OBLIGATORY,
            p_test AS CHECKBOX DEFAULT 'X'.

AT SELECTION-SCREEN ON VALUE-REQUEST FOR p_file.
  DATA: lt_files TYPE filetable, lv_rc TYPE i.
  cl_gui_frontend_services=>file_open_dialog(
    EXPORTING file_filter = '*.txt'
    CHANGING  file_table  = lt_files rc = lv_rc ).
  IF lv_rc = 1.
    p_file = lt_files[ 1 ]-filename.
  ENDIF.

START-OF-SELECTION.
  PERFORM upload_file.
  PERFORM create_pos.
  PERFORM show_log.

FORM upload_file.
  cl_gui_frontend_services=>gui_upload(
    EXPORTING  filename            = p_file
               has_field_separator = abap_true
    CHANGING   data_tab            = gt_file
    EXCEPTIONS OTHERS              = 1 ).
  IF sy-subrc <> 0 OR gt_file IS INITIAL.
    MESSAGE 'File could not be read or is empty' TYPE 'E'.
  ENDIF.
  SORT gt_file BY ref_no.
ENDFORM.

FORM create_pos.
  DATA: ls_header  TYPE bapimepoheader,
        ls_headerx TYPE bapimepoheaderx,
        lt_item    TYPE STANDARD TABLE OF bapimepoitem,
        lt_itemx   TYPE STANDARD TABLE OF bapimepoitemx,
        lt_return  TYPE STANDARD TABLE OF bapiret2,
        lv_ebeln   TYPE ebeln,
        lv_item    TYPE ebelp.

  " Group lines by reference number → one PO per group
  LOOP AT gt_file INTO DATA(ls_group) GROUP BY ls_group-ref_no INTO DATA(grp).
    CLEAR: ls_header, ls_headerx, lt_item, lt_itemx, lt_return, lv_ebeln, lv_item.

    LOOP AT GROUP grp INTO DATA(ls_line).
      IF ls_header IS INITIAL.
        ls_header = VALUE #( comp_code = ls_line-bukrs doc_type = 'NB'
                             vendor = |{ ls_line-lifnr ALPHA = IN }|
                             purch_org = ls_line-ekorg pur_group = ls_line-ekgrp ).
        ls_headerx = VALUE #( comp_code = 'X' doc_type = 'X' vendor = 'X'
                              purch_org = 'X' pur_group = 'X' ).
      ENDIF.
      lv_item += 10.
      APPEND VALUE #( po_item = lv_item material = ls_line-matnr plant = ls_line-werks
                      quantity = ls_line-menge net_price = ls_line-netpr ) TO lt_item.
      APPEND VALUE #( po_item = lv_item po_itemx = 'X' material = 'X' plant = 'X'
                      quantity = 'X' net_price = 'X' ) TO lt_itemx.
    ENDLOOP.

    CALL FUNCTION 'BAPI_PO_CREATE1'
      EXPORTING
        poheader         = ls_header
        poheaderx        = ls_headerx
        testrun          = p_test
      IMPORTING
        exppurchaseorder = lv_ebeln
      TABLES
        return           = lt_return
        poitem           = lt_item
        poitemx          = lt_itemx.

    IF line_exists( lt_return[ type = 'E' ] ) OR line_exists( lt_return[ type = 'A' ] ).
      CALL FUNCTION 'BAPI_TRANSACTION_ROLLBACK'.
      LOOP AT lt_return INTO DATA(ls_ret) WHERE type CA 'EA'.
        APPEND VALUE #( ref_no = grp status = 'E' message = ls_ret-message ) TO gt_log.
      ENDLOOP.
    ELSE.
      IF p_test IS INITIAL.
        CALL FUNCTION 'BAPI_TRANSACTION_COMMIT' EXPORTING wait = abap_true.
      ENDIF.
      APPEND VALUE #( ref_no = grp ebeln = lv_ebeln status = 'S'
                      message = COND #( WHEN p_test = 'X' THEN 'Test run OK'
                                        ELSE |PO { lv_ebeln } created| ) ) TO gt_log.
    ENDIF.
  ENDLOOP.
ENDFORM.

FORM show_log.
  TRY.
      cl_salv_table=>factory( IMPORTING r_salv_table = DATA(lo_alv)
                              CHANGING  t_table      = gt_log ).
      lo_alv->get_columns( )->set_optimize( abap_true ).
      lo_alv->display( ).
    CATCH cx_salv_msg.
  ENDTRY.
ENDFORM.
