CLASS ltc_price_calculator DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    DATA mo_cut TYPE REF TO zcl_price_calculator.
    METHODS setup.
    METHODS price_in_euro FOR TESTING.
    METHODS discount FOR TESTING.
    METHODS legacy_fee FOR TESTING.
    METHODS currency_label FOR TESTING.
    METHODS reset_total FOR TESTING.
ENDCLASS.

CLASS ltc_price_calculator IMPLEMENTATION.
  METHOD setup.
    zcl_logger=>clear( ).
    mo_cut = NEW #( ).
  ENDMETHOD.

  METHOD price_in_euro.
    DATA(ls_price) = mo_cut->price_in_euro( 50 ).
    cl_abap_unit_assert=>assert_equals( exp = 50 act = ls_price-amount ).
    cl_abap_unit_assert=>assert_equals( exp = 'EUR' act = ls_price-currency ).
    cl_abap_unit_assert=>assert_equals( exp = VALUE string_table( ( `Price 50` ) ) act = zcl_logger=>gt_messages ).
  ENDMETHOD.

  METHOD discount.
    cl_abap_unit_assert=>assert_equals( exp = 190 act = mo_cut->discount( 200 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 50 act = mo_cut->discount( 50 ) ).
  ENDMETHOD.

  METHOD legacy_fee.
    cl_abap_unit_assert=>assert_equals( exp = 25 act = mo_cut->legacy_fee( 10 ) ).
  ENDMETHOD.

  METHOD currency_label.
    cl_abap_unit_assert=>assert_equals( exp = 'EUR' act = mo_cut->currency_label( ) ).
  ENDMETHOD.

  METHOD reset_total.
    mo_cut->add( 5 ).
    mo_cut->add( 7 ).
    cl_abap_unit_assert=>assert_equals( exp = 12 act = mo_cut->total( ) ).
    mo_cut->reset_total( ).
    cl_abap_unit_assert=>assert_equals( exp = 0 act = mo_cut->total( ) ).
  ENDMETHOD.
ENDCLASS.
