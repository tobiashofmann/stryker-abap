CLASS ltc_statements DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    DATA mo_cut TYPE REF TO zcl_statement_targets.
    METHODS setup.
    METHODS call_functional FOR TESTING.
    METHODS call_method FOR TESTING.
    METHODS call_inline FOR TESTING.
    METHODS clear_variable FOR TESTING.
    METHODS refresh_table FOR TESTING.
    METHODS free_table FOR TESTING.
    METHODS move_corresponding FOR TESTING.
    METHODS assignment FOR TESTING.
    METHODS sort_default FOR TESTING.
    METHODS condense_statement FOR TESTING.
    METHODS condense_no_gaps FOR TESTING.
    METHODS abs_value FOR TESTING.
    METHODS bit_and FOR TESTING.
    METHODS bit_or FOR TESTING.
    METHODS bit_xor FOR TESTING.
    METHODS instance_of FOR TESTING.
    METHODS chain_clear FOR TESTING.
    METHODS chain_values FOR TESTING.
ENDCLASS.

CLASS ltc_statements IMPLEMENTATION.
  METHOD setup.
    mo_cut = NEW #( ).
  ENDMETHOD.

  METHOD call_functional.
    cl_abap_unit_assert=>assert_equals( exp = 1 act = mo_cut->call_functional( ) ).
  ENDMETHOD.

  METHOD call_method.
    cl_abap_unit_assert=>assert_equals( exp = 1 act = mo_cut->call_method( ) ).
  ENDMETHOD.

  METHOD call_inline.
    cl_abap_unit_assert=>assert_equals( exp = 7 act = mo_cut->call_inline( ) ).
  ENDMETHOD.

  METHOD clear_variable.
    cl_abap_unit_assert=>assert_equals( exp = 0 act = mo_cut->clear_variable( 5 ) ).
  ENDMETHOD.

  METHOD refresh_table.
    cl_abap_unit_assert=>assert_equals( exp = 0 act = mo_cut->refresh_table( VALUE #( ( 1 ) ( 2 ) ) ) ).
  ENDMETHOD.

  METHOD free_table.
    cl_abap_unit_assert=>assert_equals( exp = 0 act = mo_cut->free_table( VALUE #( ( 1 ) ( 2 ) ) ) ).
  ENDMETHOD.

  METHOD move_corresponding.
    DATA(ls_result) = mo_cut->move_corresponding( VALUE #( id = 3 value = 4 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 3 act = ls_result-id ).
    cl_abap_unit_assert=>assert_equals( exp = 4 act = ls_result-value ).
    cl_abap_unit_assert=>assert_equals( exp = `kept` act = ls_result-note ).
  ENDMETHOD.

  METHOD assignment.
    cl_abap_unit_assert=>assert_equals( exp = 5 act = mo_cut->assignment( 5 ) ).
  ENDMETHOD.

  METHOD sort_default.
    DATA(lt_result) = mo_cut->sort_default( VALUE #( ( 2 ) ( 1 ) ( 3 ) ) ).
    cl_abap_unit_assert=>assert_equals( exp = 1 act = lt_result[ 1 ] ).
    cl_abap_unit_assert=>assert_equals( exp = 3 act = lt_result[ 3 ] ).
  ENDMETHOD.

  METHOD condense_statement.
    cl_abap_unit_assert=>assert_equals( exp = `a b` act = mo_cut->condense_statement( `  a   b ` ) ).
  ENDMETHOD.

  METHOD condense_no_gaps.
    cl_abap_unit_assert=>assert_equals( exp = `ab` act = mo_cut->condense_no_gaps( `  a   b ` ) ).
  ENDMETHOD.

  METHOD abs_value.
    cl_abap_unit_assert=>assert_equals( exp = 5 act = mo_cut->abs_value( -5 ) ).
  ENDMETHOD.

  METHOD bit_and.
    cl_abap_unit_assert=>assert_equals( exp = CONV xstring( '08' ) act = mo_cut->bit_and( iv_a = '0C' iv_b = '0A' ) ).
  ENDMETHOD.

  METHOD bit_or.
    cl_abap_unit_assert=>assert_equals( exp = CONV xstring( '0E' ) act = mo_cut->bit_or( iv_a = '0C' iv_b = '0A' ) ).
  ENDMETHOD.

  METHOD bit_xor.
    cl_abap_unit_assert=>assert_equals( exp = CONV xstring( '06' ) act = mo_cut->bit_xor( iv_a = '0C' iv_b = '0A' ) ).
  ENDMETHOD.

  METHOD instance_of.
    cl_abap_unit_assert=>assert_equals( exp = abap_true act = mo_cut->instance_of( mo_cut ) ).
    cl_abap_unit_assert=>assert_equals( exp = abap_false act = mo_cut->instance_of( me ) ).
  ENDMETHOD.

  METHOD chain_clear.
    cl_abap_unit_assert=>assert_equals( exp = `b` act = mo_cut->chain_clear( ) ).
  ENDMETHOD.

  METHOD chain_values.
    cl_abap_unit_assert=>assert_equals( exp = 34 act = mo_cut->chain_values( ) ).
  ENDMETHOD.
ENDCLASS.

CLASS ltc_open_sql DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    CLASS-DATA go_environment TYPE REF TO if_osql_test_environment.
    DATA mo_cut TYPE REF TO zcl_statement_targets.
    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.
    METHODS setup.
    METHODS carrier_name IMPORTING iv_carrid TYPE scarr-carrid RETURNING VALUE(rv_name) TYPE string.
    METHODS sql_insert FOR TESTING.
    METHODS sql_update FOR TESTING.
    METHODS sql_modify FOR TESTING.
    METHODS sql_delete FOR TESTING.
    METHODS sql_between FOR TESTING.
    METHODS sql_in FOR TESTING.
    METHODS sql_like FOR TESTING.
    METHODS sql_having FOR TESTING.
    METHODS sql_join_on FOR TESTING.
    METHODS sql_order_default FOR TESTING.
ENDCLASS.

CLASS ltc_open_sql IMPLEMENTATION.
  METHOD class_setup.
    go_environment = cl_osql_test_environment=>create( i_dependency_list = VALUE #( ( 'SCARR' ) ( 'SPFLI' ) ) ).
  ENDMETHOD.

  METHOD class_teardown.
    go_environment->destroy( ).
  ENDMETHOD.

  METHOD setup.
    DATA lt_scarr TYPE STANDARD TABLE OF scarr WITH EMPTY KEY.
    DATA lt_spfli TYPE STANDARD TABLE OF spfli WITH EMPTY KEY.

    go_environment->clear_doubles( ).
    lt_scarr = VALUE #( ( carrid = 'AA' carrname = 'American Airlines' currcode = 'USD' )
                        ( carrid = 'LH' carrname = 'Lufthansa'         currcode = 'EUR' )
                        ( carrid = 'ZZ' carrname = 'No Flights'        currcode = 'EUR' ) ).
    lt_spfli = VALUE #( ( carrid = 'AA' connid = '0017' )
                        ( carrid = 'LH' connid = '0400' )
                        ( carrid = 'LH' connid = '0402' ) ).
    go_environment->insert_test_data( lt_scarr ).
    go_environment->insert_test_data( lt_spfli ).
    mo_cut = NEW #( ).
  ENDMETHOD.

  METHOD carrier_name.
    DATA lv_name TYPE scarr-carrname.
    SELECT SINGLE carrname FROM scarr WHERE carrid = @iv_carrid INTO @lv_name.
    rv_name = lv_name.
  ENDMETHOD.

  METHOD sql_insert.
    DATA lv_count TYPE i.
    mo_cut->sql_insert( ).
    SELECT COUNT( * ) FROM scarr WHERE carrid = 'XX' INTO @lv_count.
    cl_abap_unit_assert=>assert_equals( exp = 1 act = lv_count ).
  ENDMETHOD.

  METHOD sql_update.
    DATA lv_count TYPE i.
    mo_cut->sql_update( ).
    SELECT COUNT( * ) FROM scarr WHERE carrid = 'LH' AND currcode = 'CHF' INTO @lv_count.
    cl_abap_unit_assert=>assert_equals( exp = 1 act = lv_count ).
    SELECT COUNT( * ) FROM scarr WHERE currcode = 'CHF' INTO @lv_count.
    cl_abap_unit_assert=>assert_equals( exp = 1 act = lv_count ).
  ENDMETHOD.

  METHOD sql_modify.
    mo_cut->sql_modify( ).
    cl_abap_unit_assert=>assert_equals( exp = `Changed` act = carrier_name( 'LH' ) ).
  ENDMETHOD.

  METHOD sql_delete.
    mo_cut->sql_delete( ).
    cl_abap_unit_assert=>assert_equals( exp = `` act = carrier_name( 'LH' ) ).
    cl_abap_unit_assert=>assert_equals( exp = `No Flights` act = carrier_name( 'ZZ' ) ).
  ENDMETHOD.

  METHOD sql_between.
    DATA(lt_result) = mo_cut->sql_between( ).
    cl_abap_unit_assert=>assert_equals( exp = 1 act = lines( lt_result ) ).
    cl_abap_unit_assert=>assert_equals( exp = 'LH' act = lt_result[ 1 ] ).
  ENDMETHOD.

  METHOD sql_in.
    DATA(lt_result) = mo_cut->sql_in( VALUE #( ( sign = 'I' option = 'EQ' low = 'LH' ) ) ).
    cl_abap_unit_assert=>assert_equals( exp = 1 act = lines( lt_result ) ).
    cl_abap_unit_assert=>assert_equals( exp = 'LH' act = lt_result[ 1 ] ).
  ENDMETHOD.

  METHOD sql_like.
    DATA(lt_result) = mo_cut->sql_like( ).
    cl_abap_unit_assert=>assert_equals( exp = 1 act = lines( lt_result ) ).
    cl_abap_unit_assert=>assert_equals( exp = 'LH' act = lt_result[ 1 ] ).
  ENDMETHOD.

  METHOD sql_having.
    DATA(lt_result) = mo_cut->sql_having( ).
    cl_abap_unit_assert=>assert_equals( exp = 1 act = lines( lt_result ) ).
    cl_abap_unit_assert=>assert_equals( exp = 'LH' act = lt_result[ 1 ] ).
  ENDMETHOD.

  METHOD sql_join_on.
    cl_abap_unit_assert=>assert_equals( exp = 3 act = mo_cut->sql_join_on( ) ).
  ENDMETHOD.

  METHOD sql_order_default.
    DATA(lt_result) = mo_cut->sql_order_default( ).
    cl_abap_unit_assert=>assert_equals( exp = 'AA' act = lt_result[ 1 ] ).
    cl_abap_unit_assert=>assert_equals( exp = 'ZZ' act = lt_result[ 3 ] ).
  ENDMETHOD.
ENDCLASS.
