*&---------------------------------------------------------------------*
*& Report ZDEMO_OOPS_PATTERNS
*&---------------------------------------------------------------------*
*& Demo: Abstract class, interface, inheritance, polymorphism,
*&       factory + singleton patterns, events, custom exceptions.
*& Topic: 06 OOP
*&---------------------------------------------------------------------*
REPORT zdemo_oops_patterns.

CLASS lcx_invalid_type DEFINITION INHERITING FROM cx_static_check.
ENDCLASS.

INTERFACE lif_notifier.
  METHODS notify IMPORTING iv_text TYPE string.
ENDINTERFACE.

" Abstract base: discount calculation for customer types
CLASS lcl_customer DEFINITION ABSTRACT.
  PUBLIC SECTION.
    EVENTS big_order EXPORTING VALUE(ev_amount) TYPE p.
    METHODS constructor IMPORTING iv_name TYPE string.
    METHODS get_discount ABSTRACT IMPORTING iv_amount TYPE p
                                  RETURNING VALUE(rv_disc) TYPE p.
    METHODS place_order IMPORTING iv_amount TYPE p.
  PROTECTED SECTION.
    DATA mv_name TYPE string.
ENDCLASS.

CLASS lcl_customer IMPLEMENTATION.
  METHOD constructor.
    mv_name = iv_name.
  ENDMETHOD.
  METHOD place_order.
    DATA(lv_net) = iv_amount - get_discount( iv_amount ).   " polymorphic call
    WRITE: / mv_name, 'pays', lv_net.
    IF iv_amount > 50000.
      RAISE EVENT big_order EXPORTING ev_amount = iv_amount.
    ENDIF.
  ENDMETHOD.
ENDCLASS.

CLASS lcl_regular DEFINITION INHERITING FROM lcl_customer.
  PUBLIC SECTION.
    METHODS get_discount REDEFINITION.
ENDCLASS.
CLASS lcl_regular IMPLEMENTATION.
  METHOD get_discount.
    rv_disc = iv_amount * '0.05'.
  ENDMETHOD.
ENDCLASS.

CLASS lcl_premium DEFINITION INHERITING FROM lcl_customer.
  PUBLIC SECTION.
    METHODS get_discount REDEFINITION.
ENDCLASS.
CLASS lcl_premium IMPLEMENTATION.
  METHOD get_discount.
    rv_disc = iv_amount * '0.15'.
  ENDMETHOD.
ENDCLASS.

" Factory: decides which subclass to create
CLASS lcl_customer_factory DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS create IMPORTING iv_type TYPE char1 iv_name TYPE string
                         RETURNING VALUE(ro_cust) TYPE REF TO lcl_customer
                         RAISING lcx_invalid_type.
ENDCLASS.
CLASS lcl_customer_factory IMPLEMENTATION.
  METHOD create.
    ro_cust = SWITCH #( iv_type
                WHEN 'R' THEN NEW lcl_regular( iv_name )
                WHEN 'P' THEN NEW lcl_premium( iv_name )
                ELSE THROW lcx_invalid_type( ) ).
  ENDMETHOD.
ENDCLASS.

" Singleton logger, implements interface, handles event
CLASS lcl_logger DEFINITION CREATE PRIVATE.
  PUBLIC SECTION.
    INTERFACES lif_notifier.
    CLASS-METHODS get_instance RETURNING VALUE(ro) TYPE REF TO lcl_logger.
    METHODS on_big_order FOR EVENT big_order OF lcl_customer IMPORTING ev_amount.
  PRIVATE SECTION.
    CLASS-DATA go_instance TYPE REF TO lcl_logger.
ENDCLASS.
CLASS lcl_logger IMPLEMENTATION.
  METHOD get_instance.
    IF go_instance IS NOT BOUND.
      go_instance = NEW #( ).
    ENDIF.
    ro = go_instance.
  ENDMETHOD.
  METHOD lif_notifier~notify.
    WRITE: / '>> LOG:', iv_text.
  ENDMETHOD.
  METHOD on_big_order.
    lif_notifier~notify( |Big order of { ev_amount } needs approval| ).
  ENDMETHOD.
ENDCLASS.

START-OF-SELECTION.
  DATA(lo_log) = lcl_logger=>get_instance( ).
  TRY.
      DATA(lo_c1) = lcl_customer_factory=>create( iv_type = 'R' iv_name = `Ravi` ).
      DATA(lo_c2) = lcl_customer_factory=>create( iv_type = 'P' iv_name = `Priya` ).
      SET HANDLER lo_log->on_big_order FOR ALL INSTANCES.
      lo_c1->place_order( 20000 ).
      lo_c2->place_order( 80000 ).
      DATA(lo_c3) = lcl_customer_factory=>create( iv_type = 'X' iv_name = `Bad` ).
    CATCH lcx_invalid_type.
      WRITE: / 'Invalid customer type caught'.
  ENDTRY.
