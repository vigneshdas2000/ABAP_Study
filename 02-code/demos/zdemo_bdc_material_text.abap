*&---------------------------------------------------------------------*
*& Report ZDEMO_BDC_MATERIAL_TEXT
*&---------------------------------------------------------------------*
*& Demo: BDC with CALL TRANSACTION; failed records go to a BDC session
*&       (SM35) for reprocessing. Updates material description in MM02.
*& Topic: 08 data migration (BDC both methods, error handling)
*& NOTE: Screen numbers/fields come from an SHDB recording and differ
*&       by release — re-record in your system before use.
*&---------------------------------------------------------------------*
REPORT zdemo_bdc_material_text.

TYPES: BEGIN OF ty_data,
         matnr TYPE matnr,
         maktx TYPE maktx,
       END OF ty_data.

DATA: gt_data    TYPE STANDARD TABLE OF ty_data,
      gt_bdc     TYPE STANDARD TABLE OF bdcdata,
      gt_msg     TYPE STANDARD TABLE OF bdcmsgcoll,
      gv_session TYPE abap_bool.

PARAMETERS: p_file TYPE string LOWER CASE OBLIGATORY,
            p_mode TYPE ctu_mode DEFAULT 'N'.

START-OF-SELECTION.
  cl_gui_frontend_services=>gui_upload(
    EXPORTING  filename = p_file has_field_separator = abap_true
    CHANGING   data_tab = gt_data
    EXCEPTIONS OTHERS   = 1 ).
  IF sy-subrc <> 0.
    MESSAGE 'Upload failed' TYPE 'E'.
  ENDIF.

  LOOP AT gt_data INTO DATA(ls_data).
    CLEAR: gt_bdc, gt_msg.
    PERFORM build_bdc USING ls_data.

    CALL TRANSACTION 'MM02' USING gt_bdc
         MODE p_mode UPDATE 'S' MESSAGES INTO gt_msg.

    IF line_exists( gt_msg[ msgtyp = 'E' ] ) OR line_exists( gt_msg[ msgtyp = 'A' ] ).
      PERFORM write_errors USING ls_data-matnr.
      PERFORM add_to_session.                       " fallback for reprocessing
    ELSE.
      WRITE: / icon_green_light AS ICON, ls_data-matnr, 'updated'.
    ENDIF.
  ENDLOOP.

  IF gv_session = abap_true.
    CALL FUNCTION 'BDC_CLOSE_GROUP'.
    WRITE: / 'Failed records were added to session ZMM02_ERR — process in SM35'.
  ENDIF.

FORM build_bdc USING ps_data TYPE ty_data.
  PERFORM dynpro USING 'SAPLMGMM' '0060'.
  PERFORM field  USING 'RMMG1-MATNR' ps_data-matnr.
  PERFORM field  USING 'BDC_OKCODE'  '=ENTR'.
  PERFORM dynpro USING 'SAPLMGMM' '0070'.
  PERFORM field  USING 'MSICHTAUSW-KZSEL(01)' 'X'.   " Basic data 1 view
  PERFORM field  USING 'BDC_OKCODE'  '=ENTR'.
  PERFORM dynpro USING 'SAPLMGMM' '4004'.
  PERFORM field  USING 'MAKT-MAKTX'  ps_data-maktx.
  PERFORM field  USING 'BDC_OKCODE'  '=BU'.          " Save
ENDFORM.

FORM dynpro USING pv_prog pv_dynpro.
  APPEND VALUE #( program = pv_prog dynpro = pv_dynpro dynbegin = 'X' ) TO gt_bdc.
ENDFORM.

FORM field USING pv_fnam pv_fval.
  APPEND VALUE #( fnam = pv_fnam fval = pv_fval ) TO gt_bdc.
ENDFORM.

FORM write_errors USING pv_matnr.
  DATA lv_text TYPE string.
  LOOP AT gt_msg INTO DATA(ls_msg) WHERE msgtyp CA 'EA'.
    MESSAGE ID ls_msg-msgid TYPE ls_msg-msgtyp NUMBER ls_msg-msgnr
            WITH ls_msg-msgv1 ls_msg-msgv2 ls_msg-msgv3 ls_msg-msgv4
            INTO lv_text.
    WRITE: / icon_red_light AS ICON, pv_matnr, lv_text.
  ENDLOOP.
ENDFORM.

FORM add_to_session.
  IF gv_session = abap_false.
    CALL FUNCTION 'BDC_OPEN_GROUP'
      EXPORTING client = sy-mandt group = 'ZMM02_ERR' user = sy-uname keep = 'X'.
    gv_session = abap_true.
  ENDIF.
  CALL FUNCTION 'BDC_INSERT'
    EXPORTING tcode = 'MM02'
    TABLES dynprotab = gt_bdc.
ENDFORM.
