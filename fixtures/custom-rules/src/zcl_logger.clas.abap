"! Minimal logger for the custom rule CustomLoggerRemoval: it keeps the messages so tests can check them.
CLASS zcl_logger DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    CLASS-DATA gt_messages TYPE string_table READ-ONLY.
    CLASS-METHODS log IMPORTING iv_text TYPE string.
    CLASS-METHODS clear.
ENDCLASS.

CLASS zcl_logger IMPLEMENTATION.
  METHOD log.
    APPEND iv_text TO gt_messages.
  ENDMETHOD.

  METHOD clear.
    CLEAR gt_messages.
  ENDMETHOD.
ENDCLASS.
