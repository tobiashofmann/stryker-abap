"! Acceptance of phase 7: custom rules (stryker-abap.rules.json), a mutator plugin (mutators/) and
"! Stryker disable comments. One method per case, see README.md.
CLASS zcl_price_calculator DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    TYPES ty_currency TYPE c LENGTH 3.
    TYPES: BEGIN OF ty_price,
             amount   TYPE i,
             currency TYPE ty_currency,
           END OF ty_price.

    METHODS price_in_euro IMPORTING iv_amount TYPE i RETURNING VALUE(rs_price) TYPE ty_price.
    METHODS discount IMPORTING iv_amount TYPE i RETURNING VALUE(rv_result) TYPE i.
    METHODS legacy_fee IMPORTING iv_amount TYPE i RETURNING VALUE(rv_result) TYPE i.
    METHODS currency_label RETURNING VALUE(rv_result) TYPE ty_currency.
    METHODS add IMPORTING iv_amount TYPE i.
    METHODS reset_total.
    METHODS total RETURNING VALUE(rv_result) TYPE i.
  PRIVATE SECTION.
    DATA mv_total TYPE i.
ENDCLASS.

CLASS zcl_price_calculator IMPLEMENTATION.
  " CustomLoggerRemoval and CustomCurrencySwap (rules file), both killed by the test
  METHOD price_in_euro.
    zcl_logger=>log( |Price { iv_amount }| ).
    rs_price-amount = iv_amount.
    rs_price-currency = 'EUR'.
  ENDMETHOD.

  " disable next-line with a reason: the boundary of > is not tested on purpose
  METHOD discount.
    " Stryker disable next-line EqualityOperator: boundary irrelevant for the business logic
    IF iv_amount > 100.
      rv_result = iv_amount - 10.
    ELSE.
      rv_result = iv_amount.
    ENDIF.
  ENDMETHOD.

  " disable all … restore all: built-in and custom mutants are ignored
  METHOD legacy_fee.
    " Stryker disable all: legacy code, to be replaced
    rv_result = iv_amount * 2 + 5.
    zcl_logger=>log( `Fee` ).
    " Stryker restore all
  ENDMETHOD.

  " disable next-line of a custom rule by its name
  METHOD currency_label.
    " Stryker disable next-line CustomCurrencySwap: always displayed in EUR
    rv_result = 'EUR'.
  ENDMETHOD.

  METHOD add.
    mv_total = mv_total + iv_amount.
  ENDMETHOD.

  " CustomClearRemoval (plugin), killed by the test
  METHOD reset_total.
    CLEAR mv_total.
  ENDMETHOD.

  METHOD total.
    rv_result = mv_total.
  ENDMETHOD.
ENDCLASS.
