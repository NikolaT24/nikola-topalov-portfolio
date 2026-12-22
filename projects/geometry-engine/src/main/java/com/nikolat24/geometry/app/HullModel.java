package com.nikolat24.geometry.app;

import com.nikolat24.geometry.algorithms.GeometryAlgorithms;
import com.nikolat24.geometry.model.Point2D;
import com.nikolat24.geometry.model.Polygon;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

final class HullModel {
  static final int LIMIT = 100;
  static final int MAX = 10;
  private static final List<Point2D> EXAMPLE =
      List.of(
          new Point2D(1, 2),
          new Point2D(2, 7),
          new Point2D(4, 5),
          new Point2D(5, 9),
          new Point2D(6, 3),
          new Point2D(8, 7),
          new Point2D(9, 2),
          new Point2D(5, 1));

  enum Change {
    ADDED,
    DUPLICATE,
    FULL
  }

  private final List<Point2D> points = new ArrayList<>();
  private List<Point2D> boundary;
  private Optional<Polygon> polygon;

  HullModel() {
    reset();
  }

  List<Point2D> points() {
    return List.copyOf(points);
  }

  List<Point2D> boundary() {
    return boundary;
  }

  Optional<Polygon> polygon() {
    return polygon;
  }

  double area() {
    return polygon.map(Polygon::area).orElse(0.0);
  }

  // Parse before converting to double so an off-grid decimal cannot round onto the grid.
  static double coordinate(String input) {
    String value = input.strip().replace(',', '.');
    if (value.length() > 32 || !value.matches("[+]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)")) {
      throw new IllegalArgumentException("Enter a number from 0 to 10.");
    }
    BigDecimal decimal = new BigDecimal(value).stripTrailingZeros();
    if (decimal.scale() > 1 || decimal.compareTo(BigDecimal.valueOf(MAX)) > 0) {
      throw new IllegalArgumentException("Use 0 to 10 in steps of 0.1.");
    }
    return decimal.doubleValue();
  }

  Change add(Point2D point) {
    if (!onGrid(point.x()) || !onGrid(point.y())) {
      throw new IllegalArgumentException("Point outside the canvas grid");
    }
    if (points.contains(point)) return Change.DUPLICATE;
    if (points.size() == LIMIT) return Change.FULL;
    points.add(point);
    measure();
    return Change.ADDED;
  }

  private static boolean onGrid(double n) {
    return n >= 0 && n <= MAX && Math.round(n * 10) / 10.0 == n;
  }

  void removeLast() {
    if (!points.isEmpty()) {
      points.remove(points.size() - 1);
      measure();
    }
  }

  void clear() {
    points.clear();
    measure();
  }

  void reset() {
    points.clear();
    points.addAll(EXAMPLE);
    measure();
  }

  private void measure() {
    boundary = GeometryAlgorithms.convexHull(points);
    polygon = boundary.size() < 3 ? Optional.empty() : Optional.of(new Polygon(boundary));
  }
}
