package com.nikolat24.geometry.util;

/** Indicates invalid coordinates or an undefined geometric operation. */
public class GeometryException extends IllegalArgumentException {
  private static final long serialVersionUID = 1L;

  public GeometryException(String message) {
    super(message);
  }

  public GeometryException(String message, Throwable cause) {
    super(message, cause);
  }
}
