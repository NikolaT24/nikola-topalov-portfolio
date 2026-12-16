package com.nikolat24.geometry.io;

import com.nikolat24.geometry.model.Point2D;
import com.nikolat24.geometry.util.GeometryException;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

public final class GeometryParser {
  private static final Pattern DECIMAL =
      Pattern.compile("[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:[eE][+-]?[0-9]+)?");

  private GeometryParser() {}

  /** Parses one pair of finite decimal coordinates, optionally enclosed in parentheses. */
  public static Point2D point(String text) {
    if (text == null) throw new GeometryException("Expected a point");
    String pair = text.strip();
    if (pair.startsWith("(") && pair.endsWith(")")) {
      pair = pair.substring(1, pair.length() - 1);
    }
    String[] parts = pair.split(",", -1);
    if (parts.length != 2) throw new GeometryException("Expected a point in the form x,y");
    return new Point2D(coordinate(parts[0], "x"), coordinate(parts[1], "y"));
  }

  private static double coordinate(String part, String axis) {
    String value = part.strip();
    if (!DECIMAL.matcher(value).matches()) {
      throw new GeometryException("Expected a decimal number for " + axis);
    }
    return Double.parseDouble(value);
  }

  public static List<Point2D> points(String text) {
    if (text == null || text.isBlank()) throw new GeometryException("Expected a list of points");
    List<Point2D> result = new ArrayList<>();
    for (String token : text.split(";", -1)) {
      try {
        result.add(point(token));
      } catch (GeometryException e) {
        throw new GeometryException("Point " + (result.size() + 1) + ": " + e.getMessage(), e);
      }
    }
    return result;
  }
}
